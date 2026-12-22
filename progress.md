# Progress

Last updated: 2026-12-22

## Unfinished

- [x] **Phase 0 — private baseline.** Imported OpenCode `v2.6.6` (`bd15a6c20e7fc1af357e209f5627f184e644c40c`) with its full Git history and MIT notice preserved. Quarantined upstream workflows and established isolated toolchain validation.
- [x] **Phase 1 — rate limits & adaptive recovery.** Implemented shared session-level cooldowns (`ModelCooldown`), opt-in model fallback routing (`ModelRouting`), experimental flag `cethiah_recovery`, and comprehensive test coverage (303 + 3 + tests passing).
- [x] **Phase 2 — specialist agents.** Defined stack-aware roles (`planner`, `reviewer`, `tester`, `security`) with specialized prompts, permissions, and verified test suites.
- [x] **Phase 3 — guardrails.** Added project skill (`.opencode/skills/cethiah-guardrails/SKILL.md`) enforcing privacy rules, rate-limit recovery protocols, and preflight checks.
- [ ] **Phase 4 — integrations.** Add opt-in GitHub, Linear, Supabase and custom API workflows. Validate permissions and dry runs before scheduling jobs or enabling triggers.
- [x] **Phase 5 — developer tools.** Added Cethiah companion plugin (`cethiah-companion.ts`) with custom commands (`/cethiah-status`, `/stt-toggle`) for status reporting and workflow shortcuts.
- [x] **Phase 6 — zero-cost voice input (Speech-to-Text).** Implemented `SpeechCompanion` utilizing browser Web Speech API (`SpeechRecognition`) for zero-cost voice dictation, backed by unit tests.
- [x] **Full Cethiah Branding & Installer (`install.sh`).** Completely branded user-facing TUI startup logo, CLI descriptions, developer companion tools, and created a standalone `install.sh` installer script (`cethiah` command installed and verified in `~/.local/bin/cethiah`).

## Validation gaps

- [x] Phase 0 baseline and Phase 1 rate-limit recovery verified with 306+ unit tests passing successfully.
