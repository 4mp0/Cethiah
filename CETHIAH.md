# Cethiah development

The public source repository is [4mp0/Cethiah](https://github.com/4mp0/Cethiah).
Use `dev` for integration. Send issues and pull requests to Cethiah. Keep personal
settings in a separate private repository.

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

1. Check [Cethiah Releases](https://github.com/4mp0/Cethiah/releases) for a published installer.
   To try a development build, sign in to GitHub and open the [Windows setup runs](https://github.com/4mp0/Cethiah/actions/workflows/windows-setup.yml?query=branch%3Adev+event%3Apush+is%3Asuccess).
2. Choose a successful push to `dev`. Check the [installation review](https://github.com/4mp0/Cethiah/actions/workflows/windows-install-review.yml)
   for a successful run that lists that setup run as the **current** package.
   Multiple builds can report version 2.6.6. Match the commit and run number.
3. Download **Cethiah-Windows-x64-Setup** from that run. Extract the ZIP into a
   new folder and open PowerShell there. Keep the checksum beside the executable.
   The following commands stop on a missing file, multiple installers or a checksum mismatch.

```powershell
$setup = @(Get-ChildItem -File -Filter 'Cethiah-*-Windows-x64-Setup.exe')
if ($setup.Count -ne 1) { throw 'Expected one Cethiah installer.' }
$file = $setup[0]
$expected = Get-Content -LiteralPath "$($file.FullName).sha256" -Raw -ErrorAction Stop
$hash = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256 -ErrorAction Stop).Hash
if ($expected.Trim() -ne "$hash  $($file.Name)") { throw 'Installer checksum mismatch.' }
Start-Process -FilePath $file.FullName -Wait
```

This is an unsigned, per-user installer. Keep the terminal option selected
to use `cethiah --version` in a new terminal. Open **Cethiah** from Start.
WSL is optional. Uninstalling from **Settings → Apps → Installed apps**
preserves the profile under `%LOCALAPPDATA%\Cethiah\profile`.

The checksum checks file integrity. Download both files from Cethiah. If the
artifact has expired, choose another reviewed build or [build from source](README.md#windows-x64-setup).

## Linux x64 CLI and WSL

The [setup workflow](https://github.com/4mp0/Cethiah/actions/workflows/windows-setup.yml) builds the Linux CLI from the same commit as the Windows installer. Its **Cethiah-Linux-x64-CLI** artifact contains the archive and SHA-256 checksum. Only use artifacts from a trusted run on `dev`.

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
