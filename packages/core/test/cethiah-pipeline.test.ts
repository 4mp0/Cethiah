import { expect } from "bun:test"
import { Effect, Exit, Fiber } from "effect"
import { CethiahPipeline } from "../src/session/cethiah-pipeline"
import { it } from "./lib/effect"

const pass: CethiahPipeline.Report = {
  verdict: "pass",
  evidence: "checked current changes",
  checks: ["bun test: exit 0"],
}

function scenario(workspace: string, report: (role: CethiahPipeline.Role, round: number) => CethiahPipeline.Report) {
  const calls: string[] = []
  const run = CethiahPipeline.run({
    workspace,
    task: "Fix the selected bug",
    progress: () => Effect.void,
    invoke: (role) =>
      Effect.sync(() => {
        calls.push(role)
        return report(role, calls.filter((r) => r === "coder").length)
      }),
  })
  return { calls, run }
}

it.effect("a correction reruns all three checks, with one plan", () =>
  Effect.gen(function* () {
    const task = scenario("correct", (role, round) =>
      role === "security" && round === 1 ? { verdict: "fix", evidence: "redact" } : pass,
    )
    expect(yield* task.run).toContain("bun test: exit 0")
    expect(task.calls).toEqual([
      "planner",
      "coder",
      "tester",
      "reviewer",
      "security",
      "coder",
      "tester",
      "reviewer",
      "security",
    ])
  }),
)

it.effect("a second rejection is terminal", () =>
  Effect.gen(function* () {
    const task = scenario("limit", (role) => (role === "reviewer" ? { verdict: "fix", evidence: "defect" } : pass))
    expect(Exit.isFailure(yield* Effect.exit(task.run))).toBe(true)
    expect(task.calls.length).toBe(9)
  }),
)

it.effect("missing check evidence and blocked work never trigger another write", () =>
  Effect.gen(function* () {
    for (const report of [
      { ...pass, checks: [] },
      { ...pass, verdict: "fix" as const, checks: [] },
      { ...pass, evidence: " " },
      { ...pass, verdict: "blocked" as const },
    ]) {
      const task = scenario("blocked", (role) => (role === "tester" ? report : pass))
      expect(Exit.isFailure(yield* Effect.exit(task.run))).toBe(true)
      expect(task.calls.filter((r) => r === "coder")).toHaveLength(1)
    }
  }),
)

it.effect("refuses a duplicate lease without releasing the owner, and frees it on interruption", () =>
  Effect.gen(function* () {
    const owner = yield* CethiahPipeline.run({
      workspace: "busy",
      task: "work",
      progress: () => Effect.void,
      invoke: () => Effect.never,
    }).pipe(Effect.forkChild({ startImmediately: true }))
    const task = scenario("busy", () => pass)
    expect(Exit.isFailure(yield* Effect.exit(task.run))).toBe(true)
    expect(Exit.isFailure(yield* Effect.exit(task.run))).toBe(true)
    expect(task.calls).toHaveLength(0)
    expect(yield* scenario("other", () => pass).run).toContain("round 1")
    yield* Fiber.interrupt(owner)
    expect(yield* task.run).toContain("round 1")
  }),
)
