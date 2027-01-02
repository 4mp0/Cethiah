#!/usr/bin/env bash
# Install the locally built Linux executables. Never download a different distribution.
set -euo pipefail
umask 077
cd -- "$(dirname -- "$0")"
mode=${1:-desktop}
case "$mode" in
  desktop|--cli-only|--stage-update) ;;
  *) echo "Usage: ./install.sh [--cli-only]" >&2; exit 2 ;;
esac

cli=packages/cli/dist/cli-linux-x64/bin/opencode
gui=packages/desktop/target/dev-fast/opencode-desktop
if [[ ! -x $cli || ( $mode != --cli-only && ! -x $gui ) ]]; then
  echo "Missing compiled executables. Run ./script/build-cethiah.sh first." >&2
  exit 1
fi
bin=$HOME/.local/bin
data=${XDG_DATA_HOME:-$HOME/.local/share}
root=$data/cethiah
apps=$data/applications
[[ $root == /* && $bin == /* && $bin != *['"$`%\']* && $bin != *$'\n'* ]] || {
  echo "Unsupported application directory for a desktop entry" >&2; exit 1
}
# Even --version can initialize logging. Keep it in Cethiah's own profile.
version=$(CETHIAH_ISOLATED_PROFILE=1 OPENCODE_DISABLE_AUTOUPDATE=1 \
  XDG_CONFIG_HOME="$root/config" XDG_DATA_HOME="$root/data" XDG_STATE_HOME="$root/state" XDG_CACHE_HOME="$root/cache" \
  "$cli" --version)
[[ $version =~ ^cethiah\ v([0-9a-zA-Z._-]+)$ ]] || {
  echo "Unexpected CLI version: $version" >&2; exit 1
}
release=${BASH_REMATCH[1]}
mkdir -p "$bin" "$root/releases"
if [[ $mode != --stage-update ]]; then
  agents="$root/config/opencode/agents"
  mkdir -p "$agents"
  for prompt in script/cethiah-agents/*.md; do
    name=${prompt##*/}
    if [[ ! -e "$agents/$name" && ! -L "$agents/$name" && ! -e "$root/config/opencode/agent/$name" ]]; then
      install -m600 "$prompt" "$agents/$name"
    fi
  done
fi
stage=$(mktemp -d "$root/releases/$release.XXXXXXXX")
trap 'rm -rf -- "$stage"' EXIT
install -m755 "$cli" "$stage/opencode-cli"
printf '%s\n' "$release" > "$stage/opencode-cli.version"
if [[ $mode != --cli-only ]]; then
  install -m644 script/cethiah-update.py "$stage/update.py"
  build=$release
  if [[ -f RELEASE_VERSION ]]; then build=$(<RELEASE_VERSION); fi
  [[ $build =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "Invalid release version" >&2; exit 1; }
  printf '%s\n' "$build" > "$stage/release-version"
  if [[ -d runtime ]]; then
    cp -R runtime/{browser,voice} "$stage/"
    "$stage/browser/opencode-browser-engine" --print-cef-dir >/dev/null
    "$stage/voice/transcribe" --version
  else
    bash script/install-cethiah-browser.sh "$stage/browser"
    bash script/install-voice.sh "$stage/voice"
  fi
  install -Dm755 script/cethiah-idf.sh "$stage/hardware/idf.py"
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
# Preserve the user's GitHub CLI login before isolating Cethiah's config.
export GH_CONFIG_DIR="${GH_CONFIG_DIR:-${XDG_CONFIG_HOME:-$HOME/.config}/gh}"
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
    # Only the desktop uses the managed GitHub updater. Keep the upstream CLI updater off.
    if command -v python3 >/dev/null; then export CETHIAH_DESKTOP_UPDATES="${CETHIAH_DESKTOP_UPDATES:-1}"; fi
    # The local dev-fast build has no published browser feed. Keep the engine
    # paired with this desktop even when another release becomes active.
    export OPENCODE_BROWSER_ENGINE_BIN="$desktop/browser/opencode-browser-engine"
    # Release directories change on every update. Keep browsing data in the profile.
    export OPENCODE_BROWSER_PROFILE="$root/state/browser-profile"
    # Desktop menus may omit pipx and user-installed CLIs from PATH.
    export PATH="$PATH:$HOME/.local/bin"
    sdk=${IDF_PATH:-"$HOME/esp/esp-idf"}
    if [[ $sdk == /* && -r "$sdk/export.sh" && -x "$sdk/tools/idf.py" ]]; then
      export PATH="$PATH:$desktop/hardware"
    fi
    export CETHIAH_WHISPER_BIN="$desktop/voice/transcribe"
    export CETHIAH_WHISPER_MODEL="${CETHIAH_WHISPER_MODEL:-$desktop/voice/small.en.bin}"
    export CETHIAH_WHISPER_PREVIEW_MODEL="$desktop/voice/tiny.en.bin"
    # The companion pins its own window through Hyprland when it opens.
    exec "$desktop/cethiah-desktop" "$@" ;;
  *) exec "$root/cli/opencode-cli" "$@" ;;
esac
EOF
} > "$stage/launch"
chmod 755 "$stage/launch"
trap - EXIT
if [[ $mode == --stage-update ]]; then
  printf '%s\n' "$stage"
  exit 0
fi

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
