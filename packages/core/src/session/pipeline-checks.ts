export * as PipelineChecks from "./pipeline-checks.js"

import { Effect, Schema } from "effect"
import type { Session } from "../session.js"
import { SessionSchema } from "./schema.js"

/** Evidence of invocation and exit only: neither script contents nor test coverage can be inferred from history. */
export const read = Effect.fnUntraced(function* (sessions: Session.Interface, childID: string) {
  if (!Schema.is(SessionSchema.ID)(childID)) return []
  const messages = yield* sessions
    .messages({ sessionID: childID, type: "assistant", order: "asc" })
    .pipe(Effect.orElseSucceed(() => []))
  const checks = new Set<string>()
  for (const message of messages) {
    if (message.type !== "assistant") continue
    if (message.error || message.finish === "error" || !message.time.completed) return []
    for (const part of message.content) {
      if (part.type !== "tool") continue
      const state = part.state
      if (state.status !== "completed" || !part.time.completed) return []
      if (state.input.background || state.input.persistent || state.metadata?.status === "running") return []
      if (part.name !== "shell") continue
      const meta = state.metadata
      if (part.executed || !part.time.ran || meta?.status !== "completed" || meta.exit !== 0) return []
      if (meta.background || meta.signal !== undefined || meta.killed || meta.timeout) return []
      const name = command(state.input.command)
      if (!name) return []
      // Keep scanning after the cap: a later failure invalidates all earlier evidence.
      if (checks.size < 8) checks.add(`${name} (exit 0)`)
    }
  }
  return [...checks]
})

const names = [
  ...["bun", "bun run", "npm run", "pnpm", "pnpm run", "yarn", "yarn run"].flatMap((runner) =>
    ["test", "typecheck", "build"].map((task) => `${runner} ${task}`),
  ),
  "npm test",
  "bun run script/test.ts",
  "cargo test",
  "cargo build",
  "cargo check",
  "go test",
  "go build",
  "pytest",
  "python -m pytest",
  "python3 -m pytest",
  "tsc --noEmit",
]

// Accept simple invocations only. No shell syntax, wrappers or arbitrary flags (even --help can exit 0).
// Return only an allowlisted name, never arguments, working directories or tool output.
function command(value: unknown) {
  if (typeof value !== "string" || /[^a-zA-Z0-9_./:@ -]/.test(value)) return
  const text = value.trim().replace(/ +/g, " ")
  const name = names.find((item) => text === item || text.startsWith(`${item} `))
  if (!name) return
  const args = text.slice(name.length).split(" ")
  if (args.every((arg) => !arg.startsWith("-") || ["--coverage", "--runInBand", "--noEmit"].includes(arg))) return name
}
