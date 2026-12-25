#!/usr/bin/env bash
# Install the locally built Linux executables. Never download a different distribution.
set -euo pipefail
umask 077
cd -- "$(dirname -- "$0")"
mode=${1:-desktop}
case "$mode" in
  desktop|--cli-only) ;;
  *) echo "Usage: ./install.sh [--cli-only]" >&2; exit 2 ;;
esac

cli=packages/cli/dist/cli-linux-x64/bin/opencode
gui=packages/desktop/target/dev-fast/opencode-desktop
if [[ ! -x $cli || ( $mode == desktop && ! -x $gui ) ]]; then
  echo "Missing compiled executables. Run ./script/build-cethiah.sh first." >&2
  exit 1
fi
version=$("$cli" --version)
[[ $version =~ ^cethiah\ v([0-9a-zA-Z._-]+)$ ]] || {
  echo "Unexpected CLI version: $version" >&2; exit 1
}
release=${BASH_REMATCH[1]}
bin=$HOME/.local/bin
data=${XDG_DATA_HOME:-$HOME/.local/share}
root=$data/cethiah
apps=$data/applications
[[ $root == /* && $bin == /* && $bin != *['"$`%\']* && $bin != *$'\n'* ]] || {
  echo "Unsupported application directory for a desktop entry" >&2; exit 1
}
mkdir -p "$bin" "$root/releases"
stage=$(mktemp -d "$root/releases/$release.XXXXXXXX")
install -m755 "$cli" "$stage/opencode-cli"
printf '%s\n' "$release" > "$stage/opencode-cli.version"
if [[ $mode == desktop ]]; then
  bash script/install-voice.sh "$stage/voice"
  cp -R packages/desktop/plugins "$stage/plugins"
  install -m755 "$gui" "$stage/cethiah-desktop"
  install -m644 script/cethiah.svg "$stage/cethiah.svg"
  mkdir -p "$apps" "$data/icons/hicolor/scalable/apps"
  cat > "$stage/cethiah.desktop" <<EOF
[Desktop Entry]
Name=Cethiah
Comment=AI development studio
Exec="$bin/cethiah-desktop"
Icon=cethiah
Type=Application
Terminal=false
Categories=Development;IDE;
StartupWMClass=ai.cethiah.desktop
EOF
  if command -v desktop-file-validate >/dev/null; then
    desktop-file-validate "$stage/cethiah.desktop"
  fi
fi

# Both launchers share this build's service, not the upstream application profile.
{
  printf '#!/usr/bin/env bash\nset -eu\nroot=%q\n' "$root"
  cat <<'EOF'
export CETHIAH_ISOLATED_PROFILE=1 OPENCODE_DISABLE_AUTOUPDATE=1 OPENCODE_DESKTOP_SERVER_CHANNEL=local
export RUNE_DIRS_ROOT="$root/rune"
export XDG_STATE_HOME="$root/state" XDG_DATA_HOME="$root/data"
export XDG_CONFIG_HOME="$root/config" XDG_CACHE_HOME="$root/cache"
unset OPENCODE_DESKTOP_CLI_DEV OPENCODE_DESKTOP_REUSE_SERVER OPENCODE_DESKTOP_ISOLATED_SERVER
unset OPENCODE_DB OPENCODE_CONFIG_DIR OPENCODE_CONFIG OPENCODE_CONFIG_CONTENT SEER_HEX
# The short-lived latest-channel build used opencode.db. Keep that database
# when it's the only profile; never overwrite or combine two existing stores.
db="$root/data/opencode"
export OPENCODE_DB=opencode-local.db
if [[ -f "$db/opencode.db" && ! -f "$db/opencode-local.db" ]]; then
  export OPENCODE_DB=opencode.db
fi
case "${0##*/}" in
  cethiah-desktop)
    desktop=$(readlink -f "$root/desktop")
    export CETHIAH_WHISPER_BIN="$desktop/voice/transcribe"
    export CETHIAH_WHISPER_MODEL="$desktop/voice/tiny.en.bin"
    # On Hyprland the compositor, not the Wayland client, owns workspace
    # pinning and the blur behind transparent pixels. No config files edited.
    if [[ -n ${HYPRLAND_INSTANCE_SIGNATURE:-} ]] && command -v hyprctl >/dev/null; then
      hyprctl eval '
        if not cethiah_comet_rule_v2 then
          cethiah_comet_rule_v2 = hl.window_rule({
            name = "cethiah-comet-v2",
            match = { class = "^ai[.](cethiah[.]desktop|opencode[.]desktop[.]local)$", title = "^Cethiah Companion$" },
            float = true, pin = true, no_initial_focus = true,
            border_size = 0, no_shadow = true, no_blur = true, rounding = 0,
            move = "monitor_w-window_w-22 monitor_h-window_h-52"
          })
        end' >/dev/null 2>&1 || :
    fi
    exec "$desktop/cethiah-desktop" "$@" ;;
  *) exec "$root/cli/opencode-cli" "$@" ;;
esac
EOF
} > "$stage/launch"
chmod 755 "$stage/launch"

publish() {
  local source=$1 dest=$2 temp
  if [[ -e $dest || -L $dest ]]; then
    cp -P -- "$dest" "$stage/previous-${dest##*/}"
  fi
  temp=$(mktemp -d "${dest%/*}/.cethiah.XXXXXXXX")
  ln -s -- "$source" "$temp/link"
  mv -Tf -- "$temp/link" "$dest"
  rmdir "$temp"
}
publish "$stage" "$root/cli"
publish "$root/cli/launch" "$bin/cethiah"
[[ $("$bin/cethiah" --version) == "$version" ]]
printf 'Installed %s: %s\n' "$version" "$bin/cethiah"
if [[ $mode == desktop ]]; then
  publish "$stage" "$root/desktop"
  publish "$root/desktop/launch" "$bin/cethiah-desktop"
  publish "$root/desktop/cethiah.svg" "$data/icons/hicolor/scalable/apps/cethiah.svg"
  publish "$root/desktop/cethiah.desktop" "$apps/cethiah.desktop"
  if command -v update-desktop-database >/dev/null; then
    update-desktop-database "$apps"
  fi
  printf 'Installed desktop entry: %s/cethiah.desktop\n' "$apps"
fi
