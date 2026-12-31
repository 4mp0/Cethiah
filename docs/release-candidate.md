# Cethiah 2.6.6 • Linux x86-64 candidate

The public repository contains the build scripts. This unsigned Linux candidate is a local build using the existing 2.6.6 compatibility version and local service channel. The archive name includes the source revision. Check `BUILD.txt` to distinguish it from earlier builds with the same version.

## Highlights

- **Personal memory** is available in Settings and through `/memory`. Save preferences yourself or opt into learning from recent local conversations. Review suggestions and imports before they can affect replies. Read the [memory guide](memory.md) for limits and privacy details.
- **Backup & Sync** carries selected memories and updated evidence counts. The default merge keeps destination copies on conflict. Review changes before choosing Replace.
- **Plan from prompt** turns a short goal into an editable planning request. When you change the focus, the composer replaces only the generated text it recognizes.
- **Companion** updates the reply immediately as you switch chats or click the character. The new-session block lettering uses thinner, centered stems on the T and I.

## Install on Linux

The candidate targets Arch Linux x86-64. It includes the CLI, native desktop, browser engine and Chromium runtime, English speech models, plugins and default agents. The destination machine needs a compatible graphical Linux environment, Bash, GNU coreutils and the runtime libraries required by Chromium. Use PipeWire's `pw-record` for dictation and ripgrep for project search. Private GitHub sync requires a configured `gh` login.

1. Back up existing settings in **Settings → Backup & Sync**. Finish active prompts and close Cethiah before upgrading.
2. Follow the [source build instructions](../README.md#linux-x86-64) and run `./script/package-linux-desktop.sh` to create the bundle and its checksum under `artifacts/linux/`. If you already have a bundle, use the checksum supplied with that exact build. Run `sha256sum -c <archive>.sha256` in that directory, replacing `<archive>` with the archive filename. Stop if verification fails.
3. Extract with `tar -xzf <archive>`, open the extracted folder and run `./install.sh` as your normal user. The bundled runtime installs without downloading models or Chromium.
4. Launch **Cethiah** from the application menu or run `~/.local/bin/cethiah-desktop`. To install only the CLI use `./install.sh --cli-only`.

The installer uses user-local release directories. Existing profiles and custom agents are retained. To return to a previous build, close Cethiah and rerun that build's installer. Settings rollback is separate and applies only to the latest import or pull.

## Distribution scope

This is an unsigned Linux candidate built with the native dev-fast profile. The checksum verifies file integrity. Keep the package private until platform testing, signing and distribution review are complete. Windows and macOS builds are outside this archive. The Windows workflow must build and verify a fresh installer from the same source revision before a Windows release.

The source license is in `LICENSE`. The browser and speech runtimes include their own licenses and notices under `runtime`.
