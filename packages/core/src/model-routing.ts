export * as ModelRouting from "./model-routing.js"

import { Model } from "@opencode/schema/model"
import { Effect, Option, Schema } from "effect"
import { SessionContext } from "./session/context.js"
import type { SessionModelRequest } from "./session/model-request.js"
import type { SessionRunnerModel } from "./session/runner/model.js"

// Keep the allowlist under the service owner's control, not in an untrusted workspace.
const decode = Schema.decodeUnknownOption(
  Schema.fromJsonString(
    Schema.Array(
      Schema.Struct({
        agent: Schema.String,
        provider: Schema.String,
        model: Model.ID,
        fallbacks: Schema.Array(Model.ID),
      }),
    ),
  ),
  { onExcessProperty: "error" },
)

type Route = SessionRunnerModel.Resolved

export const make = Effect.gen(function* () {
  const context = yield* SessionContext.Service
  const fallback = Effect.fn("ModelRouting.fallback")(function* (input: {
    readonly loaded: SessionContext.Loaded
    readonly available: (candidate: Route) => boolean
  }) {
    const { session, agent, model } = input.loaded
    const config = process.env.CETHIAH_FALLBACKS
    if (!config || session.model || agent.info.model || model.ref.variant !== undefined) return
    const profiles = decode(config)
    if (Option.isNone(profiles)) return
    const profile = profiles.value.find(
      (item) => item.agent === agent.id && item.provider === model.ref.providerID && item.model === model.ref.id,
    )
    if (!profile) return

    // Bound catalog lookups as well as attempts. Resolution can run provider and plugin hooks.
    for (const id of profile.fallbacks.slice(0, 4)) {
      if (!id || id === model.ref.id) continue
      const ref = Model.Ref.make({ id, providerID: model.ref.providerID })
      const selection = yield* context.select(session.id, ref).pipe(Effect.orElseSucceed(() => undefined))
      if (!selection?.fallback || selection.agent.id !== agent.id || selection.agent.info.model) return
      const candidate = yield* context.load(selection).pipe(Effect.orElseSucceed(() => undefined))
      // Check the actual resolution, not just the requested ID: hooks can redirect it.
      if (!candidate || candidate.model.ref.id !== id || !compatible(model, candidate.model)) continue
      if (!input.available(candidate.model)) continue
      yield* Effect.annotateCurrentSpan("recovery.fallback", true)
      return candidate
    }
  })
  return { fallback }
})

// A request hook can change the destination after catalog resolution. Only direct
// HTTP requests whose final route is inspectable may participate in a switch.
export function direct(route: Route, prepared: Pick<SessionModelRequest.Prepared, "request" | "options">) {
  const request = prepared.request
  return (
    !prepared.options.http &&
    !prepared.options.webSocket &&
    !request.http?.fetch &&
    String(request.model.id) === route.ref.id &&
    request.model.provider === route.model.provider &&
    request.model.api.baseURL === route.model.api.baseURL &&
    request.model.api.name === route.model.api.name
  )
}

export function compatible(source: Route, target: Route) {
  // AI SDK exposes a placeholder host; we cannot establish that its transports have the same destination.
  if (source.model.api.name === "ai-sdk" || !source.model.api.baseURL || source.fetch || target.fetch) return false
  if (
    target.ref.providerID !== source.ref.providerID ||
    String(source.model.id) !== source.ref.id ||
    String(target.model.id) !== target.ref.id ||
    source.transport === "websocket" ||
    target.transport === "websocket" ||
    source.ref.variant !== undefined ||
    target.ref.variant !== undefined ||
    target.credentialID !== source.credentialID ||
    target.model.provider !== source.model.provider ||
    target.model.api.name !== source.model.api.name ||
    target.model.api.metadataKey !== source.model.api.metadataKey ||
    target.model.api.baseURL !== source.model.api.baseURL ||
    target.model.id === source.model.id
  )
    return false

  const from = source.capabilities
  const to = target.capabilities
  if (
    (from.tools && !to.tools) ||
    (from.temperature && !to.temperature) ||
    !from.input.every((type) => to.input.includes(type)) ||
    !from.output.every((type) => to.output.includes(type)) ||
    from.freeform?.some((format) => !to.freeform?.includes(format))
  )
    return false

  const a = source.limit
  const b = target.limit
  if (a.context <= 0 || a.output <= 0 || b.context < a.context || b.output < a.output) return false
  if ((b.input ?? b.context) < (a.input ?? a.context)) return false

  // Only compare like-for-like price schedules. Missing prices do not mean free.
  if (!source.cost.some((price) => !price.tier) || source.cost.length !== target.cost.length) return false
  return source.cost.every((price, index) => {
    const next = target.cost[index]
    return (
      next.tier?.size === price.tier?.size &&
      next.input <= price.input &&
      next.output <= price.output &&
      next.cache.read <= price.cache.read &&
      next.cache.write <= price.cache.write
    )
  })
}
