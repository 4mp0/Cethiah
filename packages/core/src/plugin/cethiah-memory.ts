export * as CethiahMemoryPlugin from "./cethiah-memory.js"

import { define, type Context } from "@opencode/plugin/effect/plugin"
import { Cause, Clock, DateTime, Effect, Option, Semaphore } from "effect"
import { Environment } from "../environment/index.js"
import { MemoryLearn } from "../memory/learn.js"
import { MemoryStore } from "../memory/store.js"
import { HomeMemoryPlugin } from "./home-memory.js"

// Each open Location loads the plugin, but the memory file and session list
// are shared across this process. Never queue another scan behind a slow one.
const lock = Semaphore.makeUnsafe(1)
let nextPoll = 0

export const Plugin = define({
  id: "cethiah.memory",
  effect: Effect.fn("CethiahMemoryPlugin")(function* (ctx) {
    const environment = yield* Effect.serviceOption(Environment.Service)
    if (Option.isSome(environment) && !environment.value.local) return
    const tick = lock
      .withPermitsIfAvailable(1)(
        Effect.gen(function* () {
          const now = yield* Clock.currentTimeMillis
          if (now < nextPoll) return
          nextPoll = now + 5_000
          yield* poll(ctx.session, now)
        }),
      )
      .pipe(
        Effect.catchCauseIf(
          (cause) => !Cause.hasInterrupts(cause),
          () => Effect.logWarning("Cethiah memory scan failed. Will retry."),
        ),
      )
    yield* Effect.sleep("5 seconds").pipe(Effect.andThen(tick), Effect.forever, Effect.forkScoped)
  }),
})

type History = Pick<Context["session"], "list" | "context">

export const poll = Effect.fnUntraced(function* (session: History, started: number) {
  const status = yield* Effect.tryPromise(() => MemoryStore.status())
  const since = MemoryLearn.since(status, started)
  if (since === undefined) return
  const candidates = yield* collect(session, since, started, status.cleared)
  yield* Effect.tryPromise(() => MemoryStore.learn(candidates, started))
})

export const collect = Effect.fnUntraced(function* (session: History, since: number, started: number, cleared = 0) {
  const page = yield* session.list({ parentID: null, archived: false, order: "desc", limit: 40 })
  const batch = MemoryLearn.batch(since, started, cleared)
  for (const item of page.data) {
    const updated = DateTime.toEpochMillis(item.time.updated)
    if (updated < since || updated <= cleared) break
    if (
      item.location.workspaceID ||
      item.fork ||
      item.metadata?.automation ||
      HomeMemoryPlugin.isMaintenanceSession(item.metadata)
    )
      continue
    // Release each context, including any attachments, before loading the next.
    batch.add(item.id, yield* session.context({ sessionID: item.id }))
    yield* Effect.yieldNow
  }
  return batch.candidates()
})
