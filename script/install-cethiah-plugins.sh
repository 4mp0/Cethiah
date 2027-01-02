#!/usr/bin/env bash
# Refresh only the on-disk plugins of a local Linux desktop build.
set -euo pipefail
umask 077
cd -- "$(dirname -- "$0")/.."
[[ $# == 0 && $(uname -s) == Linux ]] || { echo 'Usage on Linux: ./script/install-cethiah-plugins.sh' >&2; exit 2; }
root=${XDG_DATA_HOME:-$HOME/.local/share}/cethiah
plugins=packages/desktop/plugins
[[ $root == /* && -L $root/desktop && -d $root/releases && ! -L $root/releases && -O $root/releases ]] || {
  echo 'Install the Linux desktop with ./install.sh first.' >&2
  exit 1
}
releases=$(realpath -e -- "$root/releases")
active=$(realpath -e -- "$root/desktop")
[[ ${active%/*} == "$releases" && -O $active && -x $active/cethiah-desktop && -x $active/launch &&
   -x $active/opencode-cli && -d $active/plugins && -x $active/voice/transcribe ]] || {
  echo 'Expected a complete managed desktop release. Run ./install.sh.' >&2
  exit 1
}
version=$(<"$active/opencode-cli.version")
[[ $version =~ ^[0-9]+\.[0-9]+\.[0-9]+[[:alnum:]_.-]*$ ]] || exit 1
if diff -qr --no-dereference -- "$plugins" "$active/plugins" >/dev/null; then
  echo 'Installed desktop plugins already match this checkout.'
  exit 0
else
  result=$?
  if ((result != 1)); then exit "$result"; fi
fi

stage=$(mktemp -d "$releases/$version.XXXXXXXX")
# Only link installed payloads. Never link mutable checkout files into a release.
cp -al -- "$active"/{cethiah-desktop,opencode-cli,voice} "$stage/"
if [[ -d $active/browser ]]; then cp -al -- "$active/browser" "$stage/"; fi
cp -a -- "$active"/{opencode-cli.version,cethiah.desktop,cethiah.svg,hardware,launch} "$stage/"
if [[ -f $active/update.py ]]; then
  cp -a -- "$active"/{update.py,release-version} "$stage/"
fi
cp -R -- "$plugins" "$stage/plugins"
diff -qr --no-dereference -- "$plugins" "$stage/plugins"
ln -s -- "$active" "$stage/previous-desktop"
ln -s -- "$stage" "$stage/next-desktop"
mv -Tf -- "$stage/next-desktop" "$root/desktop"
printf 'Installed plugins in %s. Reopen Cethiah to load them.\n' "$stage"
