#!/usr/bin/env bash
# Stage the stock Linux CEF runtime and the two programs compiled against it.
set -euo pipefail
umask 077
dest=${1:?Expected a new browser staging directory}
bin=packages/desktop/target/browser-engine/release
if [[ ! -x $bin/opencode-browser-engine || ! -x $bin/opencode-browser-engine-helper ]]; then
  echo 'Missing browser binaries. Run ./script/build-cethiah.sh --browser-only first.' >&2
  exit 1
fi
cef=$("$bin/opencode-browser-engine" --print-cef-dir)
[[ -d $cef/locales && -f $cef/libcef.so ]] || { echo 'Missing CEF runtime. Rebuild the browser.' >&2; exit 1; }
mkdir -m700 "$dest"
install -m700 "$bin"/{opencode-browser-engine,opencode-browser-engine-helper} "$dest/"
install -m600 "$cef"/{chrome_100_percent.pak,chrome_200_percent.pak,icudtl.dat,resources.pak,v8_context_snapshot.bin,CREDITS.html,libvulkan.so.1} "$dest/"
cp -R "$cef/locales" "$dest/"
strip --strip-unneeded -o "$dest/libcef.so" "$cef/libcef.so"
# The stock CEF extractor keeps the license in the original verified archive.
if [[ -f $cef/LICENSE.txt ]]; then
  install -m600 "$cef/LICENSE.txt" "$dest/"
else
  archive=$(sed -n 's/.*"name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$cef/archive.json")
  [[ $archive == cef_binary_*_linux64_minimal.tar.bz2 && $archive != */* ]]
  bsdtar --fast-read -xOf "$(dirname "$cef")/$archive" "${archive%.tar.bz2}/LICENSE.txt" > "$dest/LICENSE.txt"
fi
[[ -s $dest/LICENSE.txt ]]
"$dest/opencode-browser-engine" --print-cef-dir >/dev/null
