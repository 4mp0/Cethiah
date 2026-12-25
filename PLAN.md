# Cethiah assessment and implementation plan

**Updated:** 2026-12-25
**Integration branch:** `dev`
**Repository:** private `4mp0/cethiah`

This file is the working roadmap for Cethiah. Keep it current as work lands;
check off an item only after the change and its verification are complete.

## Assessment

Cethiah has a broad TypeScript, Rust, desktop, and TUI codebase. The current
branch already contains a companion state engine, sprite manifest, web search,
GitHub settings backup work, and CI automation. The recent user priorities are
to make the companion feel like a small interactive desktop character, keep
its animation transitions clean, make settings portable without leaking
secrets, eliminate confusing search billing failures, and keep all work in the
Cethiah repository.

### Repository separation

- The GitHub repository is private, reports `fork: false`, and has no mirror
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
- **Companion:** the direct integration branch adds compact and reply-sized windows,
  display-aware roaming, a window bounds API, and a six-cell atlas. The latest
  native Linux build is installed. The idle window is 132×142 with no activity
  text; a live Hyprland capture confirms the original black hair with blonde
  highlights is visible.
  The 300×164 reply state still needs a live reply acceptance run; the window
  is confirmed pinned across Hyprland workspaces. Atlas cells remain static
  poses, while the renderer now accepts up to 60 frames at 60 fps.
- **Skills and web search:** the native browser tool issue was addressed in
  earlier pushed work; confirm its PR/CI status during integration.
- **WSL:** the direct integration branch removes the helper's fetch of
  OpenCode's installer. Automatic WSL CLI installation is disabled
  until Cethiah has a distributable CLI artifact; manual setup is explained in
  the English WSL UI.

## What you are trying to implement

1. Keep Cethiah as the app the user launches, with the companion as a real
   desktop feature rather than opening an unrelated upstream or coding-agent
   build.
2. Let the character express clear states and emotions while preserving the
   original design. Keep transitions stable when session state changes.
3. Keep the idle companion compact and transparent; expand only to fit a reply,
   then shrink after it expires. Let it roam within display work areas and
   respond to clicks.
4. Make settings portable across devices with local backups and private GitHub
   sync. Exclude API keys, OAuth credentials, and MCP environment values by
   default.
5. Make web search recover from provider billing/quota failures without
   displaying confusing raw HTTP 402 errors when an alternate provider works.
6. Keep the repository, branches, PRs, build instructions, and security
   reporting under Cethiah's private GitHub repo. Manage PRs through review,
   checks, and merge so the user does not have to manually integrate them.
7. Keep desktop rebuilds within the ThinkPad's memory budget.

## Recommended order

### P0 — finish the current integration

- [x] Build the exact pushed desktop revision with `CARGO_BUILD_JOBS=2`, shared
  `CARGO_TARGET_DIR`, `--profile dev-fast`, `--no-default-features --features
  knobs`, and `rune-runtime.opt-level=0`. Linux build succeeded in 28m 32s.
- [x] Desktop architecture guardrails and Rust build checks passed on GitHub
  run #51683217928; the native binary was installed and launched.
- [ ] Finish Linux acceptance for reply expansion/shrink, click interaction,
  state changes, roaming/display bounds, and session transitions. The compact
  132×142 idle window, original black hair with blonde highlights, and
  cross-workspace pinning were verified live; a visible reply is still needed
  to verify expansion/shrink.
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
- [x] Confirm integrated feature commits are present on `origin/dev` at
  `51371928664004a8c8721a9bb30446b873a0a3f8`.

### P1 — finish companion artwork and interaction

- [ ] Generate new multi-frame idle, listening, thinking/working, success,
  resting, and emotional sequences after image-generation access is available.
- [ ] Keep the existing character identity locked in the asset pipeline; review
  each new sheet against the original face, hair, complexion, and proportions.
- [ ] Add playback coverage for state transitions, cancellation, reduced motion,
  and reply visibility. Ensure a stale animation cannot overwrite a newer
  state.
- [ ] Review roaming with multiple displays, work-area insets, very small
  screens, and reduced-motion settings.
- [ ] Rebuild and launch the packaged Cethiah app with its bundled CLI and
  companion assets once the verified desktop PR lands.

### P1 — verify settings backup and sync

- [ ] Run CLI profile tests and package type checks from the correct package
  directories after dependencies are installed.
- [ ] Exercise export, preview, import, conflict handling, rollback, and
  GitHub optimistic concurrency with a disposable private repo.
- [ ] Confirm profile payloads contain no provider auth, OAuth files, MCP env
  values, or local absolute paths.
- [ ] Review what plugin references and custom Markdown should sync; keep the
  preview explicit when content could contain prose secrets.

### P2 — separate product identity from compatibility names

- [ ] Inventory `opencode` identifiers by category: executable/service names,
  config paths, package and crate names, API wire contracts, docs, and product
  branding.
- [ ] Keep compatible data and protocol identifiers until replacement paths
  and migrations are implemented and tested.
- [ ] Move release, installation, and help copy to Cethiah-owned docs and
  artifacts.
- [x] Retire the stale translated upstream README files; the new Cethiah root
  README no longer links to them.
- [ ] Audit workflows for actions that publish, deploy, or write to a repo
  other than `4mp0/cethiah`.
- [ ] Publish a Cethiah-owned CLI artifact and wire WSL setup to that artifact
  before re-enabling automatic installation.

### P2 — sustainable desktop builds

- [ ] Keep a documented low-memory command with one Cargo job and low process
  priority. Measure peak resident memory and elapsed time on the ThinkPad.
- [ ] Reuse the desktop target directory for incremental builds; avoid parallel
  desktop builds and clear target data only when disk pressure requires it.
- [ ] Decide whether the project needs a dedicated local build script that
  constrains jobs and reports which stage failed.

## Rebuild guidance

For a memory-limited machine, run one low-priority build from `packages/desktop`
and reuse the same `CARGO_TARGET_DIR` across worktrees when safe. The current
verified build attempt uses:

```sh
CARGO_BUILD_JOBS=1 CARGO_TARGET_DIR=/path/to/shared/desktop-target \
  cargo build --profile dev-fast -p opencode-desktop \
  --no-default-features --features knobs \
  --config 'profile.dev-fast.package.rune-runtime.opt-level=0'
```

Do not run another Cargo build while this attempt is active.

## Direct push tracking

- [x] PR #21 merged into `dev` for web search fallback.
- [x] PRs #22, #23, #24, and #25 closed at the user's request.
- [x] Their commits are collected on the integrated `direct-dev` branch.
- [ ] Push `direct-dev` to `origin/dev`; verify the commit on GitHub.
- [ ] Cethiah's own WSL CLI artifact remains a tracked dependency before
  automatic install can return.
- [ ] Do not force-push `dev`, merge a failed build, or claim a live Linux
  acceptance test that was not run.
