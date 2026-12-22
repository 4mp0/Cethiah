import { expect } from "bun:test"
import { ModelCooldown } from "@opencode/core/model-cooldown"
import { Effect, Exit, Fiber } from "effect"
import { TestClock } from "effect/testing"
import { it } from "./lib/effect"

const route = {
  ref: { providerID: "provider", id: "catalog-alias" },
  credentialID: "credential",
  model: { id: "api-model" },
}

it.effect("shares a cooldown across aliases, not Locations, providers, credentials, or API model IDs", () =>
  Effect.gen(function* () {
    const cooldown = yield* ModelCooldown.make
    const other = yield* ModelCooldown.make
    cooldown.block(route, 1000)
    const alias = { ...route, ref: { ...route.ref, id: "another-alias" } }
    expect(cooldown.available(alias)).toBe(false)
    expect(other.available(route)).toBe(true)
    expect(cooldown.available({ ...route, ref: { providerID: "other" } })).toBe(true)
    expect(cooldown.available({ ...route, credentialID: "other" })).toBe(true)
    expect(cooldown.available({ ...route, credentialID: undefined })).toBe(true)
    expect(cooldown.available({ ...route, model: { id: "other" } })).toBe(true)
    yield* TestClock.adjust(1000)
    expect(cooldown.available(alias)).toBe(true)
    expect(yield* cooldown.wait(alias)).toBe(true)
  }),
)

it.effect("isolates provider origins but not credential-bearing URL components", () =>
  Effect.gen(function* () {
    const cooldown = yield* ModelCooldown.make
    const at = (baseURL: string) => ({ ...route, model: { ...route.model, api: { baseURL } } })
    cooldown.block(at("https://a.invalid/v1?key=example"), 1000)
    expect(cooldown.available(at("https://a.invalid/v1?key=rotated"))).toBe(false)
    expect(cooldown.available(at("https://b.invalid/v1"))).toBe(true)
    expect(cooldown.available(at("https://a.invalid:1234/v1"))).toBe(true)
  }),
)

it.effect("a retry claims one slot after refresh and arrivals after expiry respect spacing until idle", () =>
  Effect.gen(function* () {
    const cooldown = yield* ModelCooldown.make
    const budget: ModelCooldown.Budget = {}
    cooldown.block(route, 1000)
    const retry = yield* Effect.gen(function* () {
      if (!(yield* cooldown.wait(route, budget, "retry"))) return false
      return yield* cooldown.wait(route, budget)
    }).pipe(Effect.forkChild({ startImmediately: true }))

    yield* TestClock.adjust(1000)
    expect(retry.pollUnsafe()).toEqual(Exit.succeed(true))
    expect(cooldown.available(route)).toBe(false)
    const arrival = yield* cooldown.wait(route).pipe(Effect.forkChild({ startImmediately: true }))
    yield* TestClock.adjust(249)
    expect(arrival.pollUnsafe()).toBeUndefined()
    expect(cooldown.available(route)).toBe(false)
    yield* TestClock.adjust(1)
    expect(arrival.pollUnsafe()).toEqual(Exit.succeed(true))
    expect(cooldown.available(route)).toBe(false)

    yield* TestClock.adjust(250)
    expect(cooldown.available(route)).toBe(true)
    expect(yield* cooldown.wait(route)).toBe(true)
    expect(cooldown.available(route)).toBe(true)
  }),
)

it.effect("the first arrival at expiry claims spacing even without a prior sleeper", () =>
  Effect.gen(function* () {
    const cooldown = yield* ModelCooldown.make
    cooldown.block(route, 1000)
    yield* TestClock.adjust(1000)
    expect(yield* cooldown.wait(route)).toBe(true)
    expect(cooldown.available(route)).toBe(false)
    const cancelled = yield* cooldown.wait(route).pipe(Effect.forkChild({ startImmediately: true }))
    yield* Fiber.interrupt(cancelled)
    expect(Exit.hasInterrupts(yield* Fiber.await(cancelled))).toBe(true)
    yield* TestClock.adjust(250)
    expect(yield* cooldown.wait(route)).toBe(true)
    expect(cooldown.available(route)).toBe(true)
  }),
)

it.effect("staggered waiters recheck extensions and a shorter cooldown cannot bring release forward", () =>
  Effect.gen(function* () {
    const cooldown = yield* ModelCooldown.make
    cooldown.block(route, 1000)
    const first = yield* cooldown.wait(route).pipe(Effect.forkChild({ startImmediately: true }))
    const second = yield* cooldown.wait(route).pipe(Effect.forkChild({ startImmediately: true }))
    yield* TestClock.adjust(500)
    cooldown.block(route, 1500)
    cooldown.block(route, 100)
    yield* TestClock.adjust(1499)
    expect(first.pollUnsafe()).toBeUndefined()
    expect(second.pollUnsafe()).toBeUndefined()
    yield* TestClock.adjust(1)
    expect([first, second].filter((fiber) => fiber.pollUnsafe())).toHaveLength(1)
    yield* TestClock.adjust(250)
    expect(yield* Fiber.join(first)).toBe(true)
    expect(yield* Fiber.join(second)).toBe(true)
  }),
)

it.effect("cancelling a sleeper neither clears the cooldown nor consumes the first release", () =>
  Effect.gen(function* () {
    const cooldown = yield* ModelCooldown.make
    cooldown.block(route, 1000)
    const cancelled = yield* cooldown.wait(route).pipe(Effect.forkChild({ startImmediately: true }))
    const waiting = yield* cooldown.wait(route).pipe(Effect.forkChild({ startImmediately: true }))
    yield* Fiber.interrupt(cancelled)
    expect(Exit.hasInterrupts(yield* Fiber.await(cancelled))).toBe(true)
    expect(cooldown.available(route)).toBe(false)
    yield* TestClock.adjust(1000)
    expect(yield* Fiber.join(waiting)).toBe(true)
  }),
)

it.effect("caps each block and stops waiting after fifteen minutes even if the route is still cooling", () =>
  Effect.gen(function* () {
    const cooldown = yield* ModelCooldown.make
    expect(cooldown.block(route, 3_600_000)).toBe(900_000)
    const waiting = yield* cooldown.wait(route).pipe(Effect.forkChild({ startImmediately: true }))
    yield* TestClock.adjust("10 minutes")
    cooldown.block(route, 600_000)
    yield* TestClock.adjust("5 minutes")
    expect(yield* Fiber.join(waiting)).toBe(false)
    expect(cooldown.available(route)).toBe(false)
    yield* TestClock.adjust("5 minutes")
    expect(cooldown.available(route)).toBe(true)
  }),
)

it.effect("one step shares a deadline across retries and extensions starting only when blocked", () =>
  Effect.gen(function* () {
    const cooldown = yield* ModelCooldown.make
    const budget: ModelCooldown.Budget = {}
    expect(yield* cooldown.wait(route, budget)).toBe(true)
    yield* TestClock.adjust("20 minutes")
    cooldown.block(route, 600_000)
    const retry = yield* cooldown.wait(route, budget, "retry").pipe(Effect.forkChild({ startImmediately: true }))
    yield* TestClock.adjust("10 minutes")
    expect(retry.pollUnsafe()).toEqual(Exit.succeed(true))
    expect(yield* cooldown.wait(route, budget)).toBe(true)

    cooldown.block(route, 240_000)
    const next = yield* cooldown.wait(route, budget, "retry").pipe(Effect.forkChild({ startImmediately: true }))
    yield* TestClock.adjust("3 minutes")
    cooldown.block(route, 240_000)
    yield* TestClock.adjust(119_999)
    expect(next.pollUnsafe()).toBeUndefined()
    yield* TestClock.adjust(1)
    expect(next.pollUnsafe()).toEqual(Exit.succeed(false))
    expect(yield* cooldown.wait(route, budget)).toBe(false)
    expect(cooldown.available(route)).toBe(false)
  }),
)
