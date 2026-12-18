// @ts-check
// The clock's picture and font files (held to the firmware's constants by test/firmware.test.mjs): what
// image.mjs and font.mjs write, and the clock's rule for a file in a bundle named as one of them. A file's
// name says what it is: the Packer stores a converted picture under the author's name with ".c94i" after
// it (art/logo.png as art/logo.png.c94i) and a font with ".c94f", and the clock finds each by the author's
// name. A file so named must be exactly that layout, with every bit below a picture's last row clear, or
// it would carry bytes no review sees (a script can read any file and load() it). Any other file is plain
// bytes for bundle.read, whatever it starts with, and the review shows it as that.
import { words } from "./words.mjs";

export const IMAGE_MAGIC = "C94I";
export const FONT_MAGIC = "C94F";
export const IMAGE_SUFFIX = ".c94i";
export const FONT_SUFFIX = ".c94f";
export const ASSET_VERSION = 1;
export const MAX_ASSET_BYTES = 16 * 1024;
export const MAX_IMAGE_SIDE = 256;
export const MAX_IMAGE_FRAMES = 256;
export const NAV_IMAGE_SIDE = 11;
export const FONT_FIRST = 32;
export const FONT_GLYPHS = 95;
export const MAX_FONT_HEIGHT = 40;
export const MAX_GLYPH_WIDTH = 64;
export const IMAGE_HEAD_BYTES = 12;
export const FONT_HEAD_BYTES = 10;
export const FONT_DATA_START = FONT_HEAD_BYTES + 3 * FONT_GLYPHS;

/**
 * The size of a picture file `width` by `height` with `frames`, as the clock counts it: the head, a delay a
 * frame, and each frame's pixels, a byte for each column of eight rows.
 * @param {number} width
 * @param {number} height
 * @param {number} frames
 */
export function imageFileBytes(width, height, frames) {
  return IMAGE_HEAD_BYTES + 2 * frames + frames * width * pagesOf(height);
}

/**
 * What a bundle file of this name must be: a picture for a name ending IMAGE_SUFFIX, a font for one ending
 * FONT_SUFFIX, in lower case as the Packer writes it; null for any other, which is plain bytes.
 * @param {string} name
 * @returns {"picture" | "font" | null}
 */
export function assetKindOf(name) {
  if (name.endsWith(IMAGE_SUFFIX)) return "picture";
  if (name.endsWith(FONT_SUFFIX)) return "font";
  return null;
}

/**
 * Why a file the author put in as it is can't go in the bundle, or null: one named as the clock's picture
 * or font file that isn't exactly one. Anything else is any file, for bundle.read.
 * @param {string} name
 * @param {Uint8Array} bytes
 * @returns {string | null}
 */
export function assetProblem(name, bytes) {
  const kind = assetKindOf(name);
  if (kind === null) return null;
  const shape = kind === "picture" ? imageShape(bytes) : fontShape(bytes);
  if (shape === null || !clean(bytes, shape)) return kind === "picture" ? words.pack.notAPictureFile : words.pack.notAFontFile;
  return null;
}

const magicIs = (/** @type {Uint8Array} */ b, /** @type {string} */ magic) => String.fromCharCode(...b.subarray(0, 4)) === magic;

/** @typedef {{ height: number, pixelsStart: number, pageOf: (at: number) => number }} Shape */

const u16 = (/** @type {Uint8Array} */ b, /** @type {number} */ at) => (b[at] ?? 0) | ((b[at + 1] ?? 0) << 8);
const pagesOf = (/** @type {number} */ height) => Math.ceil(height / 8);

/** @returns {Shape | null} */
function imageShape(/** @type {Uint8Array} */ b) {
  if (!magicIs(b, IMAGE_MAGIC) || b.length < IMAGE_HEAD_BYTES || b.length > MAX_ASSET_BYTES || b[4] !== ASSET_VERSION || b[5] !== 0) return null;
  const width = u16(b, 6);
  const height = u16(b, 8);
  const frames = u16(b, 10);
  if (width < 1 || width > MAX_IMAGE_SIDE || height < 1 || height > MAX_IMAGE_SIDE || frames < 1 || frames > MAX_IMAGE_FRAMES) return null;
  const pixelsStart = IMAGE_HEAD_BYTES + 2 * frames;
  if (b.length !== imageFileBytes(width, height, frames)) return null;
  for (let i = 0; i < frames; i++) if ((frames === 1) !== (u16(b, IMAGE_HEAD_BYTES + 2 * i) === 0)) return null;
  return { height, pixelsStart, pageOf: (at) => Math.floor((at - pixelsStart) / width) % pagesOf(height) };
}

/** @returns {Shape | null} */
function fontShape(/** @type {Uint8Array} */ b) {
  if (!magicIs(b, FONT_MAGIC) || b.length < FONT_DATA_START || b.length > MAX_ASSET_BYTES || b[4] !== ASSET_VERSION || b[5] !== 0) return null;
  const height = b[6] ?? 0;
  if (height < 1 || height > MAX_FONT_HEIGHT || (b[7] ?? 0) > height || b[8] !== FONT_FIRST || b[9] !== FONT_GLYPHS) return null;
  /** @type {{ start: number, width: number }[]} */
  const glyphs = [];
  let at = FONT_DATA_START;
  for (let i = 0; i < FONT_GLYPHS; i++) {
    const entry = FONT_HEAD_BYTES + 3 * i;
    const width = b[entry] ?? 0;
    if (width > MAX_GLYPH_WIDTH || (width === 0 && (b[entry + 1] !== 0 || b[entry + 2] !== 0))) return null;
    if (width > 0) glyphs.push({ start: at, width });
    at += width * pagesOf(height);
  }
  if (b.length !== at) return null;
  return {
    height,
    pixelsStart: FONT_DATA_START,
    pageOf: (offset) => {
      let glyph = glyphs[0];
      for (const g of glyphs) if (g.start <= offset) glyph = g;
      return glyph === undefined ? 0 : Math.floor((offset - glyph.start) / glyph.width);
    },
  };
}

/** Whether every bit below the last row is clear. */
function clean(/** @type {Uint8Array} */ b, /** @type {Shape} */ shape) {
  const used = shape.height % 8;
  if (used === 0) return true;
  const spare = 0xff & (0xff << used);
  const last = pagesOf(shape.height) - 1;
  for (let at = shape.pixelsStart; at < b.length; at++) {
    if (shape.pageOf(at) === last && ((b[at] ?? 0) & spare) !== 0) return false;
  }
  return true;
}
