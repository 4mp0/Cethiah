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
