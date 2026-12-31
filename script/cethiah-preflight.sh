#!/usr/bin/env bash
# Automated Cethiah preflight checks. Run before finalizing code changes or a build.
set -euo pipefail
cd -- "$(dirname -- "$0")/.."
if ! command -v bun >/dev/null; then
  export PATH="$HOME/.local/share/cethiah/tools/1.4.4:$PATH"
fi
[[ $(bun --version) == 1.4.4 ]] || { echo "Bun 1.4.4 required" >&2; exit 1; }

# Companion identity/assets and pure state-machine regression checks.
bun script/test-companion-image-info.mjs
bun script/validate-companion-assets.mjs
bun script/test-companion-assets-validator.mjs
bun script/test-companion-controller.mjs
bun script/test-companion-sprite-player.mjs
bun script/test-wsl-install.mjs

git diff --check
bash -n script/install-cethiah-browser.sh
bash -n script/package-linux-desktop.sh
for file in install.sh install script/install-voice.sh script/cethiah-transcribe.sh script/build-cethiah.sh script/install-cethiah-plugins.sh script/prune-cethiah-releases.sh; do
  bash -n "$file"
done

# Settings profile import/export and secret filtering.
cd packages/cli
bun run test test/profile.test.ts

# Recovery, specialist permissions, and command registration are the riskiest Cethiah changes.
cd ../core
bun typecheck
bun run test ./test/memory/learn.test.ts ./test/memory/store.test.ts ./test/plugin/cethiah-memory.test.ts ./test/plugin/home-memory.test.ts ./test/session-model-request-hooks.test.ts ./test/session-model-request.test.ts
bun run test ./test/cethiah-pipeline.test.ts ./test/flag.test.ts
bun run test ./test/codemode-agents-e2e.test.ts -t "pipeline runs"
bun run test ./test/model-routing.test.ts ./test/model-cooldown.test.ts ./test/session-runner-retry.test.ts ./test/agent.test.ts ./test/plugin.test.ts ./test/command.test.ts ./test/speech-companion.test.ts
