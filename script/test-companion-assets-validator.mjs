import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(root, "packages/desktop/plugins/cethiah-companion/character");
const temporary = await mkdtemp(path.join(os.tmpdir(), "cethiah-assets-"));
const characterRoot = path.join(temporary, "character");
const manifestPath = path.join(characterRoot, "manifest.json");
const validatorPath = path.join(root, "script/validate-companion-assets.mjs");

function validate() {
  return spawnSync(process.execPath, [validatorPath], {
    encoding: "utf8",
    env: { ...process.env, CETHIAH_COMPANION_CHARACTER_ROOT: characterRoot },
  });
}

try {
  await cp(source, characterRoot, { recursive: true });
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  manifest.states.testSixty = {
    kind: "sprite",
    loop: true,
    fps: 60,
    frames: Array.from({ length: 60 }, () => manifest.states.idle.frames[0]),
    required: false,
  };
  await writeFile(manifestPath, JSON.stringify(manifest));
  const allowed = validate();
  assert.equal(allowed.status, 0, allowed.stderr || allowed.stdout);

  manifest.states.testSixty.frames.push(manifest.states.idle.frames[0]);
  await writeFile(manifestPath, JSON.stringify(manifest));
  const rejectedFrames = validate();
  assert.notEqual(rejectedFrames.status, 0, "61 loose frames must fail validation");
  assert.match(rejectedFrames.stderr, /testSixty may contain at most 60 animation frames/);

  manifest.states.testSixty = {
    kind: "sprite",
    loop: true,
    fps: 60,
    sheet: { image: "sprites/states/expressions.webp", frameWidth: 93, frameHeight: 102, columns: 6, count: 61 },
    required: false,
  };
  await writeFile(manifestPath, JSON.stringify(manifest));
  const rejectedSheet = validate();
  assert.notEqual(rejectedSheet.status, 0, "61 atlas cells must fail validation");
  assert.match(rejectedSheet.stderr, /testSixty may contain at most 60 animation frames/);
} finally {
  await rm(temporary, { recursive: true, force: true });
}

console.log("[companion-assets-validator] 60-frame sequences pass; 61 loose frames and atlas cells fail.");
