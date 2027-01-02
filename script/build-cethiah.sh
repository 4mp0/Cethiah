#!/usr/bin/env bash
# Build the native Linux desktop and its matching local CLI sidecar, not Rune Web.
set -euo pipefail
started_at=$SECONDS
stage=setup
report_build_exit() {
  local status=$?
  if (( status == 0 )); then
    printf 'Cethiah build finished in %ss\n' "$((SECONDS - started_at))"
  else
    printf 'Cethiah build failed during %s after %ss (exit %s)\n' "$stage" "$((SECONDS - started_at))" "$status" >&2
  fi
}
trap report_build_exit EXIT
build_stage() {
  stage=$1
  printf '\n[%ss] %s\n' "$((SECONDS - started_at))" "$stage"
}
cd -- "$(dirname -- "$0")/.."
[[ $(uname -sm) == "Linux x86_64" ]] || { echo "Linux x86_64 required" >&2; exit 1; }
case "${1:-all}" in
  all|--cli-only|--desktop-only|--browser-only) ;;
  *) echo 'Usage: ./script/build-cethiah.sh [--cli-only|--desktop-only|--browser-only]' >&2; exit 2 ;;
esac
if [[ ${1:-} != --cli-only ]] && ! command -v cargo >/dev/null; then
  echo 'Cargo is required for the Linux browser engine. Install rustup and make sure cargo is on PATH. See README.md (Linux x86-64).' >&2
  exit 1
fi
# Leave foreground apps responsive on smaller laptops. Scope scheduling to
# the build subprocesses so neither the user shell nor the installed app changes.
priority=()
if [[ -r /proc/meminfo ]] && read -r field kib unit < /proc/meminfo &&
   [[ $field == MemTotal: && $unit == kB && $kib =~ ^[0-9]+$ ]] && (( kib <= 8 * 1024 * 1024 )); then
  if command -v nice >/dev/null; then priority+=(nice -n 12); fi
  if command -v ionice >/dev/null; then priority+=(ionice -t -c 3); fi
  if (( ${#priority[@]} )); then printf 'Low-priority build (%s MiB RAM)\n' "$((kib / 1024))"; fi
fi
if [[ ${1:-} != --browser-only ]]; then
  if ! command -v bun >/dev/null; then
    export PATH="$HOME/.local/share/cethiah/tools/1.4.4:$PATH"
  fi
  [[ $(bun --version) == 1.4.4 ]] || { echo "Bun 1.4.4 required" >&2; exit 1; }
  command -v rg >/dev/null || { echo "Install ripgrep first" >&2; exit 1; }
fi
if [[ ${1:-all} == all || ${1:-} == --cli-only ]]; then
  build_stage 'Workspace dependencies'
  HUSKY=0 "${priority[@]}" bun install --frozen-lockfile --ignore-scripts
  build_stage 'CLI preflight'
  "${priority[@]}" ./script/cethiah-preflight.sh
  # Keep the package version for provider compatibility, but match the desktop's
  # local registration and port. The latest channel belongs to upstream OpenCode.
  version=$(bun -p 'require("./packages/cli/package.json").version')
  build_stage 'CLI compilation'
  (cd packages/cli && OPENCODE_CHANNEL=local OPENCODE_VERSION="$version" "${priority[@]}" bun run build --single --skip-web-ui --skip-install --skip-ripgrep)
fi
if [[ ${1:-} != --cli-only ]]; then
  cd packages/desktop
  build_stage 'Linux browser engine (one Cargo job)'
  CEF_PATH="$PWD/target/cethiah-cef" "${priority[@]}" cargo build --manifest-path apps/browser-engine/Cargo.toml \
    --target-dir target/browser-engine --release --locked --bins --jobs 1
  [[ ${1:-} != --browser-only ]] || exit 0
  build_stage 'Desktop compilation (one Cargo job)'
  export OPENCODE_RUNE_BUILD_CHANNEL=local OPENCODE_RUNE_BUNDLE_ID=ai.cethiah.desktop
  export OPENCODE_RUNE_WINDOW_TITLE=Cethiah OPENCODE_RUNE_URL_SCHEME=cethiah
  export CARGO_INCREMENTAL=0
  "${priority[@]}" cargo build --locked -j 1 --profile dev-fast --no-default-features --features embed-plugins,knobs -p opencode-desktop \
    --config 'profile.dev-fast.package.rune-runtime.opt-level=0'
fi
