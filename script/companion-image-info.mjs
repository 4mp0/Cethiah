const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

function ascii(bytes, offset, length) {
  return String.fromCharCode(...bytes.subarray(offset, offset + length));
}

function u24le(bytes, offset) {
  return bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16);
}

export function inspectImage(bytes) {
  if (!(bytes instanceof Uint8Array)) throw new TypeError("image bytes must be a Uint8Array");

  if (bytes.length >= 26 && PNG_SIGNATURE.every((value, index) => bytes[index] === value)) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const width = view.getUint32(16, false);
    const height = view.getUint32(20, false);
    const colorType = bytes[25];
    let hasAlpha = colorType === 4 || colorType === 6;
    let offset = 8;
    while (offset + 12 <= bytes.length) {
      const length = view.getUint32(offset, false);
      const type = ascii(bytes, offset + 4, 4);
      if (type === "tRNS") hasAlpha = true;
      if (type === "IEND" || offset + 12 + length > bytes.length) break;
      offset += 12 + length;
    }
    if (!width || !height) throw new Error("PNG has invalid dimensions");
    return { format: "png", width, height, hasAlpha };
  }

  if (bytes.length >= 20 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") {
    let width = null;
    let height = null;
    let hasAlpha = false;
    let offset = 12;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    while (offset + 8 <= bytes.length) {
      const type = ascii(bytes, offset, 4);
      const length = view.getUint32(offset + 4, true);
      const payload = offset + 8;
      if (payload + length > bytes.length) throw new Error(`WebP ${type} chunk is truncated`);
      if (type === "VP8X" && length >= 10) {
        hasAlpha ||= (bytes[payload] & 0x10) !== 0;
        width = u24le(bytes, payload + 4) + 1;
        height = u24le(bytes, payload + 7) + 1;
      } else if (type === "ALPH") {
        hasAlpha = true;
      } else if (type === "VP8L" && length >= 5 && bytes[payload] === 0x2f) {
        const bits = (bytes[payload + 1] | (bytes[payload + 2] << 8) |
          (bytes[payload + 3] << 16) | (bytes[payload + 4] << 24)) >>> 0;
        width = (bits & 0x3fff) + 1;
        height = ((bits >>> 14) & 0x3fff) + 1;
        hasAlpha ||= ((bits >>> 28) & 1) !== 0;
      } else if (type === "VP8 " && length >= 10 &&
        bytes[payload + 3] === 0x9d && bytes[payload + 4] === 0x01 && bytes[payload + 5] === 0x2a) {
        width = ((bytes[payload + 6] | (bytes[payload + 7] << 8)) & 0x3fff);
        height = ((bytes[payload + 8] | (bytes[payload + 9] << 8)) & 0x3fff);
      }
      offset = payload + length + (length & 1);
    }
    if (!width || !height) throw new Error("WebP has no supported image dimensions");
    return { format: "webp", width, height, hasAlpha };
  }

  throw new Error("unsupported image format; use PNG or WebP");
}
