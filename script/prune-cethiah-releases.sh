#!/usr/bin/env bash
# Linux user installs only. Preview by default. Never traverse the profile.
set -euo pipefail
case ${1:-} in
  ""|--apply) ;;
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
for name in cli desktop; do
  [[ -L $root/$name ]] || continue
  active=$(realpath -e -- "$root/$name")
  [[ ${active%/*} == "$releases" ]] || exit 1
  keep["$active"]=1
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
  keep["$releases/${relative%%/*}"]=1
done
count=0
for build in "$releases"/*; do
  [[ -d $build && ! -L $build && -O $build && ! -v 'keep[$build]' ]] || continue
  [[ ${build##*/} =~ ^[0-9]+\.[0-9]+\.[0-9]+[[:alnum:]_.-]*\.[[:alnum:]]+$ ]] || continue
  [[ -f $build/opencode-cli.version && -x $build/opencode-cli && -x $build/launch ]] || continue
  # Ignore unrecognised directories and files, including local custom backups.
  known=true
  for part in "$build"/* "$build"/.[!.]*; do
    [[ -e $part || -L $part ]] || continue
    case ${part##*/} in
      launch|opencode-cli|opencode-cli.version|cethiah-desktop|cethiah.desktop|cethiah.svg|plugins|voice|hardware) ;;
      previous-*) if [[ ! -L $part ]]; then known=false; fi ;;
      *) known=false ;;
    esac
  done
  [[ $known == true ]] || continue
  du -sh -- "$build"
  if [[ ${1:-} == --apply ]]; then rm -rf --one-file-system -- "$build"; fi
  ((count+=1))
done
if [[ ${1:-} == --apply ]]; then
  echo "Removed $count older releases."
else
  echo "Preview only. $count older releases eligible. Run with --apply to remove them."
fi
