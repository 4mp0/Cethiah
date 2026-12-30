#!/usr/bin/env bash
# The desktop supplies absolute model paths. Keep previews and custom models intact.
set -eu
ulimit -c 0
cd -- "$(dirname -- "$0")"
mode=accurate
if [[ ${CETHIAH_ISOLATED_PROFILE:-} == 1 && ${XDG_CONFIG_HOME:-} == /* ]]; then
  pref=$XDG_CONFIG_HOME/cethiah-dictation-mode
  if [[ ${CETHIAH_WHISPER_MODEL:-$PWD/small.en.bin} != "$PWD/small.en.bin" ]]; then
    mode=custom
  elif [[ -f $pref && ! -L $pref && -r $pref && $(<"$pref") == fast ]]; then
    mode=fast
  fi
fi
if [[ ${1:-} == --cethiah-mode ]]; then
  [[ -n ${pref:-} && $# -le 2 ]] || exit 2
  if [[ $# == 2 ]]; then
    [[ $mode != custom && ( $2 == accurate || $2 == fast ) ]] || exit 2
    umask 077
    temp=$(mktemp "$pref.XXXXXXXX")
    printf '%s\n' "$2" > "$temp"
    mv -Tf -- "$temp" "$pref"
    mode=$2
  fi
  printf '%s\n' "$mode"
  exit 0
fi
args=("$@")
if [[ $mode == fast ]]; then
  for ((i=1; i<${#args[@]}; i++)); do
    if [[ ${args[i-1]} == -m && ${args[i]} == "$PWD/small.en.bin" ]]; then
      args[i]="$PWD/tiny.en.bin"
      break
    fi
  done
fi
export LD_LIBRARY_PATH="$PWD/usr/lib"
export GGML_BACKEND_PATH="$PWD/usr/lib/ggml/libggml-cpu-x64.so"
exec "$PWD/usr/bin/whisper-cli" "${args[@]}"
