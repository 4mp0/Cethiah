# Progress

Last updated: 2026-12-24

## GitHub automation milestone

**Milestone added — automated development maintenance on `dev`.**

- Added weekly Dependabot update groups for Bun (`bun.lock`), Rust (`packages/desktop`), and GitHub Actions.
- Added pull-request triage that applies existing `bug`, `enhancement`, and `documentation` labels from title prefixes and changed paths. The metadata-only `pull_request_target` workflow does not check out or execute PR code.
- Added a weekly scheduled run to the existing four-job Cethiah CI workflow, in addition to push, pull-request, and manual triggers.
- Reworked the PR template to request exact verification evidence, risk/rollback notes, and explicit disclosure of unverified hardware/provider behavior.
- Documented behavior and security boundaries in [docs/development/GITHUB_AUTOMATION.md](docs/development/GITHUB_AUTOMATION.md).
- These automation files were committed to `dev`; they have not yet completed a fresh Actions validation run. Dependabot's first scan/PRs are also pending. No auto-merge or auto-close behavior was enabled.

## Stabilization milestone

**Phase 3 active — transcript quality and safe delivery. Phases 1 and 2 code verification are complete; live microphone acceptance remains pending.** The active plan
and phase exit criteria are in [docs/stabilization/README.md](docs/stabilization/README.md).

- Work targets `dev`; `main` is intentionally untouched.
- Native Linux Whisper dictation is distinct from browser Web Speech recognition.
- Phase 1 browser speech lifecycle changes passed Core preflight and TUI regression (4 tests, 21 assertions). Phase 2 initially made the native Whisper timeout recording-length-aware. The follow-up STT change removes the elapsed-time recording cutoff and replaces it with a 64 MiB in-memory audio ceiling (about 17 minutes of stereo capture). The fixed 120-second transcription budget is replaced by a configurable 600-second watchdog; set `CETHIAH_STT_WATCHDOG_SECS=0` to disable it. Cancellation remains available. New code awaits CI build verification. [CI run #51494896972](https://github.com/4mp0/cethiah/actions/runs/51494896972) passed all four jobs.
- Desktop live microphone capture, live Whisper output, and a live spoken
  assistant exchange remain unverified.
- The separate `cethiah-repair` branch has nine commits beyond the previous
  `dev` baseline. Those changes will be reviewed and ported selectively,
  rather than merging the branch wholesale.

## Completed and verified

- **Backup & Sync:** Installed native Settings page and `cethiah profile` CLI. Previewed a synthetic OpenCode folder in Settings. Verified local folder import, JSON export, rollback and re-import with the installed binary and isolated config. Six transfer tests passed. Only selected global settings, agent and command definitions and SKILL.md travel; imported MCP entries are disabled. The latest rollback record remains local.
- **Companion:** Verified the eight-second timeout and click-to-reveal behavior in the native fixture.

- **Private baseline (Phase 0):** Private Cethiah repository with upstream `v2.6.6` history and remote workflow quarantine.
- **Adaptive recovery (Phase 1):** Opt-in `cethiah_recovery` fallback, shared cooldowns, endpoint validation, pinned-model preservation, and bounded retries.
- **Specialist agents (Phase 2):** `planner`, `coder`, `reviewer`, `tester`, and `security`. The coder asks for edit and shell permission. The opt-in `/pipeline <task>` command asks Build to run the planner and coder, then fan out to tester, reviewer and security. One correction and full revalidation are allowed. Scripted-model integration checks exercise the child sessions, recorded check metadata and duplicate-call rejection in both Code Mode configurations.
- **Guardrails (Phase 3):** Project-local `cethiah-guardrails` skill plus automated `./script/cethiah-preflight.sh` (diff check, script syntax, Core typecheck, recovery/permission/command tests); wired into `script/build-cethiah.sh`.
- **Offline voice input (Phase 6):** Desktop Linux dictation uses local `whisper.cpp` and a checksum-verified Tiny English model. The installed app uses pipes for the recorder and transcriber. With synthetic input, pressing Stop appended the transcript to an existing draft without submitting it.
- **Branding and installation (Phase 7 / installer):**
  - Native Rust/Rune desktop application builds and launches from the application menu.
  - Custom Cethiah wordmark replaces OpenCode in the desktop new-session view; TUI uses the user-provided star/heart logo.
  - English desktop locale, updater fallback, TUI messages, and CLI title are branded Cethiah.
  - `./install.sh` installs portable CLI and desktop binaries under `~/.local/share/cethiah`, isolated profile environment, voice assets, and XDG desktop/icon entries.
  - Verified installed `cethiah --version`, GUI launch via `gtk-launch cethiah`, and 368 core tests + 56 TUI tests passing.
- **Phase 5 developer commands:** `cethiah-status` (registered, reports real recovery flag, loaded specialist agents, and voice status) and `stt-toggle` (explains desktop microphone shortcut) are registered through the built-in plugin and covered by `plugin.test.ts`.
- **Desktop dictation:** On Linux, `/stt`, `/stt toggle`, `/stt-toggle`, and the mic button control local capture. The segmented meter measures audio, not speech confidence. Stop transcribes into the draft; Escape cancels. Verified synthetic sound, silence, cancellation and inverted stereo channels in the native composer.
- **Floating companion:** The installed Linux app opens a frameless comet character. New assistant replies appear in a manga balloon; click the character to hide or reveal the latest reply. Verified a fixture reply, Hyprland workspace pinning, closing the editor with the character still visible, and reopening via the Cethiah tray. Tray menu: Open, Show / hide companion, Quit. No login startup.
- **Provider connection:** Keep the CLI package version but use the `local` service channel to match the desktop. On Linux, Cethiah's default port is 49375, not the upstream release's 49374. Existing local and release databases are not merged. The launcher keeps a release-only profile on its original database.
- **Optional OpenCode Go:** Desktop, bundled CLI and TUI offer Go before a key is saved. Verified the installed desktop's Connect → OpenCode Go API-key form without entering credentials.

## Unfinished

- **Phase 2 orchestration:** Validate with a live provider, cancellation during active edits, and restart. The in-memory lease excludes other pipelines for the same canonical project in one service, not separate services or unrelated editors. No automatic pipeline restart.
- **Phase 3 guardrails:** The pipeline requires three passing reports and recorded foreground verification with exit zero. Missing, denied, unsupported or failing checks stop the run. Command metadata does not prove coverage or detect later unrelated edits. Extend to revision-bound project-specific checks.
- **Phase 4 integrations:** GitHub, Linear, Supabase, and custom API automation profiles are not implemented.
- **Phase 5 workflows:** Persistent task tracking, evidence-based changelogs and context summaries remain separate from the two existing commands.

## Validation gaps

- A managed Big Pickle request reached the provider but hit its free usage limit. A successful reply still requires available quota and an accessible model. Go is an optional provider, not a prerequisite for other providers.
- Synthetic-speech offline transcription was tested; a live microphone press-to-dictate flow has not been verified on this machine. The new extended-recording buffer ceiling and configurable watchdog also require CI build verification and live acceptance.
- Companion bubble creation was verified; a live end-to-end spoken exchange has not been verified.
- Multi-window tray handoff and behavior on compositors other than Hyprland remain unverified.
- **Private GitHub Push/Pull:** Live round trip pending. Requires `/usr/bin/gh`, user authentication and an existing private repository. No live settings were uploaded. Review exported free text before sharing; secret filtering is heuristic.
- Full monorepo `bun run check` was not run; focused Core, TUI, CLI service, and desktop build checks passed.

## Cethiah Companion v2

**Current state:** Phase 1 asset contract and baseline portrait are implemented and CI-validated; packaged native rendering acceptance remains pending. Phase 2 sprite playback is integrated and regression-tested, but the committed character art is still single-frame. Phase 3 mood/activity behavior, autonomous idle, captions, reduced motion, and persistent character scale (0.75×–1.25×) are implemented. The scale-setting follow-up ensures both the image node and its layout frame use the selected dimensions. Phase 4 verified event adapters are integrated. Phase 5 rigging is deferred pending layered source artwork. Phase 6 optimization and native acceptance remain open. Scale commits `ac2b88b` and `23db41c` passed all four CI jobs in run [#51520617702](https://github.com/4mp0/cethiah/actions/runs/51520617702). All work targets `dev`; `main` is untouched.

- Character identity is locked to an original Cethiah inspired by Kaguya Shinomiya: morena/tan Filipina complexion, predominantly black hair with visible restrained blonde highlights, crimson eyes, and the red-accented dark uniform. The asset validator enforces the identity brief, safe paths, required idle frame, and referenced-file existence.
- The manifest-driven sprite player supports looping and one-shot sequences, interruption, pause/resume, reset, disposal, and stale-callback rejection. Its pure regression suite covers timing, looping, interruption, cancellation races, empty/single-frame sequences, invalid FPS, and scheduler validation.
- The plugin lazily loads manifest frames, reuses image handles, derives poses from independent mood/activity state, and suspends playback while the window is closed. Session events are filtered to the routed session and route changes reset state.
- Persistent settings currently cover activity captions, autonomous sleepy-idle behavior, and reduced motion. Reduced motion uses a still frame and prevents blink/autonomous callbacks from reactivating after the preference changes.
- Persistent character scale is now exposed through the documented native slider API (0.75×–1.25×); the selected dimensions are applied to the rendered image and its layout frame. CI verified source-level checks and the Rust desktop build, but native slider interaction/visual sizing still need live acceptance.
- Latest lifecycle source review found that opening the companion or changing routed sessions reset activity without re-arming autonomous idle. The scheduler is now re-armed after both transitions and remains guarded by visibility, preference, reduced-motion, and idle-state checks. The lifecycle follow-up, blink timer generation guards, asset metadata parser tests, asset validation, and desktop build checks all passed CI run [#51516841125](https://github.com/4mp0/cethiah/actions/runs/51516841125).
- The renderer contract exposes image-node scale/rotation/origin/offset transforms, but no verified skeletal rig API. Rigging remains an optional experiment and is deferred until layered source art and native packaging/performance can be validated.
- Native Linux rendering, packaged asset resolution, real session-switch reactions, compositor behavior, CPU/memory impact, and STT non-regression still require acceptance evidence. CI does not prove those runtime behaviors.
- Next gates: integrate reviewed multi-frame idle/blink artwork; refine only settings supported by the verified plugin UI contract; then run the documented native acceptance checklist. All four CI jobs passed at `b4b18ab`; packaged native rendering, real session reactions, compositor behavior, performance, and STT non-regression remain unverified. Do not mark any phase complete until its exit criteria are met.


- **Asset contract hardening verified:** the validator now inspects PNG/WebP dimensions and alpha metadata, rejects unsupported/corrupt headers and non-transparent frames, and enforces matching canvas sizes within each state. Pure parser regression tests cover PNG, WebP VP8X/VP8L, opaque images, and unsupported formats. This change passed Core preflight in CI run [#51516841125](https://github.com/4mp0/cethiah/actions/runs/51516841125).


## Active acceptance work — 2026-12-24

### STT Phase 3

- Resolved the committed merge-conflict markers in `packages/desktop/features/dictation/src/offline.rs` on branch `fix/stt-merge-conflict`, commit `0bc62e452dc92b89a9a8773ab605978820ffc8f7`; PR [#15](https://github.com/4mp0/cethiah/pull/15) targets `dev`.
- The conflict resolution preserves the configurable worker watchdog and cancellation-aware shared transcription helper; the partial-transcription call supplies its bounded partial deadline.
- CI run [#51526212943](https://github.com/4mp0/cethiah/actions/runs/51526212943): Core preflight, TUI companion regression, and desktop architecture guardrails passed. Native Rust dictation build remained in progress at the time of this update. STT Phase 3 is not accepted until that build passes and supported transcript-delivery checks are recorded.
- Live microphone/Whisper hardware acceptance, editor/caret behavior, silence/noise, cancellation, and route-switch acceptance remain pending.

### Companion animation and settings

- PR [#16](https://github.com/4mp0/cethiah/pull/16), branch `feature/companion-existing-asset-blink`, adds a three-frame blink sequence using only the existing idle portrait and blink expression, with timing derived from manifest frame count and effective FPS.
- The same PR adds a persistent native Animation intensity slider (0.5×–1.5×) and applies the setting consistently to playback speed and blink completion timing.
- Source was fetched back from the branch to verify the manifest has three frame entries, the setting is normalized/clamped, and the slider is wired. No CI run had been reported for PR #16 at this update.
- The repository still has only one idle portrait frame. Continuous idle/breathing animation cannot be claimed complete; it requires additional reviewed multi-frame artwork. Native packaged rendering, animation cadence, compositor behavior, and resource use remain pending.

### Settings, native integration, and performance gates

- Existing persistent settings on `dev`: activity captions, reduced motion, autonomous idle behavior, and character scale (0.75×–1.25×). PR #16 adds animation intensity.
- Speech, sound, and free-form window positioning controls remain unimplemented because their native service/API support has not been established in the inspected plugin contract. Do not expose nonfunctional controls.
- Native session reactions, session switching, close/reopen, tray handoff, stale callback handling, missing/corrupt asset fallback, CPU/memory impact, and STT non-regression require live/packaged acceptance; source inspection and CI do not prove them.


## Latest acceptance update — 2026-12-24

- STT PR #15: all four jobs passed in CI run #51526212943, including the native Rust dictation feature check. This resolves the build gate for the conflict-marker fix; live microphone/Whisper, editor/caret insertion, cancellation under real inference, and no-auto-submit behavior remain to be accepted on a running desktop.
- Companion PR #16: its first CI run #51527004976 failed for two specific reasons: the branch still contained the old STT conflict block from dev, and the proposed three-frame blink sequence violated the manifest validator's same-canvas rule (idle 124×136; blink expression 93×102). The PR branch has now been updated with the verified STT helper and a single-frame blink pose. A fresh CI run is still required; do not report that branch as green yet.
- The current art supports a short closed-eye pose followed by a return to the idle image, not a three-frame manifest animation or continuous breathing. Additional reviewed art is needed for idle motion.
- No native packaged rendering, compositor, real session-switch, microphone, or performance acceptance was run in this environment. These remain explicit blockers.


## STT test coverage follow-up — 2026-12-24

An attempted inline Rust regression module was rejected by the desktop architecture guardrail, which explicitly prohibits automated tests in this workspace. Those tests were removed; no test framework or guardrail exception was added. The implementation remains subject to the existing native build check, while behavior requiring a running desktop remains on the acceptance checklist.


## Latest source correction — 2026-12-24

The rejected inline Rust test module has been removed in accordance with `packages/desktop/AGENTS.md`; the architecture guardrail remains unchanged. The STT and companion branches now have clean source revisions in CI runs #51530025224 and #51530038113. The final companion UI-description revision is queued in run #51530165471. The companion also now reschedules the active blink completion timer if animation intensity changes mid-blink, preventing the pose duration from drifting from the selected setting. Results remain pending.


## Companion and STT acceptance update — 2026-12-24

- Companion PR #16 latest source revision passed all four jobs in CI run [#51530165471](https://github.com/4mp0/cethiah/actions/runs/51530165471), including Core preflight, TUI regression, desktop architecture guardrails, and native Rust dictation feature build.
- Animation intensity (0.5×–1.5×) is persistent. It scales sprite playback cadence and the duration of timed expressions; changing it during a blink reschedules the completion timer. The existing blink art is a single still image, not a multi-frame animation.
- Clean STT PR #15 source revision passed Core preflight, TUI regression, and architecture guardrails in run [#51530025224](https://github.com/4mp0/cethiah/actions/runs/51530025224); native Rust feature check was still running at last poll.
- Documentation PR #17's Rust check failed because base `dev` still contains the original unresolved conflict markers; the clean fix is in PR #15 and carried in PR #16. Re-run docs CI after the base branch is repaired.
- Native microphone/Whisper/editor acceptance, packaged companion rendering, session reaction verification, compositor lifecycle, and performance measurements remain unverified. No automated tests were added under `packages/desktop`, in accordance with its explicit architecture rule.
