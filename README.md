# Cethiah

Cethiah is a desktop and terminal assistant for study, research, technical work
and coding. It includes web search, offline Linux dictation and an animated
companion. The [source](https://github.com/4mp0/Cethiah) is public. Model
providers and tools can receive the content you send them.

**Development builds** · [Linux x64](#install-and-update) · [Windows x64](#windows-x64-setup) · [WSL 2](CETHIAH.md#linux-x64-cli-and-wsl) · [Report a bug](https://github.com/4mp0/Cethiah/issues/new?template=bug-report.yml)

The `dev` branch contains work in progress. Check [Releases](https://github.com/4mp0/Cethiah/releases)
for published versions. Workflow artifacts are unsigned development builds and can expire.

## Get started

Open **+ → Task guide** to choose a workflow. Try `/study` for tutoring,
`/research` to evaluate a claim or `/tech` to diagnose a device or analyze data.
Select a specialist agent if desired. Review the editable request before sending.
The [task guide](docs/workbench.md) covers model selection, Linux
region capture and firmware projects with Arduino, PlatformIO and ESP-IDF.
Use `/coding` to review changes, `/compare` for model limits, `/capture` to
share a Linux screen region and `/hardware` to build firmware.

Use **Settings → Memory** or `/memory` to save preferences, review suggestions from past chats
and choose what to include in [Backup & Sync](docs/memory.md). Memory is off by default.

## Install and update

For a prebuilt Linux x86-64 desktop, download both the `cethiah-desktop-…tar.gz`
archive and its `.sha256` file from [GitHub Releases](https://github.com/4mp0/Cethiah/releases/latest).
Follow the [verification and installation instructions](docs/release-candidate.md#install-on-linux).
Older builds without the updater need this manual installation once.

For a fresh checkout, run the following commands. The public source needs no GitHub login.

```sh
git clone --branch dev --single-branch https://github.com/4mp0/Cethiah.git
cd Cethiah
```

For a source update, export your profile in **Settings → Backup & Sync**, finish active
sessions and close Cethiah. Save local edits and run `git pull --ff-only origin dev`
from your existing `dev` checkout. If Git reports divergence, preserve your local
commits and reconcile them before rebuilding.

### Linux x86-64

The offline speech runtime targets Arch Linux x86-64. Install Bun 1.4.4, Node.js,
rustup, ripgrep, binutils, bsdtar and the [native build dependencies](.github/workflows/cethiah-checks.yml).
On CachyOS and Arch Linux, install the native tools and libraries with

```sh
sudo pacman -S --needed base-devel rustup python clang cmake nasm ripgrep libarchive zstd jq fontconfig libxkbcommon wayland libx11 libxcb dbus systemd-libs openssl
(cd packages/desktop && rustup toolchain install && cargo --version)
```

The second command uses the Rust version pinned in `packages/desktop/rust-toolchain.toml`.
If you installed rustup through its standalone installer, open a new terminal
or run `source "$HOME/.cargo/env"` so the build can find Cargo.

The build script installs workspace dependencies before running preflight.
From the repository root run

```sh
./script/build-cethiah.sh
./install.sh
```

To package a clean build, run `./script/package-linux-desktop.sh`. It writes the
archive and SHA-256 checksum under `artifacts/linux/`. See the [Linux candidate guide](docs/release-candidate.md)
for the offline installation procedure.

The installer uses local binaries and registers the Cethiah desktop entry.
Restart Cethiah after installation. For desktop-only edits, use
`./script/build-cethiah.sh --desktop-only` if the matching CLI already exists.
On Linux machines reporting up to 8 GiB of RAM, the script lowers CPU and disk
priority for the build when `nice` and `ionice` are available. This gives
other work priority. It does not impose a hard memory limit.

Open a session and press **Ctrl + Alt + B** to browse beside your conversation.
The Linux desktop build compiles its browser engine with one Cargo job and
caches stock Chromium Embedded Framework under `packages/desktop/target`.
The first build downloads about 340 MB of Chromium files. The installed app
uses its own copy. To rebuild only the browser for a matching desktop and CLI,
run `./script/build-cethiah.sh --browser-only` followed by `./install.sh`.
Stock Chromium may lack proprietary media codecs.

Cethiah omits direct Anthropic sign-in and models. A separate Claude Agent
connection and models supplied by other providers remain available. Upgrading
leaves saved credentials in place.

#### Linux desktop updates

Launch the installed app from your application menu or `~/.local/bin/cethiah-desktop`.
With Python 3.12 or newer, Cethiah checks [GitHub Releases](https://github.com/4mp0/Cethiah/releases)
shortly after startup and normally every ten minutes while active. **Settings → Updates**
lets you check now or turn automatic checks off. Development commits and prereleases
still require a source update.

Cethiah downloads the full Linux package in the background and verifies its SHA-256.
When **Update ready** appears, finish active work and choose **Restart now**.
Choose **Later** to keep working and use **Install and restart** in Settings when ready.
The updater stages a new release alongside the current one. If the replacement exits
during startup or fails to report its first frame within 90 seconds, the updater switches
both the CLI and desktop back and reopens the previous app. This restores the programs
only. Back up your profile in **Settings → Backup & Sync** before updating.

Older installations that only show **Install guide** can install a current release or
build from source to get the updater. For release naming and checksums see the
[Linux candidate guide](docs/release-candidate.md#github-release-assets).

When only files under `packages/desktop/plugins` changed, run
`./script/install-cethiah-plugins.sh` on Linux and reopen the desktop.
This stages a new plugin directory, keeps the previous desktop release and
leaves the standalone CLI and running processes alone. Unchanged executables
and speech files share disk space through hard links. Treat those files as
read-only across releases. Use the full build and install for changes to Rust,
the CLI, the launcher or the speech runtime.

Use `/whatsnew` for bundled highlights and [Issues](https://github.com/4mp0/cethiah/issues)
for support. Reports are public. Remove credentials, settings backups and private
project details. For vulnerabilities, follow [SECURITY.md](SECURITY.md).

## Windows x64 setup

Follow the [Windows installation guide](CETHIAH.md#windows-x64-installation) to
select a verified development build and check its SHA-256 before opening it.
The per-user installer includes the desktop, CLI and plugins. WSL is optional.

To package from source on Windows x64, install Inno Setup 6.3 or newer alongside the build prerequisites below. Run `pwsh -File script/windows/package.ps1`. The setup executable and checksum go into `artifacts/setup`.

Windows desktop builds from this checkout also compile the matching Chromium engine. Use Developer PowerShell with Visual Studio C++ Build Tools, CMake, Ninja, `editbin.exe` and Windows `tar.exe`. The first build downloads stock CEF. The installer includes the browser runtime. Launch through the Cethiah shortcut or `cethiah-desktop.cmd` so the app finds that runtime. The browser needs Windows support for Unix domain sockets. The [socket library](https://docs.rs/crate/uds_windows/1.2.1) targets Windows 10 1809 or later. CLI-only builds skip the browser.

Windows caches the browser build under `%LOCALAPPDATA%\Cethiah\build` to
keep compiler paths short. For a long user profile path, set
`$env:CETHIAH_BROWSER_BUILD_DIR` to a short, writable absolute path in
Developer PowerShell before building. This only changes the build cache.

## Development

Use Bun 1.4.4 and Rust stable. Install the JavaScript workspace from the root:

```sh
bun install --frozen-lockfile
```

Run tests from the package they belong to. For example:

```sh
cd packages/core
bun run test ./test/websearch.test.ts
```

Build the desktop app from its workspace:

```sh
cd packages/desktop
cargo build -p opencode-desktop --no-default-features --features knobs
```

For a memory constrained desktop build, use one Cargo job and the `dev-fast`
profile as documented in [PLAN.md](PLAN.md).
The local `./script/build-cethiah.sh` command reports each build stage and its
elapsed time. Use `--cli-only` or `--desktop-only` to build one component.

On native Windows, install Bun 1.4.4 and the Rust MSVC toolchain, then run
`powershell -ExecutionPolicy Bypass -File script/build-cethiah.ps1` from the
repository root. The script stages a portable folder with the desktop, CLI,
plugins, and launchers. Run `cethiah-desktop.cmd` from that folder to launch it.
Use `-CliOnly` for the CLI and `-Output <new-directory>` to choose the destination.

## Companion

The Cethiah companion lives in
[`packages/desktop/plugins/cethiah-companion`](packages/desktop/plugins/cethiah-companion).
Its idle window is compact, activity captions are removed, and the window grows
only while showing a reply. The companion stays on one display and has no roaming timer. Hyprland pins it across workspaces. The [16-pose sheet](docs/companion/cethiah-blonde.png) uses a blonde swept bun, red ribbon and warm brown complexion. The renderer uses 20 sequences of 60 distinct frames each, derived from the original 16 drawings and nine additional [expression keys](docs/companion/cethiah-expression-keys.png). See the [companion implementation plan](docs/companion/IMPLEMENTATION_PLAN.md).

Toggle the companion with **Ctrl + Alt + C** on Linux and Windows, **Command + Option + C** on macOS, or `/companion`. The browser keeps **Ctrl + Alt + B** on Linux and Windows.

Open **Settings → Companion** to change visibility, character size, motion, blink timing and idle behavior. Choose **Preview companion** to see a sample bubble for eight seconds, or **Preview activity** to see listening, thinking, tool use and a reply. Both run locally. Click the character to dismiss the preview early.

### Linux release cleanup

Run `./script/prune-cethiah-releases.sh` from the checkout to list older builds and their estimated exclusive disk usage. Shared files are excluded, so removing the last copies of several linked releases can free more space than the preview reports. Review the list before using `--apply`. The script keeps active, previous and running installations, identifies processes still using older builds and skips releases with unrecognized top-level files, including hidden files. It never removes profile directories. Run it from the host after installation has finished.

### Settings → Performance

Choose **Balanced** for full motion or **Saver** to pause idle motion, sample 12 frames per gesture and request an incremental cache cleanup. **Reclaim unused memory** runs cleanup on demand. Open tabs and drafts stay in place.

Linux defaults to **Automatic**. Cethiah checks available RAM every 10 seconds while the desktop is open. Saver starts below 16% of RAM (bounded to 512–1,536 MiB). On systems with Linux pressure reporting, Saver also starts when memory stalls occupy at least 2% of the last 10 seconds. This can happen while the system still has reclaimable memory.

Balanced resumes when available RAM exceeds 145% of the entry threshold and reported stalls fall to 0.5% or less. On kernels without pressure reporting, only available RAM controls the switch. Quitting the desktop stops monitoring. The shared CLI service can remain running independently.

After a Linux upgrade, check the cleanup preview for an older running CLI. If the shared service still uses an earlier build, finish active sessions and background jobs before running `cethiah service restart`. This restarts the shared server and can interrupt clients.

## Settings backup

Open **Settings → Backup & Sync** and select **Local file**, **GitHub** or
**Recovery**. Review the grouped file changes before applying them. See the
[backup guide](docs/settings-backup-sync.md) for private repository setup,
excluded credentials and conflict resolution.
Use a separate **private** repository for sync. Never upload your settings to this public source repository.

## Linux dictation

In **Settings → Performance → Offline dictation**, choose **Fast** for
short drafts or **Accurate** for detailed notes. Fast uses the tiny English
model for both passes. Accurate is the default and uses the larger small.en
model for final text. Change modes between recordings. Both modes run locally.
A custom `CETHIAH_WHISPER_MODEL` path takes priority over this setting.
Run `./install.sh` and reopen the app to upgrade the speech launcher.

Linux offline dictation suppresses steady noise and checks for voiced audio before
preview and final decoding. It can start a preview every 750 ms when the previous
one has finished. The final pass batches short phrases to avoid repeated model
loads. A rejected recording removes its unedited preview and leaves the original
draft unsent. Quiet words can be missed and other speakers may still be heard.
Set `CETHIAH_NOISE_SUPPRESSION=0` before launch to bypass the adaptive filter.
The speech detector stays on.

Dictation previews text in the composer and leaves the final text as an editable
draft. Repeated recognition loops are filtered locally. Very deliberate repeats
may need manual correction. See the [desktop notes](docs/stabilization/README.md).

## Source and license

Cethiah began from the MIT-licensed OpenCode v2.6.6 source. The upstream MIT
license and copyright notice are retained in [LICENSE](LICENSE), along with
applicable notices in source files. Cethiah development, issues, and releases
are managed in [4mp0/Cethiah](https://github.com/4mp0/Cethiah). Read the
[contributing guide](CONTRIBUTING.md) before opening a pull request.
