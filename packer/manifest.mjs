// @ts-check
// manifest.json as the clock reads it (held to the firmware's constants by test/firmware.test.mjs): its JSON, its rules and limits, and what the Packer adds to it, an ID on a
// first pack and the newest api where the author left it out.
import { PackError } from "./errors.mjs";
import { parseJson } from "./json.mjs";
import { words } from "./words.mjs";

export const MAX_MANIFEST_BYTES = 2048;
export const API_VERSION = 14;
export const MAX_MANIFEST_DEPTH = 4;
export const MAX_MANIFEST_VALUES = 32;
export const MANIFEST_TEXT = Object.freeze(["title", "description", "author", "version"]);
// The most of a description the clock keeps, in bytes of UTF-8: a longer one is cut at a whole word.
export const MAX_DESCRIPTION_BYTES = 255;
export const KNOWN_FEATURES = Object.freeze(["ecu", "media", "net", "distance", "drives"]);
/** The api that brought web requests and a manifest's "net" (held to the firmware's by test/firmware.test.mjs). */
export const NET_API_VERSION = 11;
/** The api that brought "distance" and "drives", what the phone counts of the car's miles (held to the firmware's by test/firmware.test.mjs). */
export const DISTANCE_API_VERSION = 13;
/** The api that brought a manifest's "resume" (held to the firmware's by test/firmware.test.mjs). */
export const RESUME_API_VERSION = 14;
/** The most sites "net" lists, and a site's longest (held to the firmware's by test/firmware.test.mjs). */
export const MAX_NET_HOSTS = 8;
export const MAX_NET_HOST_CHARS = 63;
/** What a site's host may never end in: names a phone finds on its own network, as the clock refuses them. */
export const PRIVATE_HOST_ENDINGS = Object.freeze([".local", ".lan", ".internal", ".home.arpa", ".localdomain", ".localhost"]);
/** The oldest api the clock runs (held to the firmware's by test/firmware.test.mjs): nothing older was published. */
export const OLDEST_API_VERSION = 8;
// An add-on's ID as the clock reads it: a UUID, in any case.
const ADDON_ID = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
/** The built-in screens' IDs (held to the firmware's by test/firmware.test.mjs): no add-on may take one. */
export const BUILT_IN_SCREEN_IDS = new Set([
  "7d858bd9-4844-4ec6-b14e-f00f52619464",
  "a3bb1b18-a3f8-47d0-95de-660b180e1ec8",
  "e138a3f4-a92e-46ca-8479-3bdf7ad9175a",
  "c58cf32f-07f8-426b-bd5f-cede8dc1caac",
  "a77f66ee-9c61-478f-95bc-068fd678e25f",
  "64782283-ff53-4b09-b7d9-461bcba0f7fa",
  "757e9c43-ec47-4f6f-8dc9-92ac2c3ccd9c",
  "910510e1-6728-4135-b5d3-ecc1fc42fa90",
]);

/** @typedef {import("./json.mjs").JsonObject} JsonObject */
/** @typedef {import("./json.mjs").JsonList} JsonList */
/** @typedef {import("./json.mjs").JsonValue} JsonValue */

/**
 * The manifest to pack, from the author's: with an ID on a first pack (`manifestText`, the author's
 * file from now on) and, where the author left it out, the newest api, written into the packed
 * manifest alone. Read once as the author wrote it and checked once as packed.
 * @param {Uint8Array} data the author's manifest.json
 * @param {{ builtin?: boolean, newId?: () => string }} options as pack()'s
 * @returns {{ bytes: Uint8Array, manifest: JsonObject, manifestText: string | undefined, idLine: string | undefined }}
 */
export function packedManifest(data, options) {
  const authored = readManifest(data);
  let text = authored.text;
  /** @type {string | undefined} */
  let manifestText;
  /** @type {string | undefined} */
  let idLine;
  /** @type {string[]} */
  const added = [];
  if (!options.builtin && !("id" in authored.manifest)) {
    // Its first pack: from now on this folder's add-on is the one with this ID.
    const newId = (options.newId ?? (() => globalThis.crypto.randomUUID()))();
    manifestText = withNewId(text, newId);
    // For a developer whose folder the Packer can't write: added just after the first {, with a
    // comma only where something follows it.
    idLine = `"id": "${newId}"${Object.keys(authored.manifest).length > 0 ? "," : ""}`;
    text = manifestText;
    added.push(words.manifest.anId);
  }
  if (!("api" in authored.manifest)) {
    text = withMember(text, `"api": ${API_VERSION}`);
    added.push(words.manifest.theApi);
  }
  const bytes = added.length > 0 ? new TextEncoder().encode(text) : data;
  return { bytes, manifest: checkManifest(bytes, added), manifestText, idLine };
}

/**
 * What the clock would refuse in a manifest's text, keys included, or null: \u0000, where the clock
 * ends text; a control character, C0, DEL or C1, which each reader drops in its own order; and half of
 * a UTF-16 pair.
 * @param {JsonValue} value
 * @returns {string | null}
 */
function textProblem(value) {
  if (Array.isArray(value)) {
    for (const item of value) {
      const problem = textProblem(item);
      if (problem) return problem;
    }
    return null;
  }
  if (value !== null && typeof value === "object") {
    for (const item of [...Object.keys(value), ...Object.values(value)]) {
      const problem = textProblem(item);
      if (problem) return problem;
    }
    return null;
  }
  if (typeof value !== "string") return null;
  for (const ch of value) {
    const point = /** @type {number} */ (ch.codePointAt(0));
    if (point === 0) return words.manifest.textHasNul;
    if (point < 0x20 || (point >= 0x7f && point <= 0x9f)) return words.manifest.textHasControl;
    if (point >= 0xd800 && point <= 0xdfff) return words.manifest.textHasHalfCharacter;
  }
  return null;
}

/**
 * Whether `host` is one a manifest's "net" may list, as the clock reads it:
 * lowercase letters, digits, "-" and ".", with a dot; labels that aren't empty and don't start or end
 * with "-"; a last label that isn't a number - all digits, or "0x" and hex digits, which a browser
 * reads as an IPv4 address (WHATWG URL, "ends in a number") - so no IP address in any spelling; up to
 * MAX_NET_HOST_CHARS; not localhost, nor ending in one of PRIVATE_HOST_ENDINGS.
 * @param {string} host
 */
export function isNetHost(host) {
  if (host.length === 0 || host.length > MAX_NET_HOST_CHARS || host === "localhost") return false;
  if (!/^[a-z0-9.-]+$/.test(host)) return false;
  const labels = host.split(".");
  if (labels.length < 2) return false;
  if (labels.some((label) => label.length === 0 || label.startsWith("-") || label.endsWith("-"))) return false;
  if (/^([0-9]+|0x[0-9a-f]*)$/.test(/** @type {string} */ (labels.at(-1)))) return false;
  return !PRIVATE_HOST_ENDINGS.some((ending) => host.endsWith(ending));
}

/**
 * A manifest's "net" checked as the clock checks it, or a PackError.
 * @param {JsonObject} manifest
 * @param {number} api
 * @param {readonly string[]} features
 */
function checkNet(manifest, api, features) {
  const usesNet = features.includes("net");
  if (("net" in manifest || usesNet) && api < NET_API_VERSION) throw new PackError(words.manifest.netNeedsApi(NET_API_VERSION));
  if (!("net" in manifest)) return;
  if (!usesNet) throw new PackError(words.manifest.netNeedsUses);
  const net = manifest.net;
  if (!Array.isArray(net) || net.length > MAX_NET_HOSTS) throw new PackError(words.manifest.netNotAList(MAX_NET_HOSTS));
  /** @type {Set<string>} */
  const seen = new Set();
  for (const host of net) {
    if (typeof host !== "string") throw new PackError(words.manifest.netNotAList(MAX_NET_HOSTS));
    if (!isNetHost(host)) throw new PackError(words.manifest.netNotAHost(host, MAX_NET_HOST_CHARS));
    if (seen.has(host)) throw new PackError(words.manifest.netNotAList(MAX_NET_HOSTS));
    seen.add(host);
  }
}

/**
 * "distance" and "drives" in uses, checked as the clock checks them, or a PackError.
 * @param {number} api
 * @param {readonly string[]} features
 */
function checkDistance(api, features) {
  if (api >= DISTANCE_API_VERSION || !(features.includes("distance") || features.includes("drives"))) return;
  throw new PackError(words.manifest.distanceNeedsApi(DISTANCE_API_VERSION));
}

/**
 * "resume", checked as the clock checks it, or a PackError.
 * @param {JsonObject} manifest
 * @param {number} api
 */
function checkResume(manifest, api) {
  if (!("resume" in manifest)) return;
  if (api < RESUME_API_VERSION) throw new PackError(words.manifest.resumeNeedsApi(RESUME_API_VERSION));
  if (typeof manifest.resume !== "boolean") throw new PackError(words.manifest.resumeNotABoolean);
}

/** @param {JsonValue} value @returns {number} */
function depthOf(value) {
  if (Array.isArray(value)) return 1 + Math.max(0, ...value.map(depthOf));
  if (value !== null && typeof value === "object") return 1 + Math.max(0, ...Object.values(value).map(depthOf));
  return 0;
}

/**
 * Values as the clock counts them before it parses: one for the whole, and one for each comma and
 * opening bracket outside text.
 * @param {Uint8Array} data
 */
function valuesOf(data) {
  let values = 1;
  let inText = false;
  let skip = false;
  for (const byte of data) {
    if (skip) skip = false;
    else if (inText) {
      if (byte === 0x5c) skip = true;
      else if (byte === 0x22) inText = false;
    } else if (byte === 0x22) inText = true;
    else if (byte === 0x5b || byte === 0x7b || byte === 0x2c) values++;
  }
  return values;
}

/**
 * A manifest's text (a BOM kept, as the file has it) and what it says, or a PackError for one that
 * isn't a JSON object in UTF-8 within the clock's size and values.
 * @param {Uint8Array} data
 * @param {string[]} [added] what the Packer added to the author's file, for the limits' messages
 * @returns {{ text: string, manifest: JsonObject }}
 */
function readManifest(data, added = []) {
  // The author's file was read within the limits before anything was added, so what takes the
  // packed one over is what the Packer added: say that, never a size the author's file doesn't have.
  const adds = words.manifest.adds(added);
  if (data.byteLength > MAX_MANIFEST_BYTES) {
    throw new PackError(adds ? words.manifest.tooBigAdded(MAX_MANIFEST_BYTES, adds) : words.manifest.tooBig(data.byteLength, MAX_MANIFEST_BYTES));
  }
  if (valuesOf(data) > MAX_MANIFEST_VALUES) {
    throw new PackError(adds ? words.manifest.tooManyValuesAdded(MAX_MANIFEST_VALUES, adds) : words.manifest.tooManyValues(MAX_MANIFEST_VALUES));
  }
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(data);
  } catch {
    throw new PackError(words.manifest.notUtf8);
  }
  const manifest = parseJson(text.replace(/^\uFEFF/, ""), "manifest.json");
  if (manifest === null || typeof manifest !== "object" || Array.isArray(manifest)) throw new PackError(words.manifest.notAnObject);
  return { text, manifest };
}

/**
 * The manifest as the clock reads it, or a PackError saying what the clock would refuse.
 * @param {Uint8Array} data
 * @param {string[]} added what the Packer added to the author's file
 * @returns {JsonObject}
 */
function checkManifest(data, added) {
  const { manifest } = readManifest(data, added);
  const problem = textProblem(manifest);
  if (problem) throw new PackError(words.manifest.textProblem(problem));
  // Any whole-valued number, as the clock takes it ("so 1.0 is 1").
  const api = manifest.api;
  if (typeof api !== "number" || !Number.isInteger(api)) throw new PackError(words.manifest.apiNotWhole);
  if (api > API_VERSION) throw new PackError(words.manifest.apiTooNew(api, API_VERSION));
  if (api < OLDEST_API_VERSION) throw new PackError(words.manifest.apiTooOld(api, OLDEST_API_VERSION));
  if (depthOf(manifest) > MAX_MANIFEST_DEPTH) throw new PackError(words.manifest.tooDeep);
  // What the screen uses, as the clock reads it; API 7's name says what it is now.
  const key = "uses";
  if ("features" in manifest) throw new PackError(words.manifest.featuresIsUses);
  const features = key in manifest ? manifest[key] : [];
  if (!Array.isArray(features) || !features.every((item) => typeof item === "string")) throw new PackError(words.manifest.notAListOfText(key));
  const unknown = [...new Set(/** @type {string[]} */ (features))].filter((f) => !KNOWN_FEATURES.includes(f)).sort();
  if (unknown.length > 0) throw new PackError(words.manifest.usesUnknown(unknown));
  checkNet(manifest, api, /** @type {string[]} */ (features));
  checkDistance(api, /** @type {string[]} */ (features));
  checkResume(manifest, api);
  for (const field of MANIFEST_TEXT) {
    if (field in manifest && typeof manifest[field] !== "string") throw new PackError(words.manifest.notText(field));
  }
  if ("id" in manifest && !(typeof manifest.id === "string" && ADDON_ID.test(manifest.id))) {
    throw new PackError(words.manifest.idNotAUuid);
  }
  if ("id" in manifest && BUILT_IN_SCREEN_IDS.has(manifest.id.toLowerCase())) {
    throw new PackError(words.manifest.idIsBuiltIns);
  }
  return manifest;
}

/**
 * What to say of a description the clock will cut, or null. The clock keeps its bytes of UTF-8
 * after leaving out control characters, and cuts at a whole word.
 * @param {JsonObject} manifest
 */
export function descriptionWarning(manifest) {
  // Control characters were refused already (textProblem), so this is the size Chrono944 keeps.
  const description = typeof manifest.description === "string" ? manifest.description : "";
  const size = new TextEncoder().encode(description).byteLength;
  if (size <= MAX_DESCRIPTION_BYTES) return null;
  return words.manifest.descriptionCut(size, MAX_DESCRIPTION_BYTES);
}

/**
 * The manifest's text with an "id" first in it. Everything the author wrote stays as they wrote it:
 * indented as the line after the brace is, if it's on a line of its own.
 * @param {string} text
 * @param {string} newId
 */
export function withNewId(text, newId) {
  return withMember(text, `"id": "${newId}"`);
}

/**
 * The manifest's text with `member` first in it, written as withNewId writes an id.
 * @param {string} text
 * @param {string} member
 */
function withMember(text, member) {
  const brace = text.indexOf("{");
  const rest = text.slice(brace + 1);
  let written;
  if (rest.trim().startsWith("}")) {
    written = `${text.slice(0, brace + 1)}${member}${rest}`;
  } else {
    const cut = rest.indexOf("\n");
    // The rest of the brace's own line, and the line after it, if there is one.
    const first = cut < 0 ? rest : rest.slice(0, cut);
    const next = cut < 0 ? null : rest.slice(cut + 1);
    const indent = next !== null && !first.trim() ? /** @type {RegExpMatchArray} */ (/^[ \t]*/.exec(next))[0] : "";
    const newline = text.includes("\r\n") ? "\r\n" : "\n";
    const lead = indent || !first.trim() ? newline + indent : "";
    written = `${text.slice(0, brace + 1)}${lead}${member},${lead ? "" : " "}${rest}`;
  }
  return written;
}
