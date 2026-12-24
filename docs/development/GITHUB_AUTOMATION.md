# GitHub development automation

All automation changes target `dev`. The private repository's default branch is
`dev`; `main` remains outside this workflow.

## Active automation

### Continuous integration

`.github/workflows/cethiah-checks.yml` runs the existing Core preflight, focused
TUI companion regression, native desktop Rust build checks, and desktop
architecture guardrails on pushes and pull requests targeting `dev`. A weekly
scheduled run is also enabled to detect regressions when development is quiet.
Use the workflow's manual dispatch for an immediate verification run.

### Pull-request triage

`.github/workflows/pr-triage.yml` applies existing repository labels from PR
metadata:

- `fix:`, `bugfix:`, or `hotfix:` titles receive `bug`.
- `feat:` or `feature:` titles receive `enhancement`.
- Documentation-only changes or `docs:` titles receive `documentation`.

The workflow uses `pull_request_target` only to read PR metadata and apply labels.
It does not check out, build, or execute contributor code. Its permissions are
limited to repository contents read and pull-request write.

### Dependency updates

`.github/dependabot.yml` checks the root Bun workspace (including its text
`bun.lock`), the Rust workspace under `packages/desktop`, and GitHub Actions
every Monday (Manila time). Minor and patch updates are grouped to reduce PR
noise; major updates remain separate for deliberate review. Dependabot PRs
still have to pass the normal CI workflow and human review.

## Operating rules

- Keep automation changes on `dev`.
- Never grant write permissions to build/test workflows unless a specific
  automation requires them.
- Pin third-party Actions to full commit SHAs and retain readable version
  comments.
- Do not auto-merge dependency updates or auto-close issues/PRs.
- A green CI run proves only the checks that actually ran; it does not prove
  real microphone, audio-device, compositor, or live-provider acceptance.
- Review Dependabot changes for lockfile consistency, upstream compatibility,
  and Cethiah-specific behavior before merging.

## Manual verification

1. Open a draft PR with a `fix:`, `feat:`, or `docs:` title and inspect labels.
2. Change only documentation files and verify the `documentation` label.
3. Use **Actions → Cethiah checks → Run workflow** for a manual CI run.
4. Inspect **Insights → Dependency graph → Dependabot** after the next scheduled
   scan. Initial PR creation depends on available upstream updates.
