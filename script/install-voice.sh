#!/usr/bin/env bash
# User-local Arch Linux x86_64 runtime. No package manager changes or microphone access.
set -euo pipefail
umask 077
dest=${1:?Expected an empty staging directory}
cache=${XDG_CACHE_HOME:-$HOME/.cache}/cethiah/speech
mkdir -p "$dest" "$cache"
for dep in curl sha256sum bsdtar pw-record; do
  command -v "$dep" >/dev/null || { echo "Offline voice requires $dep" >&2; exit 1; }
done

fetch() {
  local name=$1 sha=$2 url=$3
  if ! echo "$sha  $cache/$name" | sha256sum --status -c - 2>/dev/null; then
    local part
    part=$(mktemp "$cache/partial.XXXXXXXX")
    curl -fsSL --proto '=https' --proto-redir '=https' --retry 2 --connect-timeout 20 --max-time 300 "$url" -o "$part"
    echo "$sha  $part" | sha256sum -c -
    mv -fT "$part" "$cache/$name"
  fi
}

ggml=ggml-1.2.0-3-x86_64.pkg.tar.zst
engine=whisper-cpp-1.9.5-2-x86_64.pkg.tar.zst
fetch "$ggml" 6752abf586d4342eaa2623a02aa43b5e34fe740be799c90aa4fc3d823a76badb \
  "https://archive.archlinux.org/packages/g/ggml/$ggml"
fetch "$engine" 52f0fc761a913d89418eebee0784eaac73569207f31597ae910cab2489b069af \
  "https://archive.archlinux.org/packages/w/whisper-cpp/$engine"
fetch tiny.en.bin c77c5766f1cef09b6b7d47f21b546cbddd4157886b3b5d6d4f709e91e66c7c2b \
  https://huggingface.co/ggerganov/whisper.cpp/resolve/f281eb45af861ab5e5297d23694b7d46e090c02c/ggml-tiny.en-q5_1.bin
fetch small.en.bin bfdff4894dcb76bbf647d56263ea2a96645423f1669176f4844a1bf8e478ad30 \
  https://huggingface.co/ggerganov/whisper.cpp/resolve/f281eb45af861ab5e5297d23694b7d46e090c02c/ggml-small.en-q5_1.bin
fetch LICENSE-whisper b5d65a59060e68c4ff940e1eddfa6f94b2d68fdf58ed7f4dd57721c997e35e9d \
  https://raw.githubusercontent.com/openai/whisper/v20250625/LICENSE
bsdtar xf "$cache/$ggml" -C "$dest" 'usr/lib/libggml*.so*' usr/lib/ggml/libggml-cpu-x64.so usr/share/licenses
bsdtar xf "$cache/$engine" -C "$dest" usr/bin/whisper-cli 'usr/lib/libwhisper.so*' usr/share/licenses
install -m600 "$cache/tiny.en.bin" "$cache/small.en.bin" "$cache/LICENSE-whisper" "$dest/"

# Only the child gets these libraries. Do not search the active project for CPU plugins.
cat > "$dest/transcribe" <<'EOF'
#!/usr/bin/env bash
set -eu
ulimit -c 0
cd -- "$(dirname -- "$0")"
export LD_LIBRARY_PATH="$PWD/usr/lib"
export GGML_BACKEND_PATH="$PWD/usr/lib/ggml/libggml-cpu-x64.so"
exec "$PWD/usr/bin/whisper-cli" "$@"
EOF
chmod 700 "$dest/transcribe"
"$dest/transcribe" --version
