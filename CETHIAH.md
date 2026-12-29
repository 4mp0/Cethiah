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

## Windows x64 installation

Sign in to GitHub with access to this private repository. Download the
[December 29 Windows installer ZIP](https://github.com/4mp0/cethiah/actions/runs/52473975849/artifacts/18128542769)
and extract it. Several builds report version 2.6.6. For this specific build
(`ac5e09c4af`), open PowerShell in the extracted folder and verify the
executable before launching it.

```powershell
$setup = '.\Cethiah-2.6.6-Windows-x64-Setup.exe'
$expected = '5F1D5F98A96D02476456DC47D496D400340310D1F59DB2B389BDA6EA37C5F33D'
if ((Get-FileHash -LiteralPath $setup -Algorithm SHA256).Hash -eq $expected) {
    Start-Process -FilePath $setup -Wait
} else {
    throw 'Unexpected installer. Check the download and build number.'
}
```

This is an unsigned, per-user installer. Keep the terminal option selected
to use `cethiah --version` in a new terminal. Open **Cethiah** from Start.
WSL is optional. Uninstalling from **Settings → Apps → Installed apps**
preserves the profile under `%LOCALAPPDATA%\Cethiah\profile`.

GitHub Actions artifacts expire. For later packages use the
[setup workflow](https://github.com/4mp0/cethiah/actions/workflows/windows-setup.yml)
and match the installer digest to the corresponding
[installation review](https://github.com/4mp0/cethiah/actions/workflows/windows-install-review.yml).

## Linux x64 CLI and WSL

The [private setup workflow](https://github.com/4mp0/cethiah/actions/workflows/windows-setup.yml) builds the Linux CLI from the same commit as the Windows installer. Its **Cethiah-Linux-x64-CLI** artifact contains the archive and SHA-256 checksum. Only use artifacts from a trusted run on `dev`.

On Windows x64, use the workflow’s setup executable. Open **Settings → Servers → Add WSL server**, select an initialized x64 WSL 2 distro, then choose **Install Cethiah CLI**. The plugin copies the bundled archive into a private temporary directory and checks it against the digest recorded by the Linux build before extracting anything. Selecting a distro alone never installs the CLI. The distro needs Windows drive mounts, Bash, curl, GNU tar, gzip and coreutils.

In builds that offer **Update Cethiah CLI**, open **Settings → Servers** and use that button beside the configured distribution after a Windows upgrade. Finish active prompts first. Confirmation stops the distribution's Cethiah service and installs the bundled CLI, even if the version number is unchanged. Custom launchers are left alone.

For a separate Linux install or a Windows build without the bundled archive, extract the Actions artifact ZIP. In that directory inside Linux, run

```sh
sha256sum -c cethiah-linux-x64.tar.gz.sha256 &&
  mkdir cethiah-install &&
  tar -xzf cethiah-linux-x64.tar.gz -C cethiah-install &&
  bash cethiah-install/install.sh --cli-only
```

The checksum detects damage. It does not authenticate an archive from a different source. The Windows plugin discovers `~/.local/bin/cethiah` and reads the isolated Cethiah service registration. Install ripgrep in Linux for project search. No WSL installation step downloads an upstream CLI.

To create the same package locally, build with `./script/build-cethiah.sh --cli-only` and run `./script/package-linux-cli.sh`. For Windows packaging, place the archive in `artifacts/linux` and set `CETHIAH_LINUX_SHA256` to the trusted Linux job’s digest before running `script/windows/package.ps1`.
