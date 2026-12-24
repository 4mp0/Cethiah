#!/usr/bin/env bash
# Build the native Linux desktop and its matching local CLI sidecar, not Rune Web.
set -euo pipefail
cd -- "$(dirname -- "$0")/.."
[[ $(uname -sm) == "Linux x86_64" ]] || { echo "Linux x86_64 required" >&2; exit 1; }
if ! command -v bun >/dev/null; then
  export PATH="$HOME/.local/share/cethiah/tools/1.4.4:$PATH"
fi
[[ $(bun --version) == 1.4.4 ]] || { echo "Bun 1.4.4 required" >&2; exit 1; }
command -v rg >/dev/null || { echo "Install ripgrep first" >&2; exit 1; }
case "${1:-all}" in
  all|--cli-only|--desktop-only) ;;
  *) echo 'Usage: ./script/build-cethiah.sh [--cli-only|--desktop-only]' >&2; exit 2 ;;
esac
if [[ ${1:-} != --desktop-only ]]; then
  ./script/cethiah-preflight.sh
  HUSKY=0 bun install --frozen-lockfile --ignore-scripts
  # Keep the package version for provider compatibility, but match the desktop's
  # local registration and port. The latest channel belongs to upstream OpenCode.
  version=$(bun -p 'require("./packages/cli/package.json").version')
  (cd packages/cli && OPENCODE_CHANNEL=local OPENCODE_VERSION="$version" bun run build --single --skip-web-ui --skip-install --skip-ripgrep)
fi
if [[ ${1:-} != --cli-only ]]; then
  cd packages/desktop
  export OPENCODE_RUNE_BUILD_CHANNEL=local OPENCODE_RUNE_BUNDLE_ID=ai.cethiah.desktop
  export OPENCODE_RUNE_WINDOW_TITLE=Cethiah OPENCODE_RUNE_URL_SCHEME=cethiah
  export CARGO_INCREMENTAL=0
  cargo build --locked -j 1 --profile dev-fast --no-default-features --features embed-plugins,knobs -p opencode-desktop
fi
