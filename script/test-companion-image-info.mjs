import assert from "node:assert/strict";
import { inspectImage } from "./companion-image-info.mjs";

function webpVp8x(width, height, alpha) {
  const bytes = new Uint8Array(30);
  const writeAscii = (value, offset) => [...value].forEach((char, index) => bytes[offset + index] = char.charCodeAt(0));
  writeAscii("RIFF", 0);
  new DataView(bytes.buffer).setUint32(4, 22, true);
  writeAscii("WEBP", 8);
  writeAscii("VP8X", 12);
  new DataView(bytes.buffer).setUint32(16, 10, true);
  bytes[20] = alpha ? 0x10 : 0;
  bytes[24] = (width - 1) & 255;
  bytes[25] = ((width - 1) >> 8) & 255;
  bytes[26] = ((width - 1) >> 16) & 255;
  bytes[27] = (height - 1) & 255;
  bytes[28] = ((height - 1) >> 8) & 255;
  bytes[29] = ((height - 1) >> 16) & 255;
  return bytes;
}

function webpVp8l(width, height, alpha) {
  const bytes = new Uint8Array(25);
  const writeAscii = (value, offset) => [...value].forEach((char, index) => bytes[offset + index] = char.charCodeAt(0));
  writeAscii("RIFF", 0);
  new DataView(bytes.buffer).setUint32(4, 17, true);
  writeAscii("WEBP", 8);
  writeAscii("VP8L", 12);
  new DataView(bytes.buffer).setUint32(16, 5, true);
  bytes[20] = 0x2f;
  const bits = (width - 1) | ((height - 1) << 14) | (alpha ? (1 << 28) : 0);
  new DataView(bytes.buffer).setUint32(21, bits >>> 0, true);
  return bytes;
}

const png = new Uint8Array(33);
png.set([137, 80, 78, 71, 13, 10, 26, 10]);
new DataView(png.buffer).setUint32(16, 64, false);
new DataView(png.buffer).setUint32(20, 32, false);
png[25] = 6;
assert.deepEqual(inspectImage(png), { format: "png", width: 64, height: 32, hasAlpha: true });
assert.deepEqual(inspectImage(webpVp8x(124, 136, true)), { format: "webp", width: 124, height: 136, hasAlpha: true });
assert.deepEqual(inspectImage(webpVp8x(124, 136, false)), { format: "webp", width: 124, height: 136, hasAlpha: false });
assert.deepEqual(inspectImage(webpVp8l(384, 512, true)), { format: "webp", width: 384, height: 512, hasAlpha: true });
assert.throws(() => inspectImage(new Uint8Array([1, 2, 3])), /unsupported image format/);
console.log("[companion-image-info] PNG/WebP dimensions and alpha metadata checks passed.");
