export * as ModelCooldown from "./model-cooldown.js"

import { Clock, Duration, Effect } from "effect"

export const MAX_WAIT = Duration.toMillis("15 minutes")
const SPACING = 250

/** Shared by every attempt of one logical step, starting at its first blocked wait. */
export interface Budget {
  deadline?: number
}

interface Entry {
  until: number
  next: number
  sleepers: number
}

interface Route {
  readonly ref: { readonly providerID: string }
  readonly credentialID?: string
  readonly model: { readonly id: string; readonly api?: { readonly baseURL?: string } }
}

// Catalog aliases for one API model share the same limit. Never retain the model or its credentials.
function key(route: Route) {
  // Paths, queries and userinfo can carry secrets. Partition by origin only.
  const url = route.model.api?.baseURL
  return JSON.stringify([route.ref.providerID, route.credentialID, route.model.id, url && URL.parse(url)?.origin])
}

const release = (entry: Entry) => Math.max(entry.until, entry.next)

// Allow the first arrival at expiry to claim a slot, then retire the gate after an idle spacing interval.
const recovered = (entry: Entry, now: number) =>
  entry.sleepers === 0 && now >= Math.max(entry.until + SPACING, entry.next)

/** Constructed once by the Location's primary runner, not by each session. */
export const make = Effect.gen(function* () {
  const clock = yield* Clock.Clock
  const routes = new Map<string, Entry>()
  const available = (route: Route) => {
    const entry = routes.get(key(route))
    return !entry || release(entry) <= clock.currentTimeMillisUnsafe()
  }

  const block = (route: Route, delay: number) => {
    const now = clock.currentTimeMillisUnsafe()
    for (const [id, entry] of routes) {
      if (recovered(entry, now)) routes.delete(id)
    }
    const id = key(route)
    const entry = routes.get(id) ?? { until: 0, next: 0, sleepers: 0 }
    entry.until = Math.max(entry.until, now + Math.min(delay, MAX_WAIT))
    routes.set(id, entry)
    return entry.until
  }

  const wait = Effect.fn("ModelCooldown.wait")(function* (
    route: Route,
    budget: Budget = {},
    phase: "retry" | "attempt" = "attempt",
  ) {
    const entry = routes.get(key(route))
    if (!entry || recovered(entry, clock.currentTimeMillisUnsafe())) return true
    while (true) {
      const now = clock.currentTimeMillisUnsafe()
      const at = release(entry)
      if (at <= now) {
        // Even sustained traffic cannot keep extending spacing forever after the last block.
        if (phase === "attempt") entry.next = Math.min(now + SPACING, entry.until + MAX_WAIT)
        return true
      }
      budget.deadline ??= now + MAX_WAIT
      if (now >= budget.deadline) return false
      // Sleepers keep the entry alive but never reserve a slot, even when interrupted.
      entry.sleepers++
      yield* Effect.sleep(Math.min(at, budget.deadline) - now).pipe(
        Effect.ensuring(Effect.sync(() => entry.sleepers--)),
      )
    }
  })

  return { available, block, wait }
})
