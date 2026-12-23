# Progress

Last updated: 2026-12-23

## Completed and verified

- **Private baseline (Phase 0):** Private Cethiah repository with upstream `v2.6.6` history and remote workflow quarantine.
- **Adaptive recovery (Phase 1):** Opt-in `cethiah_recovery` fallback, shared cooldowns, endpoint validation, pinned-model preservation, and bounded retries.
- **Specialist agents (Phase 2):** `planner`, `reviewer`, `tester`, and `security` roles with hardened read/grep/shell/delegation permissions.
- **Guardrails (Phase 3):** Project-local `cethiah-guardrails` skill plus automated `./script/cethiah-preflight.sh` (diff check, script syntax, Core typecheck, recovery/permission/command tests); wired into `script/build-cethiah.sh`.
- **Offline voice input (Phase 6):** Desktop Linux dictation uses local `whisper.cpp` and a checksum-verified Tiny English model; transcripts stay editable. Synthetic-speech transcription was verified locally.
- **Branding and installation (Phase 7 / installer):**
  - Native Rust/Rune desktop application builds and launches from the application menu.
  - Custom Cethiah wordmark replaces OpenCode in the desktop new-session view; TUI uses the user-provided star/heart logo.
  - English desktop locale, updater fallback, TUI messages, and CLI title are branded Cethiah.
  - `./install.sh` installs portable CLI and desktop binaries under `~/.local/share/cethiah`, isolated profile environment, voice assets, and XDG desktop/icon entries.
  - Verified installed `cethiah --version`, GUI launch via `gtk-launch cethiah`, and 368 core tests + 56 TUI tests passing.
- **Phase 5 developer commands:** `cethiah-status` (registered, reports real recovery flag, loaded specialist agents, and voice status) and `stt-toggle` (explains desktop microphone shortcut) are registered through the built-in plugin and covered by `plugin.test.ts`.
- **Floating companion:** `packages/desktop/plugins/cethiah-companion` provides an always-on-top reply bubble with a cute companion face (`(˶ᵔ ᵕ ᵔ˶)`) in the header and greeting (`/companion` or `mod+alt+b`); plugin files are installed with the desktop app.
- **Send fix:** local builds now report the release version `2.6.6` instead of a `0.0.0-local` preview, allowing the free model provider to accept prompts; verified with `cethiah run "Say hi in exactly one word."` → `Hi`.

## Unfinished

- **Phase 4 integrations:** GitHub, Linear, Supabase, and custom API automation profiles are not implemented.

## Validation gaps

- Synthetic-speech offline transcription was tested; a live microphone press-to-dictate flow has not been verified on this machine.
- Companion bubble creation was verified; a live end-to-end spoken exchange has not been verified.
- Full monorepo `bun run check` was not run; focused Core, TUI, CLI service, and desktop build checks passed.
