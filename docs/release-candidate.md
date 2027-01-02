# Cethiah 2.7.0 • Linux x86-64

The public repository contains the build scripts. This unsigned Linux desktop release retains CLI compatibility version 2.6.6 and the local service channel. The archive name includes the source revision. Check `BUILD.txt` to distinguish it from earlier builds with the same version.

## Highlights

- **Personal memory** is available in Settings and through `/memory`. Save preferences yourself or opt into learning from recent local conversations. Review suggestions and imports before they can affect replies. Read the [memory guide](memory.md) for limits and privacy details.
- **Backup & Sync** carries selected memories and updated evidence counts. The default merge keeps destination copies on conflict. Review changes before choosing Replace.
- **Plan from prompt** turns a short goal into an editable planning request. When you change the focus, the composer replaces only the generated text it recognizes.
- **Companion** updates the reply immediately as you switch chats or click the character. The new-session block lettering uses thinner, centered stems on the T and I.

## Install on Linux

The package targets Arch Linux x86-64 and requires Python 3.12 or newer for updates. It includes the CLI, native desktop, browser engine and Chromium runtime, English speech models, plugins and default agents. The destination machine needs a compatible graphical Linux environment, Bash, GNU coreutils and the runtime libraries required by Chromium. Use PipeWire's `pw-record` for dictation and ripgrep for project search. Private GitHub sync requires a configured `gh` login.

1. Back up existing settings in **Settings → Backup & Sync**. Finish active prompts and close Cethiah before upgrading.
2. Follow the [source build instructions](../README.md#linux-x86-64) and run `./script/package-linux-desktop.sh` to create the bundle and its checksum under `artifacts/linux/`. If you already have a bundle, use the checksum supplied with that exact build. Run `sha256sum -c <archive>.sha256` in that directory, replacing `<archive>` with the archive filename. Stop if verification fails.
3. Extract with `tar -xzf <archive>`, open the extracted folder and run `./install.sh` as your normal user. The bundled runtime installs without downloading models or Chromium.
4. Launch **Cethiah** from the application menu or run `~/.local/bin/cethiah-desktop`. To install only the CLI use `./install.sh --cli-only`.

The installer uses user-local release directories. Existing profiles and custom agents are retained. To return to a previous build, close Cethiah and rerun that build's installer. Settings rollback is separate and applies only to the latest import or pull.

## GitHub release assets

After distribution review, use a stable tag of the form `vX.Y.Z` and the matching
numeric release version when packaging a clean build. For example, for `v2.7.0` run
`CETHIAH_RELEASE_VERSION=2.7.0 ./script/package-linux-desktop.sh`. This version
can advance independently of the CLI compatibility version. The package records
it in `RELEASE_VERSION`. Without an override the package uses the repository’s `RELEASE_VERSION`. Update that file before tagging so source installations report the same desktop version.

Attach the generated `cethiah-desktop-2.7.0-linux-x64-<10-hex-commit>.tar.gz`
and its matching `.tar.gz.sha256` to the same GitHub release before publishing it.
Keep the generated names and checksum file contents. Publish a higher version to
replace a bad build. The updater selects the highest newer stable Linux version
among the 100 most recent releases. It skips drafts, prereleases and tags without
Linux assets. GitHub's asset digest, when present, must also match the checksum.
The archive and checksum come from the same publisher, so this verifies integrity
but does not provide independent publisher authentication.

## Distribution scope

This is an unsigned Linux build using the native dev-fast profile. Only install packages from a release you trust. Windows and macOS builds are outside this archive. The Windows workflow must build and verify a fresh installer from the same source revision before a Windows release.

The source license is in `LICENSE`. The browser and speech runtimes include their own licenses and notices under `runtime`.
