# Cethiah development

This is an independent, private Git repository. The upstream base is OpenCode
`v2.6.6` (`bd15a6c20e7fc1af357e209f5627f184e644c40c`), including its history and
[MIT notice](LICENSE). `dev` is the integration branch.

## Local development

Use Bun 1.4.4, pinned in `package.json`. From the repository root, install with
`bun install --frozen-lockfile`. Run tests in their package directory, not at
the repository root. For the session runner:

```sh
cd packages/core
bun run test ./test/session-runner-retry.test.ts ./test/session-runner.test.ts
bun typecheck
```

Use isolated test fixtures rather than a live account or a personal OpenCode
service. Never commit keys, local settings containing secrets, or session logs.

## Keeping the downstream private

`origin` must be the private repository. Configure `upstream` for fetching only
on **each new clone**; Git does not copy local remote settings on clone.

```sh
git remote add upstream https://github.com/anomalyco/opencode.git
git remote set-url --push upstream disabled://upstream
git config remote.pushDefault origin
git config remote.upstream.tagOpt --no-tags
```

Fetch a specific upstream release, verify its commit, and integrate it on a
local branch. Review the diff **before pushing any branch**. Imported Actions
workflows are retained under `.github/upstream-workflows/`, outside the active
workflow directory. Quarantine newly added workflows from upstream too.
Do not run upstream publication or deployment scripts. Package names and release
settings remain upstream's; no downstream packages are published.

Keep downstream issues, reviews, logs and patches private. Never mirror-push
or push local branches or tags to the public repository.
