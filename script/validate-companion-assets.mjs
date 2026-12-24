#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { inspectImage } from "./companion-image-info.mjs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const characterRoot = path.join(root, "packages/desktop/plugins/cethiah-companion/character");
const manifestPath = path.join(characterRoot, "manifest.json");
const errors = [];

function fail(message) {
  errors.push(message);
}

let manifest;
try {
  manifest = JSON.parse(await readFile(manifestPath, "utf8"));
} catch (error) {
  console.error(`[companion-assets] Cannot read manifest: ${error.message}`);
  process.exit(1);
}

const visual = manifest.character?.visualBrief;
if (manifest.schemaVersion !== 1) fail("schemaVersion must be 1");
if (manifest.character?.id !== "cethiah") fail("character.id must be cethiah");
if (!/Kaguya Shinomiya/.test(visual?.primaryReference ?? "")) fail("primaryReference must retain Kaguya Shinomiya");
if (!/morena|tan/i.test(visual?.complexion ?? "")) fail("complexion must retain the morena/tan Filipina brief");
if (visual?.hair?.base !== "black" || visual?.hair?.accent !== "blonde") {
  fail("hair must be predominantly black with blonde accents");
}
if (manifest.renderer?.mode !== "hybrid") fail("renderer.mode must remain hybrid");
if (manifest.character?.assetPolicy?.fallback !== "omit-character") {
  fail("assetPolicy.fallback must omit the character instead of substituting an unrelated mascot");
}

const states = manifest.states ?? {};
if (!Array.isArray(states.idle?.frames) || states.idle.frames.length === 0) {
  fail("required idle state has no frames; add approved artwork before enabling the asset renderer");
}

for (const [stateName, state] of Object.entries(states)) {
  if (!Array.isArray(state.frames)) {
    fail(`states.${stateName}.frames must be an array`);
    continue;
  }
  if (!Number.isFinite(state.fps) || state.fps <= 0) fail(`states.${stateName}.fps must be positive`);
  let stateDimensions = null;
  for (const frame of state.frames) {
    if (typeof frame !== "string" || !frame.trim()) {
      fail(`states.${stateName} contains an invalid frame path`);
      continue;
    }
    if (path.isAbsolute(frame) || frame.split(/[\\\\/]/).includes("..")) {
      fail(`states.${stateName} frame path must stay inside character/: ${frame}`);
      continue;
    }
    try {
      const bytes = await readFile(path.join(characterRoot, frame));
      const info = inspectImage(bytes);
      if (!info.hasAlpha) fail(`states.${stateName} frame has no alpha transparency: ${frame}`);
      if (stateDimensions && (info.width !== stateDimensions.width || info.height !== stateDimensions.height)) {
        fail(`states.${stateName} frames must share canvas dimensions (${frame}: ${info.width}x${info.height}, expected ${stateDimensions.width}x${stateDimensions.height})`);
      } else if (!stateDimensions) {
        stateDimensions = { width: info.width, height: info.height };
      }
    } catch (error) {
      fail(`states.${stateName} has an invalid or unreadable image ${frame}: ${error.message}`);
    }
  }
}

if (errors.length) {
  console.error("[companion-assets] Validation failed:");
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log("[companion-assets] Manifest identity and referenced assets are valid.");
