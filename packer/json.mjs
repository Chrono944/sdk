// @ts-check
// JSON as the Packer reads it, for manifest.json and for the data files a screen brings. A data file
// (any .json but manifest.json) is packed as the Lua that makes the same table, under its own name, and
// bundle.json(name) on the clock runs that Lua with nothing in reach: the clock has no JSON reader of
// its own to run on a screen's memory, and Lua is what it already compiles.
//
// What changes on the way, said in the docs: null is nil (a list keeps its length but for a trailing
// null), and numbers are the clock's, 32-bit: a whole number from -2147483648 to 2147483647 stays
// whole, any other is a decimal with about 7 digits, and a number that changes gets a warning. A number
// too big for the clock (past about 3.4e38, which it would read as infinity) is refused, and one too
// small (nearer 0 than about 1.2e-38, which it may read as 0) warned of.

import { PackError } from "./errors.mjs";
import { words } from "./words.mjs";

// How deep a data file's lists and objects may go (the firmware's limit, held by
// test/json.test.mjs): Lua compiles a table inside a table on the C stack, and the clock's is small.
export const MAX_JSON_DEPTH = 16;

// Lua keeps a list's items in registers until it has 50 (Lua's LFIELDS_PER_FLUSH), and refuses an
// expression that would need 255 (Lua's MAXREGS), so long lists inside long lists can need more than
// Lua has. The Packer counts them as Lua's compiler does and refuses before the clock would. It counts a
// register for every member's key, which Lua needs only once a table has many, so it refuses a few that
// would just fit.
export const LUA_LIST_FLUSH = 50;
export const LUA_MAX_REGISTERS = 254;

// The clock's numbers are 32-bit floats: the smallest normal one, below which it may read a number as 0.
const FLOAT_SMALLEST = 2 ** -126;

const LUA_KEYWORDS = new Set(["and", "break", "do", "else", "elseif", "end", "false", "for", "function", "goto", "if", "in",
  "local", "nil", "not", "or", "repeat", "return", "then", "true", "until", "while"]);

/** @typedef {{ [key: string]: JsonValue }} JsonObject */
/** @typedef {Array<JsonValue>} JsonList */
/** @typedef {string | boolean | null | number | JsonList | JsonObject} JsonValue */

/** Whether a bundle file is a data file the Packer turns into Lua: any .json but the manifest. */
export function isJsonName(/** @type {string} */ name) {
  return /\.json$/i.test(name) && name !== "manifest.json";
}

/**
 * Reads JSON as the clock reads manifest.json, which JSON.parse can't: a key given twice is refused
 * (the clock's cJSON reads the first, a JSON reader the last, so the clock reads neither). It's more
 * careful than cJSON only where JSON is: a leading zero, a number like `1.` or text after the end.
 * @param {string} text
 * @param {string} file the file's name, for what it says
 * @param {number} [maxDepth] the deepest lists and objects may go
 * @param {(written: string, value: number) => void} [onNumber] told of every number, as written and as read
 * @returns {JsonValue}
 */
export function parseJson(text, file, maxDepth = Infinity, onNumber = undefined) {
  let at = 0;
  let depth = 0;
  const fail = (/** @type {string} */ what) => new PackError(words.json.notValid(file, what, at + 1));
  const space = () => {
    while (at < text.length && " \t\n\r".includes(text.charAt(at))) at++;
  };
  const enter = () => {
    if (++depth > maxDepth) throw new PackError(words.json.tooDeep(file, maxDepth));
  };
  /** @returns {JsonValue} */
  const value = () => {
    space();
    const c = text[at];
    if (c === "{") {
      at++;
      enter();
      /** @type {{ [key: string]: JsonValue }} */
      const object = Object.create(null);
      space();
      if (text[at] === "}") {
        at++;
        depth--;
        return object;
      }
      for (;;) {
        space();
        if (text[at] !== '"') throw fail(words.json.expectedKey);
        const key = string();
        space();
        if (text[at] !== ":") throw fail(words.json.expectedColon);
        at++;
        const member = value();
        if (Object.prototype.hasOwnProperty.call(object, key)) throw new PackError(words.json.keyTwice(file, key));
        object[key] = member;
        space();
        if (text[at] === ",") {
          at++;
          continue;
        }
        if (text[at] === "}") {
          at++;
          depth--;
          return object;
        }
        throw fail(words.json.expectedCommaOrBrace);
      }
    }
    if (c === "[") {
      at++;
      enter();
      /** @type {JsonValue[]} */
      const list = [];
      space();
      if (text[at] === "]") {
        at++;
        depth--;
        return list;
      }
      for (;;) {
        list.push(value());
        space();
        if (text[at] === ",") {
          at++;
          continue;
        }
        if (text[at] === "]") {
          at++;
          depth--;
          return list;
        }
        throw fail(words.json.expectedCommaOrBracket);
      }
    }
    if (c === '"') return string();
    for (const [word, meaning] of /** @type {const} */ ([["true", true], ["false", false], ["null", null]])) {
      if (text.startsWith(word, at)) {
        at += word.length;
        return meaning;
      }
    }
    const number = /-?(?:0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/y;
    number.lastIndex = at;
    const match = number.exec(text);
    if (match) {
      at = number.lastIndex;
      const read = Number(match[0]);
      onNumber?.(match[0], read);
      return read;
    }
    throw fail(words.json.expectedValue);
  };
  const ESCAPES = /** @type {Record<string, string>} */ ({ '"': '"', "\\": "\\", "/": "/", b: "\b", f: "\f", n: "\n", r: "\r", t: "\t" });
  const string = () => {
    at++;
    let out = "";
    for (;;) {
      if (at >= text.length) throw fail(words.json.textNeverEnds);
      const c = text.charAt(at);
      if (c === '"') {
        at++;
        return out;
      }
      if (c < " ") throw fail(words.json.controlInText);
      if (c !== "\\") {
        out += c;
        at++;
        continue;
      }
      const e = text[at + 1];
      if (e === "u") {
        const hex = text.slice(at + 2, at + 6);
        if (!/^[0-9a-fA-F]{4}$/.test(hex)) throw fail(words.json.shortUnicodeEscape);
        out += String.fromCharCode(parseInt(hex, 16));
        at += 6;
      } else if (e !== undefined && e in ESCAPES) {
        out += ESCAPES[e];
        at += 2;
      } else {
        throw fail(words.json.unknownEscape);
      }
    }
  };
  const result = value();
  space();
  if (at !== text.length) throw fail(words.json.moreAfterEnd);
  return result;
}

/**
 * A data file's JSON as the Lua that makes the same table: `return <value>`.
 * @param {string} name the file's name in the bundle
 * @param {Uint8Array} bytes
 * @returns {{ bytes: Uint8Array, warnings: string[] }}
 */
export function convertJson(name, bytes) {
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    throw new PackError(words.json.notUtf8(name));
  }
  /** @type {Set<string>} */
  const changed = new Set();
  /** @type {Set<string>} */
  const tooSmall = new Set();
  // As written, which says what the author meant: 1e-400 reads as 0 before the clock ever sees it.
  const judge = (/** @type {string} */ written, /** @type {number} */ value) => {
    const clocks = Math.fround(value);
    if (!Number.isFinite(clocks)) {
      throw new PackError(words.json.numberTooBig(name, written));
    }
    const nonzero = /[1-9]/.test(written.replace(/[eE].*$/, ""));
    if (nonzero && Math.abs(clocks) < FLOAT_SMALLEST) tooSmall.add(written);
  };
  const data = parseJson(text.replace(/^﻿/, ""), name, MAX_JSON_DEPTH, judge);
  // Registers in use where the next value is made: each open table, its list items not yet stored, and
  // the key of a member being made. Each value takes one more.
  let registers = 0;

  /** @param {JsonValue} value @returns {string} */
  const lua = (value) => {
    if (registers + 1 > LUA_MAX_REGISTERS) {
      throw new PackError(words.json.tooManyLists(name));
    }
    if (value === null) return "nil";
    if (typeof value === "boolean") return value ? "true" : "false";
    if (typeof value === "number") return number(value);
    if (typeof value === "string") return luaString(value, name);
    registers += 1;
    let out;
    if (Array.isArray(value)) {
      const items = [];
      for (const [i, item] of value.entries()) {
        const pending = i % LUA_LIST_FLUSH;
        registers += pending;
        items.push(lua(item));
        registers -= pending;
      }
      out = `{${items.join(", ")}}`;
    } else {
      // A member's key can take a register while its value is made, once a table has many.
      registers += 1;
      const members = Object.entries(value).map(([key, member]) => `${luaKey(key, name)} = ${lua(member)}`);
      registers -= 1;
      out = `{${members.join(", ")}}`;
    }
    registers -= 1;
    return out;
  };

  /** @param {number} value */
  const number = (value) => {
    // Lua reads -2147483648 as minus 2147483648, a decimal, as 2147483648 isn't a 32-bit whole number.
    if (value === -2147483648) return "(-2147483647 - 1)";
    if (Number.isInteger(value) && value >= -2147483648 && value <= 2147483647) return String(Object.is(value, -0) ? 0 : value);
    // One too small is warned of on its own (judge, above).
    if (Math.fround(value) !== value && Math.abs(Math.fround(value)) >= FLOAT_SMALLEST) changed.add(String(value));
    // A decimal, though it's whole: written so Lua reads it as one.
    const written = String(value);
    return /[.eE]/.test(written) ? written : `${written}.0`;
  };

  const out = `return ${lua(data)}\n`;
  const warnings = [];
  if (changed.size > 0) warnings.push(words.json.numbersChange(name, [...changed]));
  if (tooSmall.size > 0) warnings.push(words.json.numbersTooSmall(name, [...tooSmall]));
  return { bytes: new TextEncoder().encode(out), warnings };
}

/** A key as Lua writes it: a plain name where it can be, else in brackets. */
function luaKey(/** @type {string} */ key, /** @type {string} */ file) {
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(key) && !LUA_KEYWORDS.has(key) ? key : `[${luaString(key, file)}]`;
}

/** Text as a Lua string, every byte outside printable ASCII escaped, so the file reads the same anywhere. */
function luaString(/** @type {string} */ text, /** @type {string} */ file) {
  let out = '"';
  for (const c of text) {
    const code = /** @type {number} */ (c.codePointAt(0));
    if (code >= 0xd800 && code <= 0xdfff) throw new PackError(words.json.halfCharacter(file, code.toString(16)));
    if (c === '"') out += '\\"';
    else if (c === "\\") out += "\\\\";
    else if (c === "\n") out += "\\n";
    else if (c === "\r") out += "\\r";
    else if (c === "\t") out += "\\t";
    else if (code < 0x20 || code === 0x7f) out += `\\${String(code).padStart(3, "0")}`;
    else if (code > 0x7f) out += `\\u{${code.toString(16)}}`;
    else out += c;
  }
  return `${out}"`;
}
