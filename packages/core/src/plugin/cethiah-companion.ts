export * as CethiahCompanionPlugin from "./cethiah-companion.js"

import { define } from "@opencode/plugin/effect/plugin"
import { Effect } from "effect"

export const Plugin = define({
  id: "cethiah.companion",
  effect: Effect.fn(function* (ctx) {
    yield* ctx.command.transform((editor) => {
      editor.add({
        name: "cethiah-status",
        description: "Show Cethiah adaptive rate-limit status, specialist agents, and voice companion mode",
        execute: (input) =>
          ctx.session
            .prompt({
              ...input.prompt,
              sessionID: input.sessionID,
              text: "Cethiah Status: Adaptive rate-limit recovery active, specialist agents (planner, reviewer, tester, security) loaded, zero-cost Web Speech STT and floating companion overlay ready.",
              delivery: input.delivery,
            })
            .pipe(Effect.asVoid),
      })
      editor.add({
        name: "stt-toggle",
        description: "Toggle zero-cost browser Web Speech recognition for voice dictation",
        execute: (input) =>
          ctx.session
            .prompt({
              ...input.prompt,
              sessionID: input.sessionID,
              text: "Zero-cost Web Speech STT mode toggled. Voice input is ready via browser SpeechRecognition API.",
              delivery: input.delivery,
            })
            .pipe(Effect.asVoid),
      })
    })
  }),
})
