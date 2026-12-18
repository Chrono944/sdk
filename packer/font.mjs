// @ts-check
// A pixel font a screen brings, BDF (the plain-text format bitmap font editors and most pixel fonts on the
// web export), packed as the clock's own font file, "C94F" (its constants are assets.mjs's, held to the
// firmware's by test/firmware.test.mjs), under the author's own file name with ".c94f" after it (pack.mjs's
// packedName). The clock draws its glyphs as
// they are: it keeps the printable ASCII characters, 32 to 126, and a character the font hasn't is drawn
// as its "?", if it has one.

import { ASSET_VERSION, FONT_FIRST, FONT_GLYPHS, FONT_HEAD_BYTES as HEAD_BYTES, FONT_MAGIC, MAX_ASSET_BYTES, MAX_FONT_HEIGHT, MAX_GLYPH_WIDTH } from "./assets.mjs";
import { PackError } from "./errors.mjs";
import { tenthsUp, words } from "./words.mjs";

export { FONT_FIRST, FONT_GLYPHS, FONT_MAGIC, MAX_FONT_HEIGHT, MAX_GLYPH_WIDTH } from "./assets.mjs";
export const FONT_VERSION = ASSET_VERSION;
export const MAX_FONT_BYTES = MAX_ASSET_BYTES;
/**
 * The tallest a character's own box may be: it may reach past the font's height and be cut to it, but
 * one past twice the tallest font's is a mistake, refused before any of its rows are read.
 */
export const MAX_BBX_HEIGHT = 2 * MAX_FONT_HEIGHT;

/** Whether the clock keeps a character: printable ASCII. */
const kept = (/** @type {number} */ code) => code >= FONT_FIRST && code < FONT_FIRST + FONT_GLYPHS;

/** Whether a bundle file is a font the Packer packs: .bdf, any case. */
export function isFontName(/** @type {string} */ name) {
  return /\.bdf$/i.test(name);
}

/**
 * @typedef {object} BdfGlyph
 * @property {number} code
 * @property {number} advance
 * @property {number} width
 * @property {number} height
 * @property {number} left
 * @property {number} bottom the glyph's lowest row, from the baseline, up
 * @property {boolean[][]} rows top row first, each `width` long
 */

/**
 * A BDF font as the clock's font file.
 * @param {string} name the file's name in the bundle
 * @param {Uint8Array} bytes
 * @returns {{ bytes: Uint8Array, height: number, warnings: string[] }}
 */
export function convertFont(name, bytes) {
  const w = words.font;
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    // BDF is ASCII; a name or comment in another encoding is all that could be anything else.
    text = new TextDecoder("latin1").decode(bytes);
  }
  const lines = text.split(/\r?\n/);
  if (lines.length > 1 && lines[lines.length - 1] === "") lines.pop(); // the end of the last line, not a line
  if (!/^STARTFONT\b/.test(lines[0] ?? "")) throw new PackError(w.notBdf(name));

  /** @typedef {{ width: number, height: number, left: number, bottom: number }} Box */
  /** @type {Box | undefined} */ let box;
  /** @type {number | undefined} */ let ascent;
  /** @type {number | undefined} */ let descent;
  /** @type {number | undefined} */ let fontAdvance;
  /** @type {Map<number, BdfGlyph>} */
  const glyphs = new Map();
  /** A line's numbers after its keyword, at least `count` of them. */
  const numbers = (/** @type {string} */ line, /** @type {number} */ count) => {
    const parts = line.trim().split(/\s+/).slice(1).map(Number);
    if (parts.length < count || parts.slice(0, count).some((n) => !Number.isInteger(n))) throw new PackError(w.lineNeeds(name, keyword(line), count, line.trim()));
    return parts;
  };
  const first = (/** @type {string} */ line) => numbers(line, 1)[0] ?? 0;
  /** @returns {Box} */
  const boxOf = (/** @type {string} */ line) => {
    const [width = 0, height = 0, left = 0, bottom = 0] = numbers(line, 4);
    return { width, height, left, bottom };
  };
  const keyword = (/** @type {string} */ line) => line.trim().split(/\s+/)[0] ?? "";
  /**
   * A character's box, judged before any cell is sized for it: as its BITMAP starts, before a row is
   * read, and again as it's kept, for one with no BITMAP. A box a few bytes can claim must not take the
   * memory it says.
   */
  const judgeBox = (/** @type {Box} */ bbx, /** @type {number | undefined} */ code) => {
    if (bbx.width < 0 || bbx.height < 0) throw new PackError(w.negativeBox(name, bbx.width, bbx.height));
    if (code !== undefined && !kept(code)) return;
    const shown = code !== undefined ? JSON.stringify(String.fromCharCode(code)) : w.aCharacter;
    if (bbx.width > MAX_GLYPH_WIDTH) throw new PackError(w.characterTooWide(name, shown, bbx.width, MAX_GLYPH_WIDTH));
    if (bbx.height > MAX_BBX_HEIGHT) throw new PackError(w.characterTooTall(name, shown, bbx.height, MAX_BBX_HEIGHT));
  };

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i] ?? "";
    const word = keyword(line);
    if (word === "FONTBOUNDINGBOX") box = boxOf(line);
    else if (word === "FONT_ASCENT") ascent = first(line);
    else if (word === "FONT_DESCENT") descent = first(line);
    else if (word === "DWIDTH") fontAdvance = first(line);
    else if (word === "STARTCHAR") {
      // One character, to its ENDCHAR.
      /** @type {number | undefined} */ let code;
      let advance = fontAdvance;
      /** @type {Box | undefined} */ let bbx;
      /** @type {boolean[][]} */ const rows = [];
      let bitmap = false;
      let ended = false;
      for (i++; i < lines.length; i++) {
        const inner = lines[i] ?? "";
        const key = keyword(inner);
        if (key === "ENCODING") code = first(inner);
        else if (key === "DWIDTH") advance = first(inner);
        else if (key === "BBX") {
          // Its rows are read to the box as it stands at BITMAP: a box after them would not be theirs.
          if (bitmap) throw new PackError(w.bbxAfterBitmap(name));
          bbx = boxOf(inner);
        } else if (key === "BITMAP") {
          if (bbx === undefined) throw new PackError(w.bitmapBeforeBbx(name));
          if (bitmap) throw new PackError(w.twoBitmaps(name));
          bitmap = true;
          judgeBox(bbx, code);
          // A character the clock doesn't keep: its rows are hex, never a keyword, so they're passed over.
          if (code !== undefined && !kept(code)) continue;
          const shown = code !== undefined ? JSON.stringify(String.fromCharCode(code)) : w.aCharacter;
          if (i + bbx.height >= lines.length) throw new PackError(w.cutShort(name, shown));
          for (let r = 0; r < bbx.height; r++) {
            const hex = (lines[++i] ?? "").trim();
            if (!/^[0-9A-Fa-f]*$/.test(hex) || hex.length * 4 < bbx.width) throw new PackError(w.badRow(name, hex));
            const row = [];
            for (let x = 0; x < bbx.width; x++) row.push(((parseInt(hex.charAt(x >> 2), 16) >> (3 - (x & 3))) & 1) === 1);
            rows.push(row);
          }
        } else if (key === "ENDCHAR") {
          ended = true;
          break;
        } else if (key === "STARTCHAR" || key === "ENDFONT") {
          // Read on, one character would take the next one's lines as its own.
          throw new PackError(w.neverEndsBefore(name, key));
        }
      }
      if (!ended) throw new PackError(w.neverEnds(name));
      if (code === undefined || bbx === undefined) throw new PackError(w.noEncodingOrBbx(name));
      if (!kept(code)) continue;
      judgeBox(bbx, code); // one with no BITMAP, or an ENCODING after it, has had none
      glyphs.set(code, { code, advance: advance ?? bbx.width + bbx.left, width: bbx.width, height: bbx.height, left: bbx.left, bottom: bbx.bottom, rows });
    }
  }

  if (glyphs.size === 0) throw new PackError(w.noPrintable(name));
  if (ascent === undefined || descent === undefined) {
    if (box === undefined) throw new PackError(w.heightUnknown(name));
    ascent = box.height + box.bottom;
    descent = -box.bottom;
  }
  const height = ascent + descent;
  if (height < 1 || ascent < 0 || descent < 0) throw new PackError(w.noHeight(name));
  if (height > MAX_FONT_HEIGHT) throw new PackError(w.tooTall(name, height, MAX_FONT_HEIGHT));

  const pages = Math.ceil(height / 8);
  const warnings = [];
  let cut = false;
  /** @type {number[]} */ const table = [];
  /** @type {number[]} */ const data = [];
  /** @type {string[]} */ const missing = [];
  for (let code = FONT_FIRST; code < FONT_FIRST + FONT_GLYPHS; code++) {
    const glyph = glyphs.get(code);
    if (glyph === undefined) {
      missing.push(String.fromCharCode(code));
      table.push(0, 0, 0);
      continue;
    }
    const shown = JSON.stringify(String.fromCharCode(code));
    if (glyph.advance < 0 || glyph.advance > 255) throw new PackError(w.advance(name, shown, glyph.advance));
    if (glyph.left < -128 || glyph.left > 127) throw new PackError(w.left(name, shown, glyph.left));
    // A character that draws nothing, such as the space, is one blank column: width 0 means one the font hasn't.
    const width = Math.max(1, glyph.width);
    table.push(width, glyph.advance, glyph.width === 0 ? 0 : glyph.left & 0xff);
    // The glyph's top row, in the cell's rows from the top.
    const top = ascent - (glyph.bottom + glyph.height);
    const columns = Array.from({ length: width * pages }, () => 0);
    glyph.rows.forEach((row, r) => {
      const y = top + r;
      row.forEach((lit, x) => {
        if (!lit) return;
        if (y < 0 || y >= height) {
          cut = true;
          return;
        }
        const at = (y >> 3) * width + x;
        columns[at] = (columns[at] ?? 0) | (1 << (y & 7));
      });
    });
    data.push(...columns);
  }
  if (cut) warnings.push(w.cut(name));
  if (missing.length > 0) warnings.push(w.missing(name, missing));

  const size = HEAD_BYTES + table.length + data.length;
  if (size > MAX_FONT_BYTES) throw new PackError(w.tooBig(name, tenthsUp(size, 1024), MAX_FONT_BYTES / 1024));
  const out = new Uint8Array(size);
  out.set(new TextEncoder().encode(FONT_MAGIC), 0);
  out.set([FONT_VERSION, 0, height, ascent, FONT_FIRST, FONT_GLYPHS], 4);
  out.set(table, HEAD_BYTES);
  out.set(data, HEAD_BYTES + table.length);
  return { bytes: out, height, warnings };
}
