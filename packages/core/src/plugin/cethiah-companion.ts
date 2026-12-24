export * as CethiahCompanionPlugin from "./cethiah-companion.js"

import { define } from "@opencode/plugin/effect/plugin"
import { TuiEvent } from "@opencode/schema/tui-event"
import { Effect } from "effect"
import { Bus } from "../bus.js"
import { Flag } from "../flag.js"
import { CethiahPipeline } from "../session/cethiah-pipeline.js"

const specialists = ["planner", "coder", "reviewer", "tester", "security"] as const

export const Plugin = define({
  id: "cethiah.companion",
  effect: Effect.fn(function* (ctx) {
    const bus = yield* Bus.Service
    const flag = yield* Flag.Service
    const notify = (title: string, message: string) =>
      bus
        .publish(
          TuiEvent.ToastShow,
          { title, message, variant: "info", duration: 8_000 },
          { location: { directory: ctx.location.directory, workspaceID: ctx.location.workspaceID } },
        )
        .pipe(Effect.asVoid)

    yield* ctx.command.transform((editor) => {
      editor.add({
        name: "pipeline",
        description: "Run a bounded plan, implementation and verification workflow (opt-in)",
        execute: (input) =>
          Effect.gen(function* () {
            if (!(yield* flag.enabled("cethiah_pipeline")) || !(yield* flag.enabled("codemode_agents")))
              return yield* notify(
                "Pipeline disabled",
                "Enable experimental.cethiah_pipeline and experimental.codemode_agents.",
              )
            const task = input.prompt.text?.trim()
            if (!task) return yield* notify("Cethiah pipeline", "Usage: /pipeline <task>")
            yield* ctx.session.prompt({
              ...input.prompt,
              sessionID: input.sessionID,
              delivery: input.delivery,
              text: CethiahPipeline.prefix + task,
            })
          }),
      })
      editor.add({
        name: "cethiah-status",
        description: "Show Cethiah recovery, specialist agents, and voice readiness",
        execute: () =>
          Effect.gen(function* () {
            const recovery = yield* flag.enabled("cethiah_recovery")
            const agents = (yield* ctx.agent.list()).data
            const loaded = specialists.filter((name) => agents.some((agent) => agent.name === name))
            yield* notify(
              "Cethiah status",
              [
                `rate-limit recovery: ${recovery ? "enabled" : "off (opt-in via cethiah_recovery)"}`,
                `specialists: ${loaded.length ? loaded.join(", ") : "none"}`,
                "voice: local offline whisper in Cethiah Desktop (Ctrl+Shift+M); terminal dictation unavailable",
              ].join(" · "),
            )
          }),
      })
      editor.add({
        name: "stt-toggle",
        description: "Explain how to toggle voice dictation in Cethiah Desktop",
        execute: () =>
          notify(
            "Cethiah voice input",
            "Use the microphone button or Ctrl+Shift+M in Cethiah Desktop. Terminal sessions do not capture audio.",
          ),
      })
    })
  }),
})
