# Cethiah development

This is a private Cethiah repository. `origin` points to `4mp0/cethiah`; `dev`
is the integration branch. Do not configure an OpenCode upstream remote or push
Cethiah branches, tags, or logs to another repository.

Cethiah began from the MIT-licensed OpenCode v2.6.6 source. Keep the original
license and applicable copyright notices. Some `opencode` package, crate,
configuration, and protocol identifiers remain for runtime compatibility; they
do not configure a Git remote or publish this repository to OpenCode.

## Local development

Use Bun 1.4.4 and Rust stable. Install the JavaScript workspace with
`bun install --frozen-lockfile`. Run tests from their package directories, not
the repository root. Use isolated test fixtures rather than a live account or
personal service. Never commit keys, local settings containing secrets, or
session logs.

Read [PLAN.md](PLAN.md) for the current assessment, feature gaps, and tracked
work. Use focused branches based on `origin/dev`, target pull requests at
`dev`, and keep each pull request to one logical change.

## Compatibility inventory

| Area | Cethiah behavior |
| --- | --- |
| Launchers and service | Linux exposes `cethiah` and `cethiah-desktop`. The staged CLI uses `opencode-cli` internally and runs on the local service channel. |
| Profile files | The launcher isolates configuration, data, state and cache under the Cethiah data directory. Keep the inner `opencode` directory, `opencode.json`, `cli.json` and existing database names for compatibility. |
| Packages and builds | Retain `@opencode/*` workspace imports, `opencode-*` crates and the native build target. Public installers and desktop entries use Cethiah. |
| Wire and plugin APIs | Retain existing routes, event names, environment keys and plugin service contracts until versioned migrations are available. |
| Publishing | Use the Cethiah repository for issues and releases. The checked-in PR workflows use the current repository context. |

## WSL

Inside the Linux distribution, build the CLI from this repository and run
`./install.sh --cli-only`. The Windows plugin looks for
`~/.local/bin/cethiah` and reads the isolated Cethiah service registration.
Automatic download remains disabled pending a Cethiah release artifact.
