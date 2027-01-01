# Cethiah assessment and implementation plan

**Updated:** 2027-01-01
**Integration branch:** `dev`
**Repository:** public [4mp0/Cethiah](https://github.com/4mp0/Cethiah)

This file is the working roadmap for Cethiah. Keep it current as work lands;
check off an item only after the change and its verification are complete.

## Current desktop work

### Public repository

- [x] Confirm the repository is public and the integrated source matches the Linux candidate at `fefe09d442`. Keep personal settings sync private.
- [ ] Confirm private vulnerability reporting is enabled and review GitHub secret scanning alerts with an authorized account.
- [x] Verified the [Windows x64 setup](https://github.com/4mp0/Cethiah/actions/runs/53078743347) from `a367a78e44` after shortening the Chromium build path. The [installation review](https://github.com/4mp0/Cethiah/actions/runs/53083746568) verified the installer digest, upgraded from `cbc322ff7c`, restored synthetic settings, installed and upgraded the bundled CLI on WSL 2, verified the service connection, and uninstalled while retaining the profile. Interactive desktop testing remains open.
- [x] Verified the public [triage](https://github.com/4mp0/Cethiah/actions/runs/53078890001) and [review](https://github.com/4mp0/Cethiah/actions/runs/53078889944) workflows on PR #36. Both ran on a regular pull request event. Fork and Dependabot summary behavior was checked locally with synthetic events.

### Linux release candidate

- [x] Match the T and I stems to the two-block uprights of the H. Preserve their horizontal bars and centerlines across the static, moving and interactive wordmarks. Built the Linux desktop and inspected the live block lettering.
- [x] Run Cethiah preflight and the focused TUI suite. All 178 selected tests passed. The workspace type checks completed with one package at a time.
- [x] Include the browser, English offline dictation runtime, plugins and CLI in the [Linux candidate](docs/release-candidate.md) packaging script. Record the source revision alongside the compatibility version.
- [ ] Before public distribution, complete the platform review, signing and distribution checks. Keep this candidate private.

### Personal memory and Backup & Sync

See [Personal memory](docs/memory.md) for setup, coverage, privacy and sync behavior.

- [x] Add opt-in memory in Settings and `/memory`. The isolated Linux desktop saved a manually entered preference and suggested another from a prior user message. The local model simulator received both in a new session after approval.
- [x] Learn from recent local chats without a model call. Count each source once, require two distinct messages for repeated corrections across scans, and respect dismissal, edits, disabling and clearing. Keep approval local.
- [x] Include only selected entries and their learning strength in portable backups. The installed CLI exported the selected preference, omitted a second private one and restored it into Review on a clean profile.
- [x] Verify both directions of sync on two synthetic profiles with an offline GitHub CLI transport. Evidence increased from 1 to 3. Verified remote-only preservation, stale preview refusal and conflict resolution for deletions. No real GitHub writes were made.
- [x] Run the six focused core suites and profile suite. All 68 tests passed, including chat request scope, evidence ranking, redaction, rollback and restore.

### Tool discovery and short prompts

- [x] Recover a direct `search` call through Code Mode when the request offers `execute`. Preserve registered tools and permission filters. All 86 checks across the registry, catalog, instructions and tool input repair suites passed.
- [x] Add **Plan from prompt** to the composer menu and support `/outline` with a short goal. Verified in the installed Linux app that “Fix dropped Wi-Fi connections” selects Fix and one Undo restores the original request. The preview is local. Sending asks the selected model to write the plan.
- [x] Rebuild and install the Linux desktop, browser and CLI. Compare all three executables and the plugin directory. Confirm zero active sessions before restarting the background service and verify the new executable is running.
- [ ] Review plan quality on real model replies across the five planning modes and confirm discovery with a live provider. The local review did not send prompts to a provider.

### Local desktop follow-up

- [x] Remove direct Anthropic sign-in, the featured card and direct provider models. With synthetic keys, the Linux CLI returned zero direct Anthropic entries at startup and after plugin activation. Keep Claude Agent and other providers independent.
- [x] Installed the Linux browser with CEF 158.0.7 and engine revision 71. Opened a loopback page with Ctrl + Alt + B in the installed desktop's isolated sample workspace. The local server returned HTTP 200. Chromium rendered the page and ran its JavaScript with the Linux sandbox enabled. Verified software rendering and the default Vulkan path.
- [x] Separate the browser and companion shortcuts. Route Settings searches to the Companion page with visibility, previews, size, motion and idle controls. Display size as a percentage.
- [ ] Build the updated Windows installer on a Windows host. The new packaging path stages the sandboxed browser engine, stock CEF, locales and license. Check first launch from the installed shortcut and load a local page with Ctrl + Alt + B.
- [x] Fit the selected model and three alternatives at 1100 × 760. Compact exact multiples of 1,000 and 1,000,000. Skip Office registration on builds without that service.

- [x] Append Task guide and Hardware prompts after existing draft text. Separate unsent draft tabs in the same folder.
- [x] Preserve manual hardware targets across rescans and show detected project mismatches.
- [x] Page through model alternatives, combine search terms and show name-based suggestions for study, research and technical work.
- [x] Group backup previews with conflicts first and eight paths per page. Actions retain the full preview scope.
- [x] In the Linux sample workspace, append a Study prompt to selected Unicode text and switch between two unsent drafts in one folder. In isolated Settings, page through 12 conflicts, import two new files, replace the conflicts and restore the previous versions.
- [ ] Verify Hardware rescan with a connected board.

### Reliability follow-up

- [x] Stop Linux capture at its memory ceiling and transcribe the bounded audio into a draft. Treat an immediate stop before recording starts as no speech.
- [ ] Verify a long take at the ceiling and immediate stop on a live microphone.
- [x] Offer explicit updates for managed WSL launchers with confirmation before stopping the service. Keep custom launchers protected.
- [x] The [expanded Windows review](https://github.com/4mp0/cethiah/actions/runs/52520270439/job/162487656250) installed the WSL packages from `7a4c86ee66` and `ac5e09c4af` in sequence. Both executable comparisons, user profile retention, custom launcher protection and the Windows connection to Ubuntu passed.
- [x] Provide the WSL interruption warning in 64 catalogs including English. Verified the distribution placeholder in each catalog. Machine translations are in the fallback catalogs pending native review.
- [ ] Verify the managed update confirmation and cancellation in Windows Settings.

- [x] Verified the installed Linux desktop and service use the same release after an idle restart. Both active session and job counts were zero before restart. The endpoint stayed unchanged and its health response matched the new process ID.
- [x] Show older running binaries and total estimated usage in the Linux release preview. Verified a disposable directory with a double-dot hidden file was excluded. No installed release was deleted.

- [x] Preserve edits and selection changes made before dictation delivers its first words. Keep signs and language suffixes in duplicate comparisons.
- [x] Allow queued messages to interrupt celebrations, clear a failed tool pose on idle and stop terminal reaction timers while the companion is closed.
- [x] Include nested Markdown and singular agent, command and skill directories in portable settings. Verified merge, replacement, rollback, secret exclusion and rejection of duplicate paths using synthetic profiles.
- [x] Windows Rust compilation took [35m 15s on the first build](https://github.com/4mp0/cethiah/actions/runs/52472552623/job/162331544382) and [12m 27s after a cache hit](https://github.com/4mp0/cethiah/actions/runs/52473975849/job/162351872575). Cache restoration took another 76 seconds. These timings exclude packaging and queue time. Linux-only offline speech edits no longer trigger a Windows setup rebuild.

### Release evidence, December 29

- [x] [Latest Windows installer](https://github.com/4mp0/cethiah/actions/runs/52473975849/artifacts/18128542769) at `ac5e09c4af` passed the [upgrade and WSL review](https://github.com/4mp0/cethiah/actions/runs/52483107660/job/162362361441) from `7a4c86ee66`. The runner verified the installed archive, restored synthetic settings and matched the Ubuntu service process ID from Windows. Use the [executable checksum](CETHIAH.md#windows-x64-installation) to identify this build.

- [x] Rebuilt the Linux CLI and native app. Compared the installed binaries and plugins against the local build. The earlier live ThinkPad observation showed a pinned 132 × 142 companion on one 1366 × 768 display.
- [x] Verified local export, preview, merge, replace, stale preview refusal and rollback on synthetic Linux profiles. Rollback rejected subsequent edits. Export mode was 0600.
- [x] Verified exclusion of seeded provider keys, OAuth files, MCP environment and headers. Keep Markdown review in the workflow because ordinary prose can still contain private information.
- [x] Preserve GitHub CLI configuration when entering the isolated desktop profile. Correct Windows path traversal from drive roots.
- [x] Replace product references in 64 languages and remove the About page's automatic upstream contributors request. Preserve third-party credits and provider names.
- [x] Package a private Linux x64 CLI and wire explicit WSL setup to the same build's checksum. Verified extraction and local installation in an isolated Linux home.
- [x] [Windows Server 2025 installation review](https://github.com/4mp0/cethiah/actions/runs/52420928742/job/162156393653) verified both checksums, installed `d111878e23`, upgraded in place to `212c8cac2f`, launched both CLIs and removed the app. PATH was restored and a synthetic user agent survived upgrade and uninstall. Both packages use the same 2.6.6 version label.
- [x] [Installed Windows CLI](https://github.com/4mp0/cethiah/actions/runs/52421514177/job/162158406257) exported a profile to a path containing spaces, identified an agent conflict, preserved the local edit on merge, replaced it on request and restored it on rollback.
- [x] [Windows x64 setup](https://github.com/4mp0/cethiah/actions/runs/52420505515/artifacts/18105047268) built at `04e0c511cb`. The [Windows Server 2025 review](https://github.com/4mp0/cethiah/actions/runs/52426282437/job/162174490432) upgraded from `212c8cac2f`, compared the installed Linux archive and plugin checksum with the same run's Linux build, verified CLI backup and rollback, then uninstalled and checked PATH and profile preservation.
- [x] [WSL 2 provisioning](https://github.com/4mp0/cethiah/actions/runs/52426768589/job/162176118755) ran the installed plugin's actual install, discovery and version commands in a fresh Ubuntu 24.04 x64 distribution. The bundled archive passed checksum verification and `/root/.local/bin/cethiah` returned `cethiah v2.6.6`.
- [x] [Regular-user WSL 2 connection](https://github.com/4mp0/cethiah/actions/runs/52428787919/job/162182791612) installed and discovered the CLI under `/home/review`. Windows queried the registered Ubuntu service and matched the process ID returned by `/api/info`.
- [ ] Review interactive Windows desktop launch and use Settings to install the CLI and select the WSL server.
- [ ] Complete the private GitHub round trip with synthetic profiles. The current gh credential cannot create a private repository (HTTP 403).


### Companion and disk usage

- [x] Stop idle playback and blinking while resting. Hide streaming replies by turn ID even when the server clock is ahead. See the [native review steps](docs/companion/IMPLEMENTATION_PLAN.md#idle-and-dismissal-follow-up-december-29).

- [x] Add a local eight-second sample reply under Preview companion. Cache the displayed turn until timeline or session changes.
- [x] Inventory user-local releases and provide an opt-in cleanup command that keeps active, previous and running binaries.
- [x] On Hyprland, open the installed companion from Settings, show a local reply, wait for expiry and hide it with the switch. At 100% the window grew from 132 × 142 to 306 × 164 and returned to 132 × 142. The main window stayed at 671 × 716.
- [x] Dismiss a sample by clicking the character. With two pinned Cethiah instances on Hyprland, only the requesting companion expanded and shrank. Both kept the same bottom-right anchor.
- [ ] Dismiss and restore a streaming model reply and switch sessions before expiry.

### General assistance and dictation

- [x] Add Fast and Accurate final decoding to Linux Performance settings. Verified saved modes and custom-model precedence in an isolated profile. The [single-clip comparison](docs/stabilization/README.md#live-dictation-in-the-composer) records the speed and word errors separately.
- [x] Switch from Accurate to Fast and reopen the desktop in an isolated Linux profile. The saved Fast selection remained visible.
- [ ] Compare real microphone takes in both modes.

- [x] Keep the composer compact. Add a task guide for study, research, technical work and code, with editable drafts and optional agent selection.
- [x] Include Study and Technical Guide in Linux and Windows packaging. Preserve existing custom prompts.
- [x] Restore the selected agent's own model and effort from the Task guide. In the Linux sample workspace, switching back and forth restored Gemini 2.5 Pro for Study and GPT-5 Medium for Technical Guide.
- [x] Gate Linux previews and final audio on speech, batch short phrases and clear unedited previews on empty results.
- [x] Replay the same synthetic fan noise and spoken instructions through a private PipeWire server in the installed desktop. Fast mode now leaves an empty draft after fan noise. The two spoken sentences appeared once, with one word substitution.
- [x] Narrow offline transcript cleanup to known sound labels so paired punctuation in technical text is retained. Built and installed on Linux in a single-job build. Verified binary and plugin equality and passed all 14 desktop guardrails.
- [ ] Measure first-word latency, stop-to-draft time and accuracy with quiet speech, fan noise, keyboard clicks and background conversation on real devices.
- [x] Confirm server discovery on Linux with the installed CLI. Orchestrator, Study and Technical Guide are primary agents. Researcher is a subagent. The installed service exposed 15 skills in the default location, 24 in the checkout and six search providers. All ten user skills were present.
- [ ] Review agent switching on Windows and assess mixed technical vocabulary and source-backed research on both desktops.

### Performance and companion playback

- [x] Add Balanced and Saver modes with manual cache cleanup. On Linux, monitor available RAM only while the app runs.
- [x] Keep the Performance plugin running when Settings closes. In an isolated Linux launch, the companion reported Saver after the desktop had been idle. The plugin log showed no Performance dormancy or orphan shutdown.
- [x] Alternate five looping poses and finish blinks on the playback clock.
- [x] Keep Saver active during missed readings and show its recovery threshold. With the ThinkPad's memory total, simulated readings of 900 MiB, unavailable and 1300 MiB held Saver. A 1700 MiB reading restored Balanced.
- [x] In Linux Automatic mode, check both available RAM and kernel memory stalls every 10 seconds. The local Performance page showed Saver with 2,417 MiB available and 7.17% stalls. During a later low-priority native build the same decision function read live kernel metrics. It kept Saver at 1.50% and 1.20% stalls, then returned to Balanced at 1,966 MiB available and 0.44% stalls.
- [ ] Verify the installed desktop's automatic recovery in one continuous session, full app exit, and Windows manual controls.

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

### Desktop stabilization

- [x] Remove free roaming, the periodic position reset and the Notes page and command. Leave previously saved note data private and intact.
- [x] Resize the same Linux window and keep the companion anchored to one monitor on Hyprland. Clear old reply timers on session changes.
- [x] Suppress repeated recognition loops within previews and final results. Skip stalled preview regions while retaining the full audio for final decoding.
- [x] Split Backup & Sync into Local file, GitHub and Recovery. Group preview files by outcome, show counts and offer replacement only on conflicts.
- [x] Locate the manually installed Cethiah launcher and its local service inside WSL.
- [ ] User acceptance covers live placement, dictation accuracy, transfer behavior and recovery. No acceptance results are implied by implementation checkmarks.

## Assessment

Cethiah has a broad TypeScript, Rust, desktop, and TUI codebase. The current
branch already contains a companion state engine, sprite manifest, web search,
GitHub settings backup work, and CI automation. The recent user priorities are
to make the companion feel like a small interactive desktop character, keep
its animation transitions clean, make settings portable without leaking
secrets, eliminate confusing search billing failures, and keep all work in the
Cethiah repository.

### Repository separation

- The GitHub repository is public, reports `fork: false`, and has no mirror
  URL. `origin` points to `git@github.com:4mp0/cethiah.git`.
- The local `upstream` Git remote was removed. This stops routine fetches from
  the OpenCode repository. No upstream push URL was configured.
- Root package metadata, security reporting, README copy, and contributor
  guidance were updated to point at Cethiah.
- Cethiah is derived from MIT-licensed OpenCode v2.6.6. Preserve `LICENSE` and
  source copyright notices. Runtime compatibility identifiers such as
  `opencode` package names, config paths, APIs, and Rust crate names are not Git
  remotes; replacing them requires a planned compatibility migration.
- Do not add an upstream remote, upstream publishing workflow, or upstream
  webhook. Audit any future workflow changes for outbound repository writes.

### Current feature state

- **Web search:** automatic searches now move to another provider after quota
  and temporary errors, including HTTP 402; explicit provider queries and auth
  errors remain pinned. Focused tests and core TypeScript checks passed. PR
  [#21](https://github.com/4mp0/cethiah/pull/21) is merged into `dev`.
- **Settings backup:** local import/export and private GitHub sync have a
  preview, conservative merge, rollback record, safe-field allowlist, redacted
  MCP values, and disabled imported MCP servers. The Linux CLI/TUI was built
  and installed; Settings → Backup & sync is available. Six focused profile
  tests passed in CI. A missing `jsonc-parser` TUI dependency was fixed in
  `5137192`.
- **Companion** uses 20 sequences of 60 frames derived from the blonde portrait and expression sheets. The installed local preview expanded and collapsed while pinned on Hyprland. Live streaming and multi-monitor review remain open.
- **Skills and agents:** the integrated branch includes the Cethiah specialist
  agent definitions. The active profile has the orchestrator and researcher,
  user skills and plugins, and disabled MCP definitions. Verify discovery in
  the installed app after profile changes.
- **Web search** returned ten results via TinyFish for the public query `ice cream history Smithsonian` on the installed Cethiah server. This confirms an end-to-end default search. It does not establish that a particular billing failure occurred during that request.
- **WSL** installation is opt-in. The Windows workflow packages a same-run Linux x64 CLI and verifies its digest before staging. See [WSL setup](CETHIAH.md#linux-x64-cli-and-wsl). The hosted run covered CLI provisioning inside WSL 2. Interactive server connection remains open.

## What you are trying to implement

1. Keep Cethiah as the app the user launches, with the companion as a real
   desktop feature rather than opening an unrelated upstream or coding-agent
   build.
2. Let the character express clear states and emotions while preserving the
   original design. Keep transitions stable when session state changes.
3. Keep the idle companion compact and transparent; expand only to fit a reply,
   then shrink after it expires. Keep the character on one display and
   respond to clicks.
4. Make settings portable across devices with local backups and private GitHub
   sync. Exclude API keys, OAuth credentials, and MCP environment values by
   default.
5. Make web search recover from provider billing/quota failures without
   displaying confusing raw HTTP 402 errors when an alternate provider works.
6. Keep the repository, branches, PRs, build instructions, and security
   reporting under Cethiah's GitHub repo. Manage PRs through review,
   checks, and merge so the user does not have to manually integrate them.
7. Keep desktop rebuilds within the ThinkPad's memory budget.

## Recommended order

### P0 — finish the current integration

- [x] Build the exact pushed desktop revision with `CARGO_BUILD_JOBS=2`, shared
  `CARGO_TARGET_DIR`, `--profile dev-fast`, `--no-default-features --features
  knobs`, and `rune-runtime.opt-level=0`. Linux build succeeded in 28m 32s.
- [x] Desktop architecture guardrails and Rust build checks passed on GitHub
  run #51683217928; the native binary was installed and launched.
- [ ] Finish Linux acceptance for live session transitions,
  streamed text, animation quality and multi-monitor placement. The local
  preview and cross-workspace pinning have been checked separately.
- [x] PR #24 and the other standalone feature PRs were closed at the user's
  request; their code is integrated on `dev`.
- [x] Install workspace dependencies, build the Linux CLI/TUI, and verify the
  profile feature with six passing CI tests. Add `jsonc-parser` to TUI runtime
  dependencies so the CLI bundle includes the imported parser.
- [x] Close the standalone feature PRs at the user's request and collect their
  commits on one branch based on the latest `origin/dev`.
- [x] Push the integrated branch directly to `origin/dev`; desktop guardrails,
  desktop build, and TUI companion regression passed. Core preflight exposed
  an incorrect relative `cd` in the preflight script; that fix is included in
  the current follow-up.
- [x] Confirm the consolidated local `dev` revision is present on GitHub.
  The direct push of `30d3f3e002` succeeded. CI and live acceptance remain
  separate checks.

### P1 — finish companion artwork and interaction

- [x] Generate 15 primary sequences and five alternate takes from the blonde character sheet.
- [x] Review the companion expression sheet against the blonde, ribboned portrait and compare rendered eye and speech shapes at 124 × 140.
- [x] Add a local activity preview for listening, thinking, tool use and reply visibility with interruption and reduced-motion support.
- [ ] Verify [native playback](docs/companion/IMPLEMENTATION_PLAN.md#local-playback-review) under rapid cancellation and reduced motion, including whether older poses can replace a newer state.
- [x] Remove random destinations. Account for display work areas and use Hyprland monitor scale, rotation and reserved edges for placement.
- [ ] User review on multiple displays, including unplugging the selected display.
- [x] Build and install the Linux desktop with updated plugins, Whisper models and the existing local CLI.
- [ ] User launch and visual acceptance of the installed build.

### P1 — verify settings backup and sync

- [x] Preserve numeric agent temperatures and summarize skipped files by reason. The installed Linux preview included 20 of 25 agents and 8 of 10 skills. Five agents had unsupported metadata and two skills triggered privacy filters. Disposable profiles verified round trips and rollback without exporting the live profile.

- [x] Implement local import/export and GitHub profile transfer with preview
  and rollback. Focused profile tests passed in CI.
- [x] Review installed GUI preview and conflict messaging with disposable profiles. The local import and rollback results are recorded above.
- [ ] Verify a private GitHub round trip using a disposable profile.
- [x] Use the installed Linux CLI with disposable source and destination profiles. Verified export and import previews, refusal to overwrite, merge and replacement behavior, stale preview refusal, rollback conflict refusal and restoration of prior files.
- [ ] Verify GitHub optimistic concurrency using a disposable private repository.
- [x] Inspect the installed CLI’s synthetic export for provider auth, OAuth files, MCP environment values, headers, plugin options and absolute paths. All seeded private values were absent. Relative paths remained. This covers the exercised fields, not arbitrary free-form Markdown.
- [x] Review plugin references and custom Markdown. Transfer package references only. Flag Markdown for local review in the preview.

### P2 — separate product identity from compatibility names

- [x] Inventory compatibility identifiers in [CETHIAH.md](CETHIAH.md).
- [x] Keep compatible data and protocol identifiers until replacement paths
  and migrations are implemented and tested.
- [x] Route desktop help, bug reports and feedback to Cethiah. Bundle offline release notes and link the local installation guide in Settings.
- [x] Filter absolute skill and instruction paths and common filesystem references in profile text.
- [x] Update Cethiah desktop release wording and publish Cethiah-specific private build artifacts.
- [ ] Review translated copy with native speakers. Windows installer verification and live WSL provisioning are tracked separately under release evidence.
- [x] Retire the stale translated upstream README files; the new Cethiah root
  README no longer links to them.
- [x] Audit the five workflows. PR comments and labels use the current repository context. Release notes use `GITHUB_REPOSITORY`. Health and checks have no upstream write step.
- [x] Publish the [private Linux x64 CLI](https://github.com/4mp0/cethiah/actions/runs/52419730844/artifacts/18102221613) and wire opt-in WSL installation to the verified same-run archive.

### P2 — sustainable desktop builds

- [x] Build at nice level 12 with one Cargo job. The desktop build took 232 seconds. Peak child RSS was 2,935,988 KiB (2.80 GiB), which measures the largest child process, not total system memory.
- [x] Reuse the desktop target and cached dependencies. Keep one Cargo job and disable incremental compilation to limit memory.
- [x] Use `script/build-cethiah.sh` for stage timing, failure reporting and single-job desktop compilation.

- [x] Stage plugin changes with `./script/install-cethiah-plugins.sh` when the native app and CLI are unchanged. An isolated same-disk run with the installed binaries took 0.25 seconds and added 21 MiB. Verified the previous release pointer, unchanged CLI, speech runtime version, duplicate install skip and exclusive storage estimate.

## Rebuild guidance

From the repository root, with the matching CLI already built, run one desktop build at a time. The Linux script automatically lowers build priority on machines reporting up to 8 GiB of physical RAM.

```sh
./script/build-cethiah.sh --desktop-only
./install.sh
```

The script enters the desktop workspace and reuses its target directory. The installer stages the binary, plugins, local speech models and matching CLI together. Restart Cethiah to load the staged release.

## Direct push tracking

- [x] PR #21 merged into `dev` for web search fallback.
- [x] PRs #22, #23, #24, and #25 closed at the user's request.
- [x] Their commits are collected on the integrated `direct-dev` branch.
- [x] Push consolidated `dev` to `origin/dev` and verify the GitHub revision
  `30d3f3e002`.
  The local consolidation includes the repair branch specialist definitions.
- [x] [Linux packaging succeeded](https://github.com/4mp0/cethiah/actions/runs/52419730844/job/162152316664) for `9bba8b997e`. Later WSL 2 provisioning is recorded above. Installation remains opt-in.
- [ ] Do not force-push `dev`, merge a failed build, or claim a live Linux
  acceptance test that was not run.

## Next implementation checkpoints

The companion detail is tracked in [its implementation plan](docs/companion/IMPLEMENTATION_PLAN.md).
Settings behavior is described in [the backup guide](docs/settings-backup-sync.md).

1. **Companion placement and motion** — Implement display-aware placement and
   state feedback, then check a real reply at each screen edge, rapid session
   changes, click reactions, reduced motion, and workspace switching. Keep the
   idle window compact and the reply readable. Record compositor and results.
   The Roaming setting now lets users stop automatic movement while retaining
   reply resizing. Verify the switch in the installed desktop app.
2. **Settings usability** — Improve the settings screen's transfer feedback
   and recovery guidance. Verify export/import and GitHub push/pull with a
   disposable profile, including a conflicting update and local rollback.
   The restore dialog now offers merge or replace behavior before preview.
3. **Character animation** — Review the packaged motion in long sessions, including repeated replies and interruptions.
4. **Release readiness** — Run the focused package checks and the repository
   check when preparing the integrated release. Build one desktop target at a
   time with the memory-limited command above. Record the exact revision,
   platform, build result, and live acceptance gaps before distribution.

### Progress rules

- Mark work complete only after the implementation and its stated verification
  are available. Distinguish source checks from installed-app acceptance.
- Keep local changes intact during branch integration. Use ordinary pushes to
  `dev` and record any remote rejection or pending CI result.
- Track remaining work here and in the focused companion plan as appropriate.
