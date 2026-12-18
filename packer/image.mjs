// @ts-check
// A screen's pictures, converted at pack time to the clock's own image layout, "C94I" (held to
// the firmware's constants by test/firmware.test.mjs). The
// clock never decodes a PNG, BMP or GIF: the Packer reads each here and writes it, under the
// author's own file name with ".c94i" after it (pack.mjs's packedName), as the panel draws it, one
// bit a pixel, lit or dark.
//
// Every pixel is laid on black first (fully transparent is black), then judged by its brightness,
// (299 R + 587 G + 114 B) / 1000 of its 8-bit channels (a 16-bit sample's top byte), rounded down.
// Lit is bright, since the panel lights a pixel amber on black. How a brightness becomes lit or dark
// is the manifest's choice for the file:
//   threshold  lit from 128 up
//   dither     the 8x8 Bayer matrix the clock dithers with (BAYER_8 below): lit where the
//              brightness is at least the matrix's value at the pixel times 4, plus 2
//   (none)     a picture of at most two brightnesses in all its frames keeps them apart exactly, the
//              brighter lit (just one: lit from 128 up); any other is threshold
//
// A GIF is played as a browser plays it: each frame laid over the last, its transparent pixels
// keeping what's under them, then disposed of (2 clears its area to black, 3 puts back what was
// there), and each delay under 20 ms shown as 100. One frame is a still. An animated PNG gives its
// first picture alone, with a warning: animation needs a GIF.
//
// Plain JavaScript with JSDoc types, so Node runs it with no build step; the docs build
// type-checks it. Nothing here touches the network or storage (test/offline.test.mjs).
import { ASSET_VERSION, IMAGE_HEAD_BYTES, IMAGE_MAGIC, MAX_ASSET_BYTES, MAX_IMAGE_FRAMES, MAX_IMAGE_SIDE, imageFileBytes } from "./assets.mjs";
import { PackError } from "./errors.mjs";
import { tenthsUp, words } from "./words.mjs";
import { crc32 } from "./zip.mjs";

export { IMAGE_MAGIC, MAX_ASSET_BYTES, MAX_IMAGE_FRAMES, MAX_IMAGE_SIDE } from "./assets.mjs";
export const IMAGE_VERSION = ASSET_VERSION;
export const IMAGE_MODES = Object.freeze(["threshold", "dither"]);
/** The clock's 8x8 Bayer matrix, row-major (held to the firmware's by test/firmware.test.mjs). */
export const BAYER_8 = Object.freeze([
  0, 48, 12, 60, 3, 51, 15, 63,
  32, 16, 44, 28, 35, 19, 47, 31,
  8, 56, 4, 52, 11, 59, 7, 55,
  40, 24, 36, 20, 43, 27, 39, 23,
  2, 50, 14, 62, 1, 49, 13, 61,
  34, 18, 46, 30, 33, 17, 45, 29,
  10, 58, 6, 54, 9, 57, 5, 53,
  42, 26, 38, 22, 41, 25, 37, 21,
]);
const THRESHOLD = 128;
/** A GIF delay shorter than this is shown as BROWSER_DELAY_MS, as browsers do. */
const SHORTEST_DELAY_MS = 20;
const BROWSER_DELAY_MS = 100;
const LONGEST_DELAY_MS = 0xffff;

/**
 * A picture as read: each frame one byte of brightness a pixel, already laid on black.
 * @typedef {{ luma: Uint8Array, ms: number }} Frame
 * @typedef {{ width: number, height: number, frames: Frame[], warnings: string[] }} Picture
 * @typedef {{ bytes: Uint8Array, width: number, height: number, frames: number, warnings: string[] }} Converted
 */

/**
 * Whether a bundle file of this name is one the Packer converts: .png .bmp .gif, any case.
 * @param {string} name
 */
export function isImageName(name) {
  return /\.(?:png|bmp|gif)$/i.test(name);
}

/**
 * Converts one picture to the clock's layout.
 * @param {string} name the file's name in the bundle, for what's said about it
 * @param {Uint8Array} bytes the PNG, BMP or GIF
 * @param {string | undefined} mode the manifest's choice for it: "threshold", "dither" or none
 * @returns {Promise<Converted>}
 */
export async function convertImage(name, bytes, mode) {
  if (mode !== undefined && !IMAGE_MODES.includes(mode)) {
    throw new PackError(words.image.badMode(name, mode, IMAGE_MODES));
  }
  const picture = await readPicture(name, bytes);
  const lit = litFrames(picture, mode);
  const out = imageFile(picture.width, picture.height, lit, picture.frames.length === 1 ? [0] : picture.frames.map((f) => f.ms));
  return { bytes: out, width: picture.width, height: picture.height, frames: picture.frames.length, warnings: picture.warnings };
}

/**
 * A PNG, BMP or GIF read to brightness, told by its first bytes whatever it's called. A PackError
 * naming the file for anything it can't be.
 * @param {string} name
 * @param {Uint8Array} bytes
 * @returns {Promise<Picture>}
 */
export async function readPicture(name, bytes) {
  if (startsWith(bytes, PNG_SIGNATURE)) return readPng(name, bytes);
  if (startsWith(bytes, [0x47, 0x49, 0x46, 0x38])) return readGif(name, bytes); // GIF8
  if (startsWith(bytes, [0x42, 0x4d])) return readBmp(name, bytes); // BM
  const kind = /\.(png|bmp|gif)$/i.exec(name)?.[1]?.toUpperCase();
  throw new PackError(words.image.notAPicture(name, kind));
}

// --- What every format shares ---------------------------------------------------------------------

/**
 * @param {Uint8Array} bytes
 * @param {readonly number[]} prefix
 */
function startsWith(bytes, prefix) {
  return bytes.byteLength >= prefix.length && prefix.every((b, i) => bytes[i] === b);
}

/**
 * A colour's brightness laid on black: its 8-bit channels weighted (299, 587, 114) / 1000, times
 * its alpha / 255, rounded down, in whole numbers so nothing is rounded twice.
 * @param {number} r
 * @param {number} g
 * @param {number} b
 * @param {number} a
 */
function lumaOf(r, g, b, a) {
  return Math.floor(((299 * r + 587 * g + 114 * b) * a) / 255000);
}

/**
 * @param {string} name
 * @param {string} kind
 * @param {string} why
 */
function notWhole(name, kind, why) {
  return new PackError(words.image.notWhole(name, kind, why));
}

/**
 * @param {string} name
 * @param {number} width
 * @param {number} height
 */
function checkSides(name, width, height) {
  if (width > MAX_IMAGE_SIDE) throw new PackError(words.image.tooWide(name, width, MAX_IMAGE_SIDE));
  if (height > MAX_IMAGE_SIDE) throw new PackError(words.image.tooTall(name, height, MAX_IMAGE_SIDE));
}

/**
 * @param {string} name
 * @param {number} width
 * @param {number} height
 * @param {number} frames
 */
function checkFileSize(name, width, height, frames) {
  const size = imageFileBytes(width, height, frames);
  if (size > MAX_ASSET_BYTES) {
    throw new PackError(words.image.tooBig(name, tenthsUp(size, 1024), MAX_ASSET_BYTES / 1024));
  }
}

/**
 * Each frame's pixels, lit (1) or dark (0), by the mode.
 * @param {Picture} picture
 * @param {string | undefined} mode
 */
function litFrames(picture, mode) {
  const { width } = picture;
  /** @type {(luma: number, x: number, y: number) => boolean} */
  let rule = (luma) => luma >= THRESHOLD;
  if (mode === "dither") {
    rule = (luma, x, y) => luma >= /** @type {number} */ (BAYER_8[((y & 7) << 3) | (x & 7)]) * 4 + 2;
  } else if (mode === undefined) {
    // Two colours kept apart exactly: whichever two they are, the brighter is lit.
    const seen = new Set();
    for (const frame of picture.frames) {
      for (const luma of frame.luma) {
        seen.add(luma);
        if (seen.size > 2) break;
      }
      if (seen.size > 2) break;
    }
    if (seen.size === 2) {
      const brighter = Math.max(...seen);
      rule = (luma) => luma === brighter;
    }
  }
  return picture.frames.map(({ luma }) => {
    const lit = new Uint8Array(luma.length);
    for (let i = 0; i < luma.length; i++) lit[i] = rule(/** @type {number} */ (luma[i]), i % width, Math.floor(i / width)) ? 1 : 0;
    return lit;
  });
}

/**
 * The C94I file: its head, each frame's time, then each frame's pages, a byte per column per 8
 * rows, low bit on top, every bit below the last row zero.
 * @param {number} width
 * @param {number} height
 * @param {Uint8Array[]} frames each pixel lit (1) or dark (0), row by row
 * @param {number[]} ms each frame's time: 0 for a still
 */
function imageFile(width, height, frames, ms) {
  const pages = Math.ceil(height / 8);
  const out = new Uint8Array(imageFileBytes(width, height, frames.length));
  const view = new DataView(out.buffer);
  for (let i = 0; i < 4; i++) out[i] = IMAGE_MAGIC.charCodeAt(i);
  out[4] = IMAGE_VERSION;
  out[5] = 0;
  view.setUint16(6, width, true);
  view.setUint16(8, height, true);
  view.setUint16(10, frames.length, true);
  ms.forEach((time, i) => view.setUint16(IMAGE_HEAD_BYTES + 2 * i, time, true));
  let at = IMAGE_HEAD_BYTES + 2 * frames.length;
  for (const lit of frames) {
    for (let page = 0; page < pages; page++) {
      for (let x = 0; x < width; x++) {
        let byte = 0;
        for (let bit = 0; bit < 8; bit++) {
          const y = page * 8 + bit;
          if (y < height && lit[y * width + x]) byte |= 1 << bit;
        }
        out[at++] = byte;
      }
    }
  }
  return out;
}

// --- PNG --------------------------------------------------------------------------------------------

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const PNG_KNOWN_CRITICAL = new Set(["IHDR", "PLTE", "IDAT", "IEND"]);
/** Each colour type's channels and the bit depths it may have. */
const PNG_TYPES = new Map([
  [0, { channels: 1, depths: [1, 2, 4, 8, 16] }],
  [2, { channels: 3, depths: [8, 16] }],
  [3, { channels: 1, depths: [1, 2, 4, 8] }],
  [4, { channels: 2, depths: [8, 16] }],
  [6, { channels: 4, depths: [8, 16] }],
]);
/**
 * Adam7's seven passes: first column, first row, column step, row step.
 * @type {[number, number, number, number][]}
 */
const ADAM7 = [
  [0, 0, 8, 8],
  [4, 0, 8, 8],
  [0, 4, 4, 8],
  [2, 0, 4, 4],
  [0, 2, 2, 4],
  [1, 0, 2, 2],
  [0, 1, 1, 2],
];
/** @type {[number, number, number, number][]} */
const NOT_INTERLACED = [[0, 0, 1, 1]];

/**
 * @param {string} name
 * @param {Uint8Array} bytes
 * @returns {Promise<Picture>}
 */
async function readPng(name, bytes) {
  const broken = (/** @type {string} */ why) => notWhole(name, "PNG", why);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  /** @type {{ width: number, height: number, depth: number, type: number, interlaced: boolean } | null} */
  let head = null;
  /** @type {Uint8Array | null} */
  let palette = null;
  /** @type {Uint8Array | null} */
  let transparency = null;
  /** @type {Uint8Array[]} */
  const data = [];
  let animated = false;
  let ended = false;
  let at = PNG_SIGNATURE.length;
  while (!ended) {
    if (at + 12 > bytes.byteLength) throw broken(words.image.cutShort);
    const length = view.getUint32(at);
    if (length > bytes.byteLength - at - 12) throw broken(words.image.cutShort);
    const type = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    if (!/^[A-Za-z]{4}$/.test(type)) throw broken(words.image.damaged);
    if (crc32(bytes.subarray(at + 4, at + 8 + length)) !== view.getUint32(at + 8 + length)) throw broken(words.image.chunkChecksum(type));
    const body = bytes.subarray(at + 8, at + 8 + length);
    at += 12 + length;
    if (head === null && type !== "IHDR") throw broken(words.image.noHeaderFirst);
    switch (type) {
      case "IHDR": {
        if (head !== null || length !== 13) throw broken(words.image.headerDamaged);
        const fields = new DataView(body.buffer, body.byteOffset, length);
        const width = fields.getUint32(0);
        const height = fields.getUint32(4);
        const [depth, colourType, compression, filter, interlace] = body.subarray(8, 13);
        const kind = PNG_TYPES.get(/** @type {number} */ (colourType));
        if (width === 0 || height === 0 || kind === undefined || !kind.depths.includes(/** @type {number} */ (depth)) || compression !== 0 || filter !== 0 || (interlace !== 0 && interlace !== 1)) {
          throw broken(words.image.headerDamaged);
        }
        checkSides(name, width, height);
        head = { width, height, depth: /** @type {number} */ (depth), type: /** @type {number} */ (colourType), interlaced: interlace === 1 };
        break;
      }
      case "PLTE":
        if (length === 0 || length % 3 !== 0 || length > 256 * 3) throw broken(words.image.paletteDamaged);
        palette = body;
        break;
      case "tRNS":
        transparency = body;
        break;
      case "IDAT":
        data.push(body);
        break;
      case "acTL":
        animated = true;
        break;
      case "IEND":
        ended = true;
        break;
      default:
        // A chunk whose name starts with a capital is one a reader must understand to draw the picture.
        if (!PNG_KNOWN_CRITICAL.has(type) && type.charCodeAt(0) < 0x61) throw new PackError(words.image.pngFeature(name, type));
    }
  }
  if (head === null) throw broken(words.image.cutShort);
  if (head.type === 3 && palette === null) throw broken(words.image.noPalette);
  if (data.length === 0) throw broken(words.image.noPictureData);
  const { width, height, depth, type, interlaced } = head;
  const channels = /** @type {{ channels: number }} */ (PNG_TYPES.get(type)).channels;
  const bitsPerPixel = channels * depth;
  // The stored picture: one pass, or Adam7's seven, each a smaller picture of its own (an empty one
  // stores nothing), each row a filter byte and its pixels.
  const passes = (interlaced ? ADAM7 : NOT_INTERLACED).map(([x0, y0, dx, dy]) => {
    const columns = Math.max(0, Math.ceil((width - x0) / dx));
    const rows = columns === 0 ? 0 : Math.max(0, Math.ceil((height - y0) / dy));
    return { x0, y0, dx, dy, columns, rows, rowBytes: Math.ceil((columns * bitsPerPixel) / 8) };
  });
  const raw = await inflatePng(name, concat(data), passes.reduce((sum, p) => sum + p.rows * (1 + p.rowBytes), 0));
  const pixel = pngPixel(name, head, palette, transparency);
  const luma = new Uint8Array(width * height);
  const filterBytes = Math.max(1, Math.ceil(bitsPerPixel / 8));
  let from = 0;
  for (const { x0, y0, dx, dy, columns, rows, rowBytes } of passes) {
    let prior = new Uint8Array(rowBytes);
    for (let r = 0; r < rows; r++) {
      const filter = /** @type {number} */ (raw[from]);
      const row = raw.slice(from + 1, from + 1 + rowBytes);
      from += 1 + rowBytes;
      unfilter(name, filter, row, prior, filterBytes);
      const y = y0 + r * dy;
      for (let c = 0; c < columns; c++) luma[y * width + x0 + c * dx] = pixel(row, c);
      prior = row;
    }
  }
  const warnings = animated ? [words.image.animatedPng(name)] : [];
  return { width, height, frames: [{ luma, ms: 0 }], warnings };
}

/** @param {Uint8Array[]} parts */
function concat(parts) {
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.byteLength, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.byteLength;
  }
  return out;
}

/**
 * A PNG's zlib stream unpacked: exactly `expected` bytes, never reading more, however much it holds.
 * @param {string} name
 * @param {Uint8Array} data
 * @param {number} expected
 */
async function inflatePng(name, data, expected) {
  const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
  const out = new Uint8Array(expected);
  let filled = 0;
  try {
    while (filled < expected) {
      const { done, value } = await reader.read();
      if (done) break;
      const take = Math.min(value.byteLength, expected - filled);
      out.set(value.subarray(0, take), filled);
      filled += take;
    }
    await reader.cancel().catch(() => {});
  } catch {
    throw notWhole(name, "PNG", words.image.dataDamaged);
  }
  if (filled < expected) throw notWhole(name, "PNG", words.image.dataCutShort);
  return out;
}

/**
 * One row unfiltered in place, against the row above it (zeros above the first).
 * @param {string} name
 * @param {number} filter
 * @param {Uint8Array} row
 * @param {Uint8Array} prior
 * @param {number} bpp bytes a pixel, at least 1
 */
function unfilter(name, filter, row, prior, bpp) {
  const n = row.length;
  const left = (/** @type {number} */ i) => (i >= bpp ? /** @type {number} */ (row[i - bpp]) : 0);
  const up = (/** @type {number} */ i) => /** @type {number} */ (prior[i]);
  const upLeft = (/** @type {number} */ i) => (i >= bpp ? /** @type {number} */ (prior[i - bpp]) : 0);
  switch (filter) {
    case 0:
      return;
    case 1:
      for (let i = 0; i < n; i++) row[i] = /** @type {number} */ (row[i]) + left(i);
      return;
    case 2:
      for (let i = 0; i < n; i++) row[i] = /** @type {number} */ (row[i]) + up(i);
      return;
    case 3:
      for (let i = 0; i < n; i++) row[i] = /** @type {number} */ (row[i]) + ((left(i) + up(i)) >> 1);
      return;
    case 4:
      for (let i = 0; i < n; i++) {
        const a = left(i);
        const b = up(i);
        const c = upLeft(i);
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        row[i] = /** @type {number} */ (row[i]) + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
      }
      return;
    default:
      throw notWhole(name, "PNG", words.image.unknownFilter);
  }
}

/**
 * How a pixel of an unfiltered row becomes its brightness, for the PNG's colour type and depth.
 * @param {string} name
 * @param {{ depth: number, type: number }} head
 * @param {Uint8Array | null} palette
 * @param {Uint8Array | null} transparency
 * @returns {(row: Uint8Array, column: number) => number}
 */
function pngPixel(name, { depth, type }, palette, transparency) {
  /** @type {(row: Uint8Array, index: number) => number} sample `index` of a row, at its own depth */
  const sample =
    depth === 16
      ? (row, i) => (/** @type {number} */ (row[2 * i]) << 8) | /** @type {number} */ (row[2 * i + 1])
      : depth === 8
        ? (row, i) => /** @type {number} */ (row[i])
        : (row, i) => (/** @type {number} */ (row[(i * depth) >> 3]) >> (8 - depth - ((i * depth) & 7))) & ((1 << depth) - 1);
  /** A sample as 8 bits: a 16-bit one's top byte, a smaller one scaled up exactly. */
  const eight = (/** @type {number} */ v) => (depth === 16 ? v >> 8 : depth === 8 ? v : (v * 255) / ((1 << depth) - 1));
  const tr = transparency === null ? null : new DataView(transparency.buffer, transparency.byteOffset, transparency.byteLength);
  switch (type) {
    case 0: {
      const key = tr !== null && tr.byteLength >= 2 ? tr.getUint16(0) : -1;
      return (row, x) => {
        const v = sample(row, x);
        return v === key ? 0 : lumaOf(eight(v), eight(v), eight(v), 255);
      };
    }
    case 2: {
      const key = tr !== null && tr.byteLength >= 6 ? [tr.getUint16(0), tr.getUint16(2), tr.getUint16(4)] : null;
      return (row, x) => {
        const r = sample(row, 3 * x);
        const g = sample(row, 3 * x + 1);
        const b = sample(row, 3 * x + 2);
        return key !== null && r === key[0] && g === key[1] && b === key[2] ? 0 : lumaOf(eight(r), eight(g), eight(b), 255);
      };
    }
    case 3: {
      const colours = /** @type {Uint8Array} */ (palette);
      const count = colours.length / 3;
      const luma = new Uint8Array(count);
      for (let i = 0; i < count; i++) {
        const alpha = transparency !== null && i < transparency.length ? /** @type {number} */ (transparency[i]) : 255;
        luma[i] = lumaOf(/** @type {number} */ (colours[3 * i]), /** @type {number} */ (colours[3 * i + 1]), /** @type {number} */ (colours[3 * i + 2]), alpha);
      }
      return (row, x) => {
        const index = sample(row, x);
        if (index >= count) throw notWhole(name, "PNG", words.image.colourNotInPalette);
        return /** @type {number} */ (luma[index]);
      };
    }
    case 4:
      return (row, x) => {
        const v = eight(sample(row, 2 * x));
        return lumaOf(v, v, v, eight(sample(row, 2 * x + 1)));
      };
    default:
      return (row, x) => lumaOf(eight(sample(row, 4 * x)), eight(sample(row, 4 * x + 1)), eight(sample(row, 4 * x + 2)), eight(sample(row, 4 * x + 3)));
  }
}

// --- BMP --------------------------------------------------------------------------------------------

const BI_RGB = 0;
const BI_RLE8 = 1;
const BI_RLE4 = 2;
const BI_BITFIELDS = 3;
const BI_JPEG = 4;
const BI_PNG = 5;
const BI_ALPHABITFIELDS = 6;

/**
 * One channel of a BITFIELDS mask: where it starts and how many bits, read to 8 bits.
 * @param {string} name
 * @param {number} mask
 * @returns {(pixel: number) => number}
 */
function maskReader(name, mask) {
  if (mask === 0) return () => 0;
  let shift = 0;
  while (((mask >>> shift) & 1) === 0) shift++;
  let bits = 0;
  while (((mask >>> (shift + bits)) & 1) === 1 && shift + bits < 32) bits++;
  if (shift + bits < 32 && mask >>> (shift + bits) !== 0) throw notWhole(name, "BMP", words.image.masksDamaged);
  // Eight bits or more: the top eight. Fewer: scaled up, so the brightest is 255.
  if (bits >= 8) return (pixel) => (pixel >>> (shift + bits - 8)) & 0xff;
  const top = (1 << bits) - 1;
  return (pixel) => Math.round((((pixel >>> shift) & top) * 255) / top);
}

/**
 * @param {string} name
 * @param {Uint8Array} bytes
 * @returns {Picture}
 */
function readBmp(name, bytes) {
  const broken = (/** @type {string} */ why) => notWhole(name, "BMP", why);
  const size = bytes.byteLength;
  const view = new DataView(bytes.buffer, bytes.byteOffset, size);
  if (size < 14 + 4) throw broken(words.image.cutShort);
  const dataOffset = view.getUint32(10, true);
  const info = view.getUint32(14, true);
  if (info === 12) throw new PackError(words.image.os2Bitmap(name));
  if (info < 40) throw broken(words.image.headerDamaged);
  if (size < 14 + info) throw broken(words.image.cutShort);
  const width = view.getInt32(18, true);
  const rawHeight = view.getInt32(22, true);
  const planes = view.getUint16(26, true);
  const depth = view.getUint16(28, true);
  const compression = view.getUint32(30, true);
  if (compression === BI_RLE8 || compression === BI_RLE4) throw new PackError(words.image.rle(name));
  if (compression === BI_JPEG || compression === BI_PNG) throw new PackError(words.image.holdsAnother(name, compression === BI_JPEG ? "JPEG" : "PNG"));
  if (width <= 0 || rawHeight === 0 || rawHeight === -2147483648 || planes !== 1) throw broken(words.image.headerDamaged);
  const height = Math.abs(rawHeight);
  checkSides(name, width, height);
  if (![1, 4, 8, 16, 24, 32].includes(depth)) throw new PackError(words.image.bitsAPixel(name, depth));
  const fields = compression === BI_BITFIELDS || compression === BI_ALPHABITFIELDS;
  if (compression !== BI_RGB && !(fields && (depth === 16 || depth === 32))) throw broken(words.image.unknownCompression);
  // Masks: inside a header of 52 bytes or more, or just after the 40-byte one.
  const masksAt = 14 + 40;
  const maskCount = compression === BI_ALPHABITFIELDS || info >= 56 ? 4 : 3;
  let afterHeader = 14 + info;
  if (fields && info === 40) afterHeader += 4 * maskCount;
  if (fields && masksAt + 4 * maskCount > size) throw broken(words.image.cutShort);
  // Only a bitfields file says it has alpha (a fourth mask); a plain 32-bit one's spare byte isn't.
  /** @type {number[]} */
  let masks;
  if (fields) masks = Array.from({ length: maskCount }, (_, i) => view.getUint32(masksAt + 4 * i, true));
  else if (depth === 16) masks = [0x7c00, 0x03e0, 0x001f];
  else masks = [0xff0000, 0x00ff00, 0x0000ff];
  /** @type {Uint8Array | null} */
  let paletteLuma = null;
  if (depth <= 8) {
    const used = view.getUint32(46, true);
    // A palette said to be longer than its pixels can name is read as long as they can, as browsers do.
    const count = used === 0 || used > 2 ** depth ? 2 ** depth : used;
    if (afterHeader + 4 * count > Math.min(size, dataOffset)) throw broken(words.image.paletteDamaged);
    paletteLuma = new Uint8Array(count);
    for (let i = 0; i < count; i++) {
      const p = afterHeader + 4 * i;
      paletteLuma[i] = lumaOf(/** @type {number} */ (bytes[p + 2]), /** @type {number} */ (bytes[p + 1]), /** @type {number} */ (bytes[p]), 255);
    }
  }
  const stride = Math.ceil((width * depth) / 32) * 4;
  if (dataOffset > size || stride * height > size - dataOffset) throw broken(words.image.cutShort);
  const luma = new Uint8Array(width * height);
  // Each pixel's brightness laid on its alpha too, used if the alpha says anything at all.
  const laid = new Uint8Array(width * height);
  let anyAlpha = false;
  const none = () => 0;
  const [red = none, green = none, blue = none, alpha] = masks.map((m) => maskReader(name, m));
  for (let r = 0; r < height; r++) {
    const y = rawHeight > 0 ? height - 1 - r : r;
    const row = dataOffset + r * stride;
    for (let x = 0; x < width; x++) {
      const at = y * width + x;
      if (paletteLuma !== null) {
        const index = depth === 8 ? /** @type {number} */ (bytes[row + x]) : (/** @type {number} */ (bytes[row + ((x * depth) >> 3)]) >> (8 - depth - ((x * depth) & 7))) & ((1 << depth) - 1);
        if (index >= paletteLuma.length) throw broken(words.image.colourNotInPalette);
        luma[at] = /** @type {number} */ (paletteLuma[index]);
        continue;
      }
      let pixel;
      if (depth === 24) {
        const p = row + 3 * x;
        pixel = (/** @type {number} */ (bytes[p + 2]) << 16) | (/** @type {number} */ (bytes[p + 1]) << 8) | /** @type {number} */ (bytes[p]);
      } else if (depth === 16) {
        pixel = view.getUint16(row + 2 * x, true);
      } else {
        pixel = view.getUint32(row + 4 * x, true);
      }
      const r8 = red(pixel);
      const g8 = green(pixel);
      const b8 = blue(pixel);
      luma[at] = lumaOf(r8, g8, b8, 255);
      if (alpha !== undefined) {
        const a8 = alpha(pixel);
        if (a8 !== 0) anyAlpha = true;
        laid[at] = lumaOf(r8, g8, b8, a8);
      }
    }
  }
  // As browsers do, alpha that's nothing but zeros is a file that never meant any: it's opaque.
  if (anyAlpha) return { width, height, frames: [{ luma: laid, ms: 0 }], warnings: [] };
  return { width, height, frames: [{ luma, ms: 0 }], warnings: [] };
}

// --- GIF --------------------------------------------------------------------------------------------

/**
 * A frame as the file lays it out, read before any pixel is.
 * @typedef {{ x: number, y: number, width: number, height: number, interlaced: boolean,
 *   palette: Uint8Array | null, transparent: number | null, disposal: number, ms: number,
 *   minCodeSize: number, data: Uint8Array }} GifFrame
 */

/**
 * @param {string} name
 * @param {Uint8Array} bytes
 * @returns {Picture}
 */
function readGif(name, bytes) {
  const broken = (/** @type {string} */ why) => notWhole(name, "GIF", why);
  const size = bytes.byteLength;
  const view = new DataView(bytes.buffer, bytes.byteOffset, size);
  const version = String.fromCharCode(...bytes.subarray(0, 6));
  if (version !== "GIF87a" && version !== "GIF89a") throw new PackError(words.image.notAPicture(name, "GIF"));
  if (size < 13) throw broken(words.image.cutShort);
  const width = view.getUint16(6, true);
  const height = view.getUint16(8, true);
  if (width === 0 || height === 0) throw broken(words.image.noSize);
  checkSides(name, width, height);
  const flags = /** @type {number} */ (bytes[10]);
  let at = 13;
  /** @type {Uint8Array | null} */
  let globalPalette = null;
  if (flags & 0x80) {
    const length = 3 * 2 ** ((flags & 7) + 1);
    if (at + length > size) throw broken(words.image.cutShort);
    globalPalette = bytes.subarray(at, at + length);
    at += length;
  }
  /** Sub-blocks from `at`, laid end to end, and where they end. */
  const subBlocks = (/** @type {number} */ from) => {
    /** @type {Uint8Array[]} */
    const parts = [];
    for (;;) {
      if (from >= size) throw broken(words.image.cutShort);
      const length = /** @type {number} */ (bytes[from]);
      if (length === 0) return { data: concat(parts), end: from + 1 };
      if (from + 1 + length > size) throw broken(words.image.cutShort);
      parts.push(bytes.subarray(from + 1, from + 1 + length));
      from += 1 + length;
    }
  };
  /** @type {GifFrame[]} */
  const frames = [];
  // What the last Graphic Control Extension says, for the next frame alone.
  let control = { transparent: /** @type {number | null} */ (null), disposal: 0, ms: BROWSER_DELAY_MS };
  const noControl = () => ({ transparent: null, disposal: 0, ms: BROWSER_DELAY_MS });
  // A file that ends where a block would start has said all it has: browsers show it, and so does this.
  while (at < size) {
    const block = /** @type {number} */ (bytes[at]);
    if (block === 0x3b) break;
    if (block === 0x21) {
      if (at + 2 > size) throw broken(words.image.cutShort);
      const label = /** @type {number} */ (bytes[at + 1]);
      const { data, end } = subBlocks(at + 2);
      if (label === 0xf9 && data.length >= 4) {
        const packed = /** @type {number} */ (data[0]);
        const cs = /** @type {number} */ (data[1]) | (/** @type {number} */ (data[2]) << 8);
        const ms = cs * 10 < SHORTEST_DELAY_MS ? BROWSER_DELAY_MS : Math.min(LONGEST_DELAY_MS, cs * 10);
        control = { transparent: packed & 1 ? /** @type {number} */ (data[3]) : null, disposal: (packed >> 2) & 7, ms };
      }
      at = end;
      continue;
    }
    if (block !== 0x2c) throw broken(words.image.damaged);
    if (at + 10 > size) throw broken(words.image.cutShort);
    const x = view.getUint16(at + 1, true);
    const y = view.getUint16(at + 3, true);
    const frameWidth = view.getUint16(at + 5, true);
    const frameHeight = view.getUint16(at + 7, true);
    const local = /** @type {number} */ (bytes[at + 9]);
    at += 10;
    if (frameWidth > MAX_IMAGE_SIDE || frameHeight > MAX_IMAGE_SIDE) throw broken(words.image.frameTooBig(MAX_IMAGE_SIDE));
    let palette = globalPalette;
    if (local & 0x80) {
      const length = 3 * 2 ** ((local & 7) + 1);
      if (at + length > size) throw broken(words.image.cutShort);
      palette = bytes.subarray(at, at + length);
      at += length;
    }
    if (at >= size) throw broken(words.image.cutShort);
    const minCodeSize = /** @type {number} */ (bytes[at]);
    const { data, end } = subBlocks(at + 1);
    at = end;
    frames.push({ x, y, width: frameWidth, height: frameHeight, interlaced: (local & 0x40) !== 0, palette, ...control, minCodeSize, data });
    if (frames.length > MAX_IMAGE_FRAMES) throw new PackError(words.image.tooManyFrames(name, MAX_IMAGE_FRAMES));
    control = noControl();
  }
  if (frames.length === 0) throw broken(words.image.noPicture);
  checkFileSize(name, width, height, frames.length);
  /** @type {string[]} */
  const warnings = [];
  return { width, height, frames: compositeGif(name, width, height, frames, broken, warnings), warnings };
}

/**
 * The picture after each frame, as a browser plays it: black to start; each frame laid over it but
 * for its transparent pixels, cut to the picture; then disposed of before the next.
 * A frame whose data ends before its last pixel leaves the rest as they were, as browsers do, and
 * says so in `warnings`.
 * @param {string} name
 * @param {number} width
 * @param {number} height
 * @param {GifFrame[]} frames
 * @param {(why: string) => PackError} broken
 * @param {string[]} warnings
 * @returns {Frame[]}
 */
function compositeGif(name, width, height, frames, broken, warnings) {
  const canvas = new Uint8Array(width * height);
  /** @type {Frame[]} */
  const out = [];
  for (const frame of frames) {
    // 4 is how some programs write 3, and browsers take it so.
    const disposal = frame.disposal === 4 ? 3 : frame.disposal;
    const before = disposal === 3 ? canvas.slice() : null;
    const pixels = new Uint8Array(frame.width * frame.height);
    const written = lzwDecode(frame.minCodeSize, frame.data, pixels, broken);
    if (written < pixels.length && warnings.length === 0) warnings.push(words.image.endsEarly(name));
    const colours = frame.palette === null ? 0 : frame.palette.length / 3;
    const luma = new Uint8Array(colours);
    for (let i = 0; i < colours; i++) {
      const p = /** @type {Uint8Array} */ (frame.palette);
      luma[i] = lumaOf(/** @type {number} */ (p[3 * i]), /** @type {number} */ (p[3 * i + 1]), /** @type {number} */ (p[3 * i + 2]), 255);
    }
    for (let i = 0; i < written; i++) {
      const index = /** @type {number} */ (pixels[i]);
      if (index === frame.transparent) continue;
      if (index >= colours) throw broken(words.image.colourNotInPalette);
      const stored = Math.floor(i / frame.width);
      const cx = frame.x + (i % frame.width);
      const cy = frame.y + (frame.interlaced ? interlacedRow(stored, frame.height) : stored);
      if (cx < width && cy < height) canvas[cy * width + cx] = /** @type {number} */ (luma[index]);
    }
    out.push({ luma: canvas.slice(), ms: frame.ms });
    if (disposal === 2) {
      for (let y = frame.y; y < Math.min(height, frame.y + frame.height); y++) canvas.fill(0, y * width + Math.min(width, frame.x), y * width + Math.min(width, frame.x + frame.width));
    } else if (before !== null) {
      canvas.set(before);
    }
  }
  return out;
}

/**
 * Which row of an interlaced frame `height` tall the `index`th row stored is: every 8th from 0,
 * every 8th from 4, every 4th from 2, every 2nd from 1.
 * @param {number} index
 * @param {number} height
 */
export function interlacedRow(index, height) {
  let r = index;
  for (const [first, step] of [
    [0, 8],
    [4, 8],
    [2, 4],
    [1, 2],
  ]) {
    const count = Math.max(0, Math.ceil((height - /** @type {number} */ (first)) / /** @type {number} */ (step)));
    if (r < count) return /** @type {number} */ (first) + r * /** @type {number} */ (step);
    r -= count;
  }
  return index;
}

/**
 * A frame's LZW stream decoded to palette indices in `output`, which it never writes past; returns
 * how many it wrote. Data past a full frame is left unread, as browsers do. A code size no GIF
 * has, or a code not in the table, is a broken stream.
 *
 * The table holds, for each code, where in the output its bytes were first written and how many
 * (as the phone app's gif-lzw.ts, from omggif): a code is one copy of bytes already there. Once the
 * table is full, codes stay 12 bits and nothing more is added until a clear: the deferred clear.
 * @param {number} minCodeSize
 * @param {Uint8Array} data the frame's sub-blocks, laid end to end
 * @param {Uint8Array} output
 * @param {(why: string) => PackError} broken
 */
function lzwDecode(minCodeSize, data, output, broken) {
  if (minCodeSize < 2 || minCodeSize > 8) throw broken(words.image.dataDamaged);
  const starts = new Int32Array(4096);
  const lengths = new Int32Array(4096);
  const bits = data.length * 8;
  const clearCode = 1 << minCodeSize;
  const endCode = clearCode + 1;
  const end = output.length;
  let nextCode = endCode + 1;
  let codeSize = minCodeSize + 1;
  let codeMask = (1 << codeSize) - 1;
  let bit = 0;
  let op = 0;
  let prevStart = -1;
  let prevLength = 0;
  while (op < end && bit + codeSize <= bits) {
    const byte = bit >> 3;
    const word = (data[byte] ?? 0) | ((data[byte + 1] ?? 0) << 8) | ((data[byte + 2] ?? 0) << 16);
    const code = (word >> (bit & 7)) & codeMask;
    bit += codeSize;
    if (code === clearCode) {
      nextCode = endCode + 1;
      codeSize = minCodeSize + 1;
      codeMask = (1 << codeSize) - 1;
      prevStart = -1;
      continue;
    }
    if (code === endCode) break;
    // Each code after the first makes a new one, the last code's bytes and the first of this one's,
    // which sit side by side in the output; made before this code is looked up, since it may be it.
    if (prevStart !== -1 && nextCode < 4096) {
      starts[nextCode] = prevStart;
      lengths[nextCode] = prevLength + 1;
      nextCode++;
      if (nextCode > codeMask && codeSize < 12) {
        codeSize++;
        codeMask = (codeMask << 1) | 1;
      }
    }
    if (code >= nextCode) throw broken(words.image.dataDamaged);
    const start = op;
    if (code < clearCode) {
      output[op++] = code;
    } else {
      const from = /** @type {number} */ (starts[code]);
      const length = /** @type {number} */ (lengths[code]);
      const take = Math.min(length, end - op);
      // All but the last byte, then the last from where it is by now: for the code made a moment
      // ago that's the first byte of this very copy.
      if (take < length) {
        output.copyWithin(op, from, from + take);
        op += take;
      } else {
        output.copyWithin(op, from, from + length - 1);
        op += length;
        output[op - 1] = /** @type {number} */ (output[from + length - 1]);
      }
    }
    prevStart = start;
    prevLength = op - start;
  }
  return op;
}
