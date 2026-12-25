#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { inspectImage } from "./companion-image-info.mjs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const characterRoot = process.env.CETHIAH_COMPANION_CHARACTER_ROOT || path.join(root, "packages/desktop/plugins/cethiah-companion/character");
const manifestPath = path.join(characterRoot, "manifest.json");
const MAX_FRAMES_PER_STATE = 60;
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
  if (!Number.isFinite(state.fps) || state.fps <= 0) fail(`states.${stateName}.fps must be positive`);
  if (Array.isArray(state.frames)) {
    if (state.frames.length > MAX_FRAMES_PER_STATE) {
      fail(`states.${stateName} may contain at most ${MAX_FRAMES_PER_STATE} animation frames`);
      continue;
    }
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
    continue;
  }

  const sheet = state.sheet;
  if (!sheet || typeof sheet.image !== "string" || !sheet.image.trim()) {
    fail(`states.${stateName} must define frames or a sprite sheet`);
    continue;
  }
  if (path.isAbsolute(sheet.image) || sheet.image.split(/[\\\\/]/).includes("..")) {
    fail(`states.${stateName} sheet path must stay inside character/: ${sheet.image}`);
    continue;
  }

  const dimensions = [sheet.frameWidth, sheet.frameHeight, sheet.columns, sheet.count];
  if (dimensions.some((value) => !Number.isSafeInteger(value) || value <= 0)) {
    fail(`states.${stateName} sheet frame dimensions, columns, and count must be positive integers`);
    continue;
  }
  if (sheet.count > MAX_FRAMES_PER_STATE) {
    fail(`states.${stateName} may contain at most ${MAX_FRAMES_PER_STATE} animation frames`);
    continue;
  }
  const startFrame = sheet.startFrame ?? 0;
  if (!Number.isSafeInteger(startFrame) || startFrame < 0) {
    fail(`states.${stateName} sheet startFrame must be a non-negative integer`);
    continue;
  }

  try {
    const bytes = await readFile(path.join(characterRoot, sheet.image));
    const info = inspectImage(bytes);
    const width = sheet.sheetWidth ?? info.width;
    const height = sheet.sheetHeight ?? info.height;
    if (!info.hasAlpha) fail(`states.${stateName} sheet has no alpha transparency: ${sheet.image}`);
    if (!Number.isSafeInteger(width) || width <= 0 || width > info.width) {
      fail(`states.${stateName} sheetWidth must fit the image: ${sheet.image}`);
      continue;
    }
    if (!Number.isSafeInteger(height) || height <= 0 || height > info.height) {
      fail(`states.${stateName} sheetHeight must fit the image: ${sheet.image}`);
      continue;
    }
    const rows = Math.floor(height / sheet.frameHeight);
    if (sheet.columns > Math.floor(width / sheet.frameWidth) || startFrame + sheet.count > sheet.columns * rows) {
      fail(`states.${stateName} sheet frame range exceeds image bounds: ${sheet.image}`);
    }
  } catch (error) {
    fail(`states.${stateName} has an invalid or unreadable sheet ${sheet.image}: ${error.message}`);
  }
}

if (errors.length) {
  console.error("[companion-assets] Validation failed:");
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log("[companion-assets] Manifest identity and referenced assets are valid.");
