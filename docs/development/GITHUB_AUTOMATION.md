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


### Release notes

`.github/workflows/release-notes.yml` creates a GitHub Release with GitHub's
generated release notes when a SemVer-style `vX.Y.Z` or prerelease tag is
pushed. It can also be dispatched manually for an existing tag. It verifies the
tag exists and refuses to overwrite an existing release. It does not create
version tags, build binaries, sign artifacts, or publish packages.

### Development health report

`.github/workflows/development-health.yml` runs weekly and on demand. It writes
a report to the Actions job summary with recent `dev` workflow outcomes, open
PRs, Dependabot PRs, and stale PR/issue counts. It is read-only and does not
create issues, close work, or change labels. Counts are bounded by the API page
sizes requested by the workflow; this is an operational snapshot, not a
complete project-management database.

### Pull-request review assistant

`.github/workflows/pr-review-assistant.yml` refreshes a single bot comment
with a path-aware review checklist for tests, docs, STT, companion, workflows,
security-sensitive files, and lockfiles. It runs on `pull_request_target` but
only reads PR metadata/changed paths and writes its checklist comment. It never
checks out or executes PR code. It is deterministic path-based guidance, not an
LLM review, security audit, approval, or proof that a check passed.

## Additional manual verification

5. Dispatch **Development health report** and inspect the job summary.
6. Open/update a PR that touches STT, companion, workflow, security, or lockfile
   paths; confirm the single checklist comment is created and refreshed.
7. Push a new SemVer tag only when intentionally publishing a release; confirm
   generated notes and verify the workflow refuses to overwrite an existing
   release. A tag push publishes a GitHub Release, so do not use test tags in
   the production repository.
