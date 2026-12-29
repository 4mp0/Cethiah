# Progress

## Companion and installation

- [x] Remove the new-session shortcut panel. Keep the composer menu and slash commands.
- [x] Render 1,200 motion frames across 20 sequences from the blonde companion key art. Preserve the original swept silhouette and ribbon.
- [x] Add adaptive four-band noise suppression for Linux offline preview and final transcription.
- [x] Rebuilt and installed the Linux cleanup change for grouped math and code. Verify real speech and recognition accuracy separately.
- [x] Add per-user Windows x64 setup packaging, optional shortcuts and CLI PATH integration.
- [x] Add desktop performance settings, incremental cleanup and Linux automatic mode.
- [ ] Review live memory pressure, recovery and motion on the ThinkPad.
- [x] [Windows Server 2025](https://github.com/4mp0/cethiah/actions/runs/52420928742/job/162156393653) verified an in-place upgrade between two 2.6.6 installers, CLI startup, PATH restoration, uninstall and preservation of user data.
- [x] [Installed Windows CLI](https://github.com/4mp0/cethiah/actions/runs/52421514177/job/162158406257) exported a profile to a path containing spaces, identified an agent conflict, preserved the local edit on merge, replaced it on request and restored it on rollback.
- [x] [Windows setup with the Linux CLI](https://github.com/4mp0/cethiah/actions/runs/52426282437/job/162174490432) passed upgrade, bundled archive and plugin checksum verification, settings recovery and removal. See the [installer guide](CETHIAH.md#windows-x64-installation).
- [x] [Provisioned Ubuntu 24.04 on WSL 2](https://github.com/4mp0/cethiah/actions/runs/52426768589/job/162176118755) with the installed plugin's commands. Discovery and version checks passed as root.
- [x] [Connected Windows to the Ubuntu service](https://github.com/4mp0/cethiah/actions/runs/52428787919/job/162182791612) under a regular account and verified its process ID.
- [ ] Verify the Windows desktop Settings flow for installing and selecting the WSL server.

## Live discovery

- [x] The installed server listed 20 skills, six web search providers, three requested primary agent choices and the Researcher subagent. Default web search returned ten results via TinyFish.

## Desktop help and portable settings

- [x] Point native menus and feedback actions to the private Cethiah project.
- [x] Bundle offline highlights, add `/whatsnew` and show local installation guidance on builds without an updater.
- [x] Exclude absolute instruction and skill paths and common filesystem references in portable text fields.
- [x] Confirm the installed CLI backup preview and restore on a disposable profile. Both merge and replace restored the original JSONC and agent, and removed the newly imported skill.
- [ ] Confirm the same preview and restore through the installed Settings UI.

### Coding workbench

- [x] Add task guidance, catalog capabilities and an Image badge to model selection.
- [x] Bring planning, debugging, image attachment and opt-in Linux region capture to the new-session composer.
- [x] Add a hardware workbench with project detection, device discovery, explicit local builds and editable prompts.
- [x] Refresh the Cethiah draft layout and keep the composer accessible on short screens.
- [x] Add active-session coding tools, a change summary, editable task prompts and a searchable model comparison.
- [x] Extend region selection to X11 and support Flameshot when the preferred tools are absent.
- [x] Connect local Arduino CLI, PlatformIO and ESP-IDF to the Linux launcher. Confirm tool versions and installed Arduino cores.
- [x] Verify the local Arduino CLI 1.6.1, PlatformIO 6.2.0 and ESP-IDF 5.5.5 installations. Compile an isolated Uno sketch with one job. No upload was attempted. Two generic serial ports had no recognized board.
- [x] Separate unmatched ports from recognized devices in the scan and exclude unnamed ports from the AI draft.
- [ ] Confirm live layout, image delivery and toolchain behavior on a connected board. See the [workbench guide](docs/workbench.md).

## Desktop update, 2026-12-28

- [x] Remove roaming and Notes, keep window placement separate from idle animation and resize the Linux companion in place.
- [x] Filter recognition loops and advance past failed preview windows.
- [x] Add native backup pickers, private repository recall, grouped file counts and conflict actions.
- [x] Review the generated idle sheet. Keep it out of the runtime due to differences in the character.
- [x] Align WSL discovery with the local Cethiah launcher.
- [ ] The user will assess live behavior. Earlier acceptance entries refer to their original builds.

## Companion workspace stabilization

- [x] Verify Hyprland workspace pinning on the installed companion across a
  workspace switch. The main Cethiah window remains unpinned.
- [x] Add derived seven-frame blink artwork, scale-aware bounds, and host
  reduced-motion handling.
- [ ] Verify native reply resizing and animation quality across platforms.
- [x] Generate a second expression sheet and integrate nine aligned drawings for eyelids, gaze and speech.

## Companion motion expansion

- [x] Expanded four motion atlases to 24 frames and added listening, greeting, and concern sequences.
- [x] Prevent late tool results from interrupting an active response.
- [x] Validate atlas metadata and controller/playback behavior.
- [ ] Review the new sequences and rapid interactions in the native desktop window.

## Companion research and playback

- [x] Document animation-state, interruption, and reduced-motion recommendations in the companion implementation plan.
- [x] Schedule sprite frames against elapsed time, skip overdue frames, and preserve pause position.
- [x] Verify delayed callbacks and reentrant playback with the companion player checks. Asset validation passes.
- [ ] Review native transition quality and profile Linux and Windows resource use.

## Windows compatibility and Linux build

- [x] Added a native Windows PowerShell build that stages the desktop, CLI, plugins, and launchers in a new folder.
- [x] Resize the companion in place and use the host-resolved CLI for desktop backup operations. Windows backup path entry accepts drive and UNC paths.
- [x] Add desktop performance settings, incremental cleanup and Linux automatic mode.
- [ ] Review live memory pressure, recovery and motion on the ThinkPad.
- [ ] Verify companion placement and backup operations through the Windows desktop UI. The Windows build and installed CLI checks are recorded above.
- [x] Install the Linux desktop build and plugins. The rebuild took 3m 52s at nice level 12 with a peak child RSS of 2.80 GiB.

## Current integration

- [x] Consolidated the companion and repair histories into `dev` and pushed them to GitHub.
- [x] Added build stage timing and failure reporting to `script/build-cethiah.sh`. Desktop builds use one Cargo job and the documented runtime optimization setting.
- [x] Retired the Roaming switch and timer. Reply resizing remains available.
- [x] Added merge or replace selection to settings restore, with the chosen mode shown before confirmation. Local folder imports are now discoverable in the prompt.
- [ ] Verify the new settings flow and fixed placement in the installed app.
- [x] Integrate companion and settings improvements.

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

**Current state:** the latest Linux desktop build and CLI/TUI build are installed. The companion idle window is 132×142 with no status text; a visible reply targets 300×164, but live expansion/shrink still needs a reply transition to verify. The live Hyprland window is pinned across workspaces. Runtime poses use the original character art, with predominantly black hair and blonde highlights. The renderer and validator now accept up to 60 frames per state at 60 fps; reviewed multi-frame artwork and the remaining live session acceptance are still open.

- Character identity is locked to an original Cethiah inspired by Kaguya Shinomiya: morena/tan Filipina complexion, predominantly black hair with visible restrained blonde highlights, crimson eyes, and the red-accented dark uniform. The asset validator enforces the identity brief, safe paths, required idle frame, and referenced-file existence.
- The manifest-driven sprite player supports looping and one-shot sequences, interruption, pause/resume, reset, disposal, and stale-callback rejection. Its pure regression suite covers timing, looping, interruption, cancellation races, empty/single-frame sequences, invalid FPS, and scheduler validation.
- The plugin lazily loads manifest frames, reuses image handles, derives poses from independent mood/activity state, and suspends playback while the window is closed. Session events are filtered to the routed session and route changes reset state.
- Persistent settings cover autonomous sleepy-idle behavior, reduced motion, character size, blink interval, and animation intensity. The obsolete status caption command has been removed; there is no “Thinking” label in the companion window.
- Persistent character scale is now exposed through the documented native slider API (0.75×–1.25×); the selected dimensions are applied to the rendered image and its layout frame. CI verified source-level checks and the Rust desktop build, but native slider interaction/visual sizing still need live acceptance.
- Latest lifecycle source review found that opening the companion or changing routed sessions reset activity without re-arming autonomous idle. The scheduler is now re-armed after both transitions and remains guarded by visibility, preference, reduced-motion, and idle-state checks. The lifecycle follow-up, blink timer generation guards, asset metadata parser tests, asset validation, and desktop build checks all passed CI run [#51516841125](https://github.com/4mp0/cethiah/actions/runs/51516841125).
- The renderer contract exposes image-node scale/rotation/origin/offset transforms, but no verified skeletal rig API. Rigging remains an optional experiment and is deferred until layered source art and native packaging/performance can be validated.
- Still open: visible reply expansion/shrink and click interaction, real session-switch/failure reactions, multi-display placement, and STT non-regression. The screenshot verifies the current compact native window only; CI does not prove these behaviors.
- Multi-frame character art remains blocked until the built-in image-generation tool is available or reviewed frames are supplied. The checked-in expression cells are static states, not full animation.


- **Asset contract hardening verified:** the validator now inspects PNG/WebP dimensions and alpha metadata, rejects unsupported/corrupt headers and non-transparent frames, and enforces matching canvas sizes within each state. Pure parser regression tests cover PNG, WebP VP8X/VP8L, opaque images, and unsupported formats. This change passed Core preflight in CI run [#51516841125](https://github.com/4mp0/cethiah/actions/runs/51516841125).

- **Compact companion update:** the idle window is 132×142; reply size is now 300×164. Activity captions and the stale caption command are removed. The manifest references the original idle and expression WebPs. The installed native app rendered the original idle sprite; `node script/validate-companion-assets.mjs` passed. The complete reply/session acceptance matrix remains open.
- **Current companion work:** The Notes page was later retired; the sprite player/validator accept and test 60-frame 60fps sequences; and the Hyprland launcher rule pins the live companion across workspaces. The active Cethiah profile now includes all 23 user agents (orchestrator default and researcher), 10 skills, and 7 local plugins copied from the OpenCode user config. All 9 MCP definitions are present but disabled; credentials and service state were not copied. Reply resize remains the one live UI check that needs an actual response.
- **Fade-free interaction update:** Added scale/slide transitions for state and reply changes, click reactions cycling through existing expressions, and display clamping with Wayland-safe reopen on resize. Live reply expansion/collapse and reduced-motion acceptance remain open.

- **Companion playback stabilization:** Reviewed the supplied playback and corrected persistent sleeping poses, whole-character rocking, atlas-offset rendering, and click/session state interference. Individual anchored motion frames and decoded-frame preparation replace the previous native atlas path. Focused controller, sprite-player, and asset validation checks pass. Native playback acceptance and independently drawn transitions remain open.
