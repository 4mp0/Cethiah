# Contributing to Cethiah

Work from the public [Cethiah repository](https://github.com/4mp0/Cethiah).
Use a fork if you do not have write access. Create a short branch from the latest
`dev` and target `4mp0/Cethiah:dev` when opening a pull request. Keep account
details, conversations, backups and credentials out of commits and public reports.

The changes most likely to be accepted are:

- Bug fixes
- Additional LSPs and formatters
- LLM performance improvements
- Environment-specific fixes
- Missing standard behavior
- Documentation improvements

For design changes, describe the problem in a [Cethiah feature request](https://github.com/4mp0/Cethiah/issues/new?template=feature-request.yml)
before implementation. Check [open issues](https://github.com/4mp0/Cethiah/issues) for existing work.

## Development

Use the exact Bun version in the `packageManager` field of [`package.json`](./package.json). From the repository root run

```bash
bun install --frozen-lockfile
bun dev [directory]
```

`bun dev` runs the V2 CLI and TUI. Pass a directory to open another project, or `.` to open this repository.

For an existing compatible service, review the [live TUI guidance](AGENTS.md#live-tui-testing) before running

```bash
bun run dev:live [directory]
```

Other interfaces have root scripts (run the backend alongside the client in separate terminals when developing against a local server):

```bash
bun dev serve --port 4096
bun run dev:desktop
bun run dev:site
```

For the **Cethiah desktop** in `packages/desktop`, always run Cargo and `scripts/*` commands with `packages/desktop` as the working directory — never pass `--manifest-path packages/desktop/Cargo.toml` from the monorepo root:

```bash
# Fast native desktop iteration (macOS / Linux)
cd packages/desktop && scripts/dev-fast.sh
# Fast native desktop iteration (Windows PowerShell)
cd packages/desktop && pwsh scripts/dev-fast.ps1
# WebGPU browser app (wasm32)
cd packages/desktop && pwsh scripts/web.ps1
```

When compiling `packages/cli` (`cd packages/cli && bun run build` or `bun run build:node`), the build embeds the Rune Web bundle from `packages/desktop/target/web` (`index.html`, `boot.js`, `app.js`, `app_bg.wasm`). Build it first with `cd packages/desktop && pwsh scripts/web.ps1 -NoServe` (or point `OPENCODE_WEB_DIR` at a prebuilt bundle), or pass `--skip-web-ui` (`bun run script/build.ts --single --skip-web-ui`) for a headless CLI binary without embedded web UI assets.

### Packages

- `packages/schema`: shared wire and storage contracts
- `packages/core`: domain behavior and persistence
- `packages/protocol`: public API definitions
- `packages/server`: HTTP server and runtime composition
- `packages/client`: generated TypeScript clients
- `packages/cli`: command-line entrypoint and service lifecycle
- `packages/tui`: terminal interface
- `packages/desktop`: Rune native desktop and WebGPU browser workspace (Rust)
- `packages/plugin`: plugin API

### Verification

Run typechecks, and tests where defined, from the affected package rather than the repository root:

```bash
cd packages/core
bun run test
bun typecheck
```

Follow package-specific instructions in nearby `AGENTS.md` files. Note that `packages/desktop` has no automated tests by policy; verify changes there by running the app and `cd packages/desktop && scripts/guardrails.sh` (or `pwsh scripts/guardrails.ps1` on Windows) — see [`packages/desktop/AGENTS.md`](./packages/desktop/AGENTS.md). After changing the public Protocol or Server `HttpApi`, run `bun run generate` from `packages/client`; never edit generated client files directly.

Follow the repository [style guide](./AGENTS.md).

## Pull Requests

### Link Issues When Required

Bug fixes, chores, and tests must reference an existing issue. Documentation, refactor, and feature PRs do not require a linked issue. When required, use `Fixes #123` or `Closes #123` in the PR description.

Base branches on `dev` and complete the provided pull request template.

The triage and review workflows inspect the title and changed paths. For
forks and Dependabot, look in the Actions run summaries for suggested labels
and the review checklist. For branches in this repository, the workflows
apply labels and update a single checklist comment on the pull request.

### Keep It Focused

- Keep PRs small and focused.
- Explain the problem and why the change fixes it.
- Check whether the functionality already exists.
- For UI changes, include before-and-after screenshots or video.
- For logic changes, explain what you tested and how a reviewer can verify it.

### Keep It Brief

Long, AI-generated PR descriptions and issues may be ignored. Write a short explanation in your own words. If the change cannot be explained briefly, the PR may be too large.

### Use Conventional Titles

Use `type(scope): summary`. Supported types are `feat`, `fix`, `docs`, `chore`, `refactor`, and `test`. The scope is optional.

Examples:

- `docs: update contributing guide`
- `fix(tui): restore scroll position`
- `feat(desktop): add workspace search`

## Issues

Use the [Cethiah issue forms](https://github.com/4mp0/Cethiah/issues/new/choose).
Include the platform, build or commit, and the smallest steps that reproduce the
problem. Follow the [security policy](SECURITY.md) for confidential reports.

Maintainers can preview stale issues and pull requests using
`bun script/github/close-issues.ts --dry-run` and `bun script/github/close-prs.ts --dry-run`.
Both commands default to Cethiah and require an explicit `--execute` to close anything.
