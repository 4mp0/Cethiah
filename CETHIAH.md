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

## Linux x64 CLI and WSL

The [private setup workflow](https://github.com/4mp0/cethiah/actions/workflows/windows-setup.yml) builds the Linux CLI from the same commit as the Windows installer. Its **Cethiah-Linux-x64-CLI** artifact contains the archive and SHA-256 checksum. Only use artifacts from a trusted run on `dev`.

On Windows x64, use the workflow’s setup executable. Open **Settings → Servers → Add WSL server**, select an initialized x64 WSL 2 distro, then choose **Install Cethiah CLI**. The plugin copies the bundled archive into a private temporary directory and checks it against the digest recorded by the Linux build before extracting anything. Selecting a distro alone never installs the CLI. The distro needs Windows drive mounts, Bash, curl, GNU tar, gzip and coreutils.

For a separate Linux install or a Windows build without the bundled archive, extract the Actions artifact ZIP. In that directory inside Linux, run

```sh
sha256sum -c cethiah-linux-x64.tar.gz.sha256 &&
  mkdir cethiah-install &&
  tar -xzf cethiah-linux-x64.tar.gz -C cethiah-install &&
  bash cethiah-install/install.sh --cli-only
```

The checksum detects damage. It does not authenticate an archive from a different source. The Windows plugin discovers `~/.local/bin/cethiah` and reads the isolated Cethiah service registration. Install ripgrep in Linux for project search. No WSL installation step downloads an upstream CLI.

To create the same package locally, build with `./script/build-cethiah.sh --cli-only` and run `./script/package-linux-cli.sh`. For Windows packaging, place the archive in `artifacts/linux` and set `CETHIAH_LINUX_SHA256` to the trusted Linux job’s digest before running `script/windows/package.ps1`.
