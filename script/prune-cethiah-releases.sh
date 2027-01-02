#!/usr/bin/env bash
# Linux user installs only. Preview by default. Never traverse the profile.
set -euo pipefail
case $#:${1:-} in
  0:|1:--apply) ;;
  *) echo 'Usage: ./script/prune-cethiah-releases.sh [--apply]' >&2; exit 2 ;;
esac
[[ $(uname -s) == Linux && -d /proc/self ]] || exit 1
root=${XDG_DATA_HOME:-$HOME/.local/share}/cethiah
releases=$root/releases
[[ $root == /* && -d $releases && ! -L $releases && -O $releases ]] || {
  echo 'Expected a user-owned Cethiah releases directory.' >&2
  exit 1
}
releases=$(realpath -e -- "$releases")
declare -A keep=()
declare -A current=()
for name in cli desktop; do
  [[ -L $root/$name ]] || continue
  active=$(realpath -e -- "$root/$name")
  [[ ${active%/*} == "$releases" ]] || exit 1
  keep["$active"]=1
  current["$active"]=1
  for link in "$active"/previous-{desktop,cli}; do
    if [[ -L $link ]]; then keep["$(realpath -m -- "$link")"]=1; fi
  done
done
[[ ${#keep[@]} -gt 0 ]] || { echo 'No current release identified.' >&2; exit 1; }
# Include desktop, CLI, sidecar and transcription binaries from older installs.
for proc in /proc/[0-9]*/exe; do
  exe=$(readlink -- "$proc" 2>/dev/null) || continue
  [[ $exe == "$releases"/* ]] || continue
  relative=${exe#"$releases"/}
  running=$releases/${relative%%/*}
  if [[ ! -v 'current[$running]' ]]; then
    printf 'Keeping older build in use: %s (PID %s)\n' "$relative" "$(basename "${proc%/exe}")"
  fi
  keep["$running"]=1
done
count=0
bytes=0
shopt -s dotglob nullglob
for build in "$releases"/*; do
  [[ -d $build && ! -L $build && -O $build && ! -v 'keep[$build]' ]] || continue
  [[ ${build##*/} =~ ^[0-9]+\.[0-9]+\.[0-9]+[[:alnum:]_.-]*\.[[:alnum:]]+$ ]] || continue
  [[ -f $build/opencode-cli.version && -x $build/opencode-cli && -x $build/launch ]] || continue
  # Ignore unrecognised directories and files, including local custom backups.
  known=true
  for part in "$build"/*; do
    case ${part##*/} in
      launch|update.py|release-version|started|rollback|opencode-cli|opencode-cli.version|cethiah-desktop|cethiah.desktop|cethiah.svg|plugins|voice|hardware|browser) ;;
      previous-*) if [[ ! -L $part ]]; then known=false; fi ;;
      *) known=false ;;
    esac
  done
  [[ $known == true ]] || continue
  # Plugin-only releases share binaries and models. Count only exclusive blocks
  # so a retained release's payload is never advertised as reclaimable.
  size=$(find "$build" -xdev \( -type d -o -links 1 \) -printf '%b\n' |
    awk '{ blocks += $1 } END { printf "%.0f", blocks * 512 }')
  bytes=$((bytes + size))
  printf '%8s  %s\n' "$(numfmt --to=iec-i --suffix=B "$size")" "$build"
  if [[ ${1:-} == --apply ]]; then rm -rf --one-file-system -- "$build"; fi
  ((count+=1))
done
printf 'Eligible builds: %d. Estimated exclusive disk usage: %s\n' "$count" "$(numfmt --to=iec-i --suffix=B "$bytes")"
if [[ ${1:-} == --apply ]]; then
  echo "Removed $count older releases."
else
  echo "Preview only. Run with --apply to remove them."
fi
