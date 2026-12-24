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

**Phase 1 vertical slice implemented; Phase 2 animation runtime not started.** Work is on `dev`; `main` remains untouched. The CI run for `d253f19` has passed Core preflight, desktop architecture guardrails, and TUI companion regression; the desktop Rust build job is still running at this update.

- Added [the implementation plan](docs/companion/IMPLEMENTATION_PLAN.md), including the mandatory visual identity: original Cethiah referenced to Kaguya Shinomiya from *Kaguya-sama: Love Is War*, morena/tan Filipina complexion, predominantly black hair with visible restrained blonde highlights, and consistent identity across all animation frames.
- Added `packages/desktop/plugins/cethiah-companion/character/manifest.json` defining the hybrid sprite/optional-rig contract and initial animation states.
- Added the character asset pipeline guide with transparency, naming, consistency, packaging and validation requirements.
- Added `script/validate-companion-assets.mjs`. It checks the identity lock, required idle frames, safe relative paths, frame timing, and existence of every referenced asset.
- Generated and added the first transparent 124×136 WebP idle portrait at `character/sprites/idle/frame-000.webp`. It follows the requested black/blonde hair, morena/tan complexion, crimson eyes and red-accented dark uniform. It is a static idle pose, not an animation sequence.
- Updated the companion plugin to load that packaged asset through the Images service and render it once decoded, retaining the legacy SVG as a decode/package failure fallback.
- The generated concept sheet contains additional expression poses, but they are not yet integrated as runtime states; they require separate review and consistent frame packaging.
- Validation: WebP dimensions and alpha channel verified locally. Manifest validator is expected to pass with the committed idle frame, but a full local repository checkout and execution against GitHub's exact tree have not yet been performed. No desktop build or live native rendering claimed.
- Next: run the manifest validator against the exact checkout, verify desktop plugin packaging and live rendering, then implement sprite state selection/playback and the mood/activity controller. Tool/session event integration follows only after renderer stability.


- API audit confirmed the plugin contract exposes `Timeline.Changed`, `Server.OnEvent`, `Sessions.RoutedChanged`, `Store.Value`/`SessionValue`, `Windows.Changed`, `Images.State`/`Release`, and cooperative `task.delay` scheduling. These are supported primitives for the upcoming runtime and adapters; concrete server event names/payloads still need source-level verification before wiring tool reactions.
- Corrected the root README validator note: the required idle artwork is now committed, so the validator should no longer be described as intentionally failing.

- Phase 2 foundation added: a pure controller keeps mood and activity orthogonal, validates state values, rejects duplicate event IDs, and maps verified `session.execution.*`, `session.tool.*`, and `session.idle` events. The plugin subscribes through the documented `Server.OnEvent("session.")` signal, filters by the currently routed session ID, and resets on `Sessions.RoutedChanged` to prevent cross-session reactions.
- Added `script/test-companion-controller.mjs`; local Node execution passed all state-transition checks and `node --check` passed for the controller module. The controller is integrated for event state, but the renderer still displays the single shipped idle portrait until additional approved expression frames and the sprite player land.
- Source verification: event names and payload session IDs were checked against the repository's generated client event types; `Server.OnEvent`, `Sessions.RoutedChanged`, and `Timeline.Changed` are documented plugin contract APIs. This is not a live desktop verification.


## GitHub automation expansion

**Second automation milestone implemented on `dev`.**

- Added `.github/workflows/release-notes.yml`: SemVer-style version tags create GitHub Releases with generated notes; manual dispatch supports existing tags. It refuses to overwrite an existing release and does not build or publish binaries.
- Added `.github/workflows/development-health.yml`: weekly/on-demand read-only health report in the Actions job summary, covering recent workflow outcomes, open and stale PRs, Dependabot PRs, and stale issues.
- Added `.github/workflows/pr-review-assistant.yml`: metadata/path-based checklist comment for implementation tests, docs, STT, companion, workflow security, sensitive paths, and lockfiles. It does not check out PR code, approve, merge, or claim to be an AI code review.
- Updated the automation guide and root README.
- Release workflow guard was corrected to stop when a release already exists.
- Validation is pending on GitHub Actions for the latest commit. No release was published and no PR was approved or merged by this automation.

- Renderer integration advanced: the companion now reads the controller snapshot during render and displays a concise, state-derived status caption for thinking, working, completion, and mood reactions. Additional verified step/text/tool-input events now refine activity without incorrectly treating each tool success as turn completion. The character portrait itself remains a single idle frame; expression sprite playback is still outstanding.

- Added a persisted `showStatus` companion setting (default on) and a dedicated command to toggle activity/mood captions. The setting uses the documented plugin `Store.Value` persistence contract; it does not alter session or STT settings.

- Removed the old purple comet SVG as the character fallback. Cethiah's committed portrait is now the only character identity rendered; if the asset fails to load, the character area stays empty rather than silently substituting the unrelated legacy mascot. The speech balloon remains an independent SVG UI asset.
- Hardened controller event deduplication with a bounded 64-ID window and clear-on-session-reset behavior; extended the test to verify a new session can accept a reused event ID after reset.
- Event schema spot-check confirms `session.execution.started`, `session.step.started`, `session.step.first-token`, `session.text.started`, `session.tool.input.started`, `session.tool.called`, `session.tool.success`, `session.tool.failed`, execution terminal events, and `session.idle` are present in the generated server event inventory. Event filtering is by routed session ID.

- Added the first two expression assets to the runtime: curious and happy/celebrating. The renderer selects these poses from mood/activity state and falls back to the required idle portrait if an expression fails to decode. These are pose changes, not yet frame-by-frame animation; blink/loop playback and additional states remain to implement.

- Static inspection caught and fixed an initialization-order bug in the pose renderer before acceptance: the controller snapshot is now read before selecting an expression asset. The previous commit's CI was cancelled by rapid successive pushes, so the latest consolidated commit is being used to obtain a complete CI result.
- Local controller regression checks passed after extending coverage for event-ID reuse across session reset. The exact native plugin build and live rendering remain unverified; the user will perform compositor/device acceptance after implementation is complete.

- Added the annoyed expression pose and wired it into manifest validation and runtime selection. The expression set now includes idle, curious, happy, and annoyed. These are discrete poses; timed blinking and continuous animation are still not implemented.

- Added shy and sleepy expression assets and wired them into the manifest and pose selector. The integrated pose set now covers idle, curious, happy, annoyed, shy, and sleepy. Pose assets remain single-frame illustrations; actual blink loops and frame-timed animation remain outstanding.

- Added a configurable autonomous idle behavior: after `session.idle`, Cethiah can enter the sleepy/resting pose after 90 seconds, provided no newer event or user interaction changes the controller revision. The behavior is persisted in plugin settings and can be toggled with the companion idle-behavior command. The idle timer is cancelled on new session events, route changes, setting changes, and window close.
- Character interaction is now available even when no assistant reply is present; clicking Cethiah triggers a brief shy pose that yields immediately to newer session state.

- Lifecycle hardening: click-reaction timers are now tracked and cancelled on a newer server event, session route change, or window close. Autonomous idle scheduling is only armed while the companion window is open, and its timer is cancelled on close. Removed stale documentation that implied the old comet SVG was still the fallback.

- CI coverage expanded: `script/cethiah-preflight.sh` now runs both `script/validate-companion-assets.mjs` and `script/test-companion-controller.mjs` before the existing Core checks. This turns the character identity/asset contract and deterministic mood/activity state machine into regular CI gates rather than one-off local checks.

- Added a timed blink pose: while the companion window is open and Cethiah is neutral-idle or resting, a short eye-close pose is shown periodically. Blink scheduling pauses during active moods/activities and is cancelled on session changes or window close. This is the first timed animation behavior; broader multi-frame motion remains outstanding.


## Companion Phase 2 — lifecycle and settings hardening

- Fixed blink scheduling on companion open and routed-session changes. The scheduler now suspends instead of repeatedly waking while Cethiah is in an active/non-idle state; idle transitions, route changes, and the end of a click reaction re-arm it.
- Character interaction now cancels any pending blink before applying the shy reaction, preventing a blink pose from overriding a user interaction.
- Added native Settings › Plugins switches for activity captions and autonomous sleepy-idle behavior. Changes persist through the existing Store settings and update the open companion immediately. The existing command toggles remain available.
- Corrected stale plugin metadata that still described the removed comet mascot.
- Verified the plugin API contract for Images.Load/Images.State, ctx.AddSetting, ui.settingsRow, ui.switch, Windows.IsOpen, and cooperative task scheduling before using these APIs. The image service supports GIF/APNG decoding, but the currently committed character states are still separate static WebP poses; no multi-frame character animation is claimed.
- CI at the time of this milestone: Core preflight, TUI companion regression, and desktop architecture guardrails passed on the latest companion commit. Desktop Rust build checks were still running; see the Actions run before treating the entire pipeline as green.
- Remaining Phase 2 work: add reviewed multi-frame source artwork and runtime playback, broaden deterministic lifecycle tests, and verify the packaged plugin in the Linux desktop app. STT behavior is outside this companion change.

- Follow-up hardening: mood-only character clicks no longer force the controller activity to idle. Persisted settings are normalized when upgrading from older stored settings, and both the native settings switch and palette command now share the same autonomous-idle scheduling behavior. Manifest fallback policy is explicitly validated as omit-character to prevent mascot substitution.


## Companion Phase 2 — manifest-driven sprite playback

- Added a pure sprite player with deterministic frame timing, looping and one-shot sequences, interruption, pause/resume, reset, and disposal. It accepts scheduler functions so timing and cancellation can be regression-tested without desktop mocks.
- Integrated the player with the character manifest. The idle asset loads first; other pose sequences are lazy-loaded and cached on first use. Pose selection continues to derive from the independent mood/activity controller, with optional states falling back to the required idle portrait.
- Frame playback is paused while the companion window is closed and restarted on open. New session events, route changes, click reactions, and autonomous state transitions interrupt the previous pose sequence.
- Added the sprite-player regression test to the automated preflight. Corrected the mood-only controller regression assertion to check activity preservation while the controller is actually in the working state.
- Important limitation: all currently committed character pose assets are single-frame WebP images. The playback engine is ready for multi-frame manifest entries, but visible breathing/continuous motion still requires reviewed multi-frame artwork. Native desktop rendering remains unverified.


## Companion Phase 2 — sprite scheduler race hardening

- The first complete CI run after fixing the preflight executable bit passed all four jobs on `16365fec`: Core preflight, TUI companion regression, desktop architecture guardrails, and desktop Rust build checks.
- Source review found a cancellation race in the sprite player: a stale callback delivered after cancellation could clear the timer handle belonging to a newer animation generation. The callback now checks its generation before touching the active handle.
- Expanded the pure sprite-player regression to cover stale callback delivery, cancellation of the newer timer, empty sequences, single-frame sequences, invalid FPS fallback, and invalid scheduler dependencies.
- This change is submitted for CI verification; native Linux animation/rendering remains pending because the committed artwork is still single-frame.


## Companion Phase 3 — reduced-motion preference

- Added a persistent native Settings › Plugins control for reduced motion.
- When enabled, the renderer uses a single still frame, disables timed blinking, and suspends autonomous sleepy-idle scheduling. Turning it off restores normal scheduling without changing the current mood/activity state.
- The setting is backward-compatible with existing stored preferences and defaults to off.
- The change is awaiting CI. Multi-frame artwork and live native Linux acceptance remain open.


## Companion Phase 3 — reduced-motion callback race closure

- Hardened the delayed blink callback to re-check reduced-motion state at execution time, not only when scheduling. A callback already queued as the setting changes can no longer start a blink.
- Hardened the autonomous-idle callback to re-check reduced-motion, autonomous-behavior preference, window visibility, controller revision, and idle activity immediately before applying the sleepy state.
- This closes the time-of-check/time-of-use gap left by cancelling pending handles alone; cancellation is best-effort, so callbacks must independently validate current state.
- CI verification is pending for this change. Native desktop behavior and packaged asset rendering remain unverified.
