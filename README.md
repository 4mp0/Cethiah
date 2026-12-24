# Cethiah

Private derivative of [OpenCode v2.6.6](https://github.com/anomalyco/opencode/releases/tag/v2.6.6).
Read [the downstream guide](CETHIAH.md) before developing or syncing upstream.

## GitHub development automation

The repository's [GitHub automation guide](docs/development/GITHUB_AUTOMATION.md)
documents the development workflows:

- CI runs on pushes and pull requests targeting `dev`, with a weekly scheduled
  verification run and manual dispatch.
- Pull requests receive existing `bug`, `enhancement`, or `documentation`
  labels based on their title and changed paths.
- Dependabot checks JavaScript, Rust, and GitHub Actions dependencies weekly.
- Dependency updates are grouped where safe; all PRs still require CI and review.

All active development automation targets `dev`. The `main` branch remains
untouched.

- Weekly health reports summarize recent CI outcomes, open/stale PRs, and issues.
- PR review guidance refreshes a path-aware checklist for tests, STT, companion,
  workflow security, lockfiles, and documentation; it does not approve or merge.
- SemVer-style version tags trigger GitHub-generated release notes. Publishing
  a tag creates a GitHub Release; it does not build or publish binaries.

## Cethiah stabilization

**Current milestone:** Phase 3 active — transcript quality and safe delivery.
Phase 1 verification is complete. The STT watchdog merge-conflict repair is in
[PR #15](https://github.com/4mp0/cethiah/pull/15); the latest clean-source CI run
#51530025224 has passed Core preflight, TUI regression, and desktop guardrails.
Its native Rust dictation build is still running. Live microphone acceptance
remains pending.
See the documented memory ceiling and configurable watchdog.

The active stabilization plan, phase exit criteria, and validation evidence are
tracked in [the stabilization README](docs/stabilization/README.md) and
[progress.md](progress.md). Development targets `dev`; `main` remains
untouched. Native Linux Whisper dictation and browser Web Speech recognition
are separate systems and are validated independently.

## Cethiah Companion v2

**Current milestone:** Phase 3 settings refinement — manifest-driven sprite runtime, lifecycle hardening, reduced motion, persistent character scale (0.75×–1.25×), and animation-intensity control (0.5×–1.5×) are implemented on PR #16. The existing single-frame blink expression is used as a timed closed-eye pose; this is not a multi-frame blink animation. Latest CI run [#51530165471](https://github.com/4mp0/cethiah/actions/runs/51530165471) passed all four jobs, including the native Rust feature check. Reviewed multi-frame artwork, packaged native rendering, and live event acceptance remain outstanding. The canonical character brief, architecture, phase gates, and acceptance criteria are in [docs/companion/IMPLEMENTATION_PLAN.md](docs/companion/IMPLEMENTATION_PLAN.md). Cethiah must remain an original character visually referenced to Kaguya Shinomiya from *Kaguya-sama: Love Is War*, with a morena/tan Filipina complexion and predominantly black hair with restrained, visible blonde highlights. The character identity is a non-negotiable requirement for every asset and animation. See the [asset pipeline rules](packages/desktop/plugins/cethiah-companion/character/README.md) and [machine-readable manifest](packages/desktop/plugins/cethiah-companion/character/manifest.json). Run `node script/validate-companion-assets.mjs` to validate the manifest identity lock and every referenced asset; the committed idle frame is present; a successful run verifies the current manifest and all referenced files.

The installation links and release badges below refer to **upstream OpenCode**, not this build.

<p align="center">
  <a href="https://opencode.ai">
    <picture>
      <source srcset=".github/assets/logo-ornate-dark.svg" media="(prefers-color-scheme: dark)">
      <source srcset=".github/assets/logo-ornate-light.svg" media="(prefers-color-scheme: light)">
      <img src=".github/assets/logo-ornate-light.svg" alt="OpenCode logo">
    </picture>
  </a>
</p>
<p align="center">The open source AI coding agent.</p>
<p align="center">
  <a href="https://opencode.ai/discord"><img alt="Discord" src="https://img.shields.io/discord/1391832426048651334?style=flat-square&label=discord" /></a>
  <a href="https://www.npmjs.com/package/@opencode/cli"><img alt="npm" src="https://img.shields.io/npm/v/@opencode/cli?style=flat-square" /></a>
  <a href="https://github.com/anomalyco/opencode/actions/workflows/release.yml"><img alt="Build status" src="https://img.shields.io/github/actions/workflow/status/anomalyco/opencode/release.yml?style=flat-square&branch=dev" /></a>
</p>

<p align="center">
  <a href="README.md">English</a> |
  <a href="README.zh.md">简体中文</a> |
  <a href="README.zht.md">繁體中文</a> |
  <a href="README.ko.md">한국어</a> |
  <a href="README.de.md">Deutsch</a> |
  <a href="README.es.md">Español</a> |
  <a href="README.fr.md">Français</a> |
  <a href="README.it.md">Italiano</a> |
  <a href="README.da.md">Dansk</a> |
  <a href="README.ja.md">日本語</a> |
  <a href="README.pl.md">Polski</a> |
  <a href="README.ru.md">Русский</a> |
  <a href="README.bs.md">Bosanski</a> |
  <a href="README.ar.md">العربية</a> |
  <a href="README.no.md">Norsk</a> |
  <a href="README.br.md">Português (Brasil)</a> |
  <a href="README.th.md">ไทย</a> |
  <a href="README.tr.md">Türkçe</a> |
  <a href="README.uk.md">Українська</a> |
  <a href="README.bn.md">বাংলা</a> |
  <a href="README.gr.md">Ελληνικά</a> |
  <a href="README.vi.md">Tiếng Việt</a>
</p>

[![OpenCode Terminal UI](services/site/public/v1/docs/assets/lander/screenshot.png)](https://opencode.ai)

---

### Installation

```bash
# YOLO
curl -fsSL https://opencode.ai/v2/install | bash

# Package managers
npm i -g @opencode/cli@latest      # or bun/pnpm/yarn
brew install anomalyco/tap/opencode-v2 # macOS and Linux (recommended, always up to date)
brew install opencode              # macOS and Linux (official brew formula, updated less)
sudo pacman -S opencode            # Arch Linux (Stable)
paru -S opencode-beta              # Arch Linux (Latest from AUR)
mise use -g opencode               # Any OS
nix run github:anomalyco/opencode  # Nix
```

> [!TIP]
> Remove versions older than 0.1.x before installing.

### Desktop App (BETA)

OpenCode is also available as a desktop application. Download it from [opencode.ai/download](https://opencode.ai/download).

| Platform              | Download                           |
| --------------------- | ---------------------------------- |
| macOS (Apple Silicon) | `opencode-desktop-mac-arm64.dmg`   |
| macOS (Intel)         | `opencode-desktop-mac-x64.dmg`     |
| Windows               | `opencode-desktop-win-x64.exe`    |
| Linux                 | `.deb`, `.rpm`, or `.AppImage`   |

```bash
# macOS (Homebrew)
brew install --cask opencode-desktop
```

To build OpenCode (Rune) from source or try `dev` desktop builds, see [`packages/desktop`](./packages/desktop).

#### Installation Directory

The install script installs OpenCode to `$HOME/.opencode/bin`.

### Agents

OpenCode includes two built-in agents you can switch between with the `Tab` key.

- **build** - Default, full-access agent for development work
- **plan** - Read-only agent for analysis and code exploration
  - Denies file edits by default
  - Asks permission before running bash commands
  - Ideal for exploring unfamiliar codebases or planning changes

Also included is a **general** subagent for complex searches and multistep tasks.
This is used internally and can be invoked using `@general` in messages.

Learn more about [agents](https://opencode.ai/docs/agents).

### Documentation

For more info on how to configure OpenCode, [**head over to our docs**](https://opencode.ai/docs).

### Contributing

If you're interested in contributing to OpenCode, please read our [contributing docs](./CONTRIBUTING.md) before submitting a pull request.

### Building on OpenCode

If you are working on a project that's related to OpenCode and is using "opencode" as part of its name, for example "opencode-dashboard" or "opencode-mobile", please add a note to your README to clarify that it is not built by the OpenCode team and is not affiliated with us in any way.

---

**Join our community** [Discord](https://discord.gg/opencode) | [X.com](https://x.com/opencode)


The deterministic mood/activity controller is covered by `node script/test-companion-controller.mjs`. It keeps mood independent from activity and maps verified session execution/tool events without treating an individual tool completion as the end of a turn. The plugin exposes persistent caption and autonomous-idle switches in Settings › Plugins. The sprite player supports manifest-timed frame sequences, looping, interruption, and hidden-window pause/resume. The currently committed poses remain still images; reviewed multi-frame artwork and live native rendering acceptance remain in progress. The native plugin settings include a reduced-motion switch that disables frame loops, blinking, and autonomous idle reactions. Timer callbacks also re-check the current preference and window/settings state when they execute, preventing already-queued callbacks from reactivating motion after the preference changes. The callback-level race fix and asset metadata validator passed CI run [#51516841125](https://github.com/4mp0/cethiah/actions/runs/51516841125), including all four jobs. Native rendering and multi-frame artwork remain outstanding.


## Latest acceptance update — 2026-12-24

- Historical STT run #51526212943 passed all four jobs on an earlier revision. The current clean PR #15 head is being checked in run #51530025224; its native Rust job has not yet completed. Live microphone/Whisper and editor-delivery acceptance remain open.
- Companion PR #16 initially failed CI run #51527004976: its branch inherited the STT conflict markers from the base and the blink frames failed the same-canvas validator (93×102 versus 124×136). Both source issues have been corrected on the PR branch; the corrected revision still needs a fresh CI run.
- The existing blink expression is a single 93×102 image. The manifest now treats it as a one-frame closed-eye pose; the plugin returns to the idle image using its timed pose transition. This is not a multi-frame sprite sequence and does not provide idle breathing. No artwork was fabricated or duplicated.


## STT test coverage follow-up — 2026-12-24

An attempted inline Rust test module was removed because the desktop architecture explicitly prohibits automated tests in this workspace. The existing native build and live microphone/editor acceptance remain the verification gates.


## Latest source correction — 2026-12-24

The attempted inline Rust test module was removed to comply with the desktop workspace's explicit no-automated-tests rule. The companion source revision passed all four jobs in CI run #51530165471. The latest clean STT source revision passed Core preflight, TUI regression, and desktop architecture guardrails in #51530025224; its native Rust check remains in progress. The companion blink timer reschedules when intensity changes mid-blink. Native runtime acceptance remains outstanding.
