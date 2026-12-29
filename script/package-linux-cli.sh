#!/usr/bin/env bash
# Package only this checkout's local-channel CLI, launcher and defaults.
set -euo pipefail
cd -- "$(dirname -- "$0")/.."
[[ $(uname -sm) == "Linux x86_64" ]] || { echo "Linux x86_64 required" >&2; exit 1; }
cli=packages/cli/dist/cli-linux-x64/bin/opencode
version=$(node -p 'require("./packages/cli/package.json").version')
profile=$(mktemp -d)
trap 'rm -rf -- "$profile"' EXIT
export HOME="$profile" CETHIAH_ISOLATED_PROFILE=1 OPENCODE_DISABLE_AUTOUPDATE=1
export XDG_DATA_HOME="$profile/data" XDG_CONFIG_HOME="$profile/config" XDG_CACHE_HOME="$profile/cache" XDG_STATE_HOME="$profile/state"
[[ $("$cli" --version) == "cethiah v$version" ]] || { echo 'Expected a matching Cethiah CLI' >&2; exit 1; }
mkdir -p artifacts/linux
archive=cethiah-linux-x64.tar.gz
tar -c -f - "$cli" install.sh script/cethiah-agents/*.md LICENSE | gzip -1 > "artifacts/linux/$archive"
cd artifacts/linux
sha256sum "$archive" > "$archive.sha256"
cat "$archive.sha256"
