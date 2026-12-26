// @ts-check
// The packer: makes a screen's folder into the .c944s file the clock takes, an uncompressed zip the
// clock reads in place. One copy, used three ways: the Packer page on the docs site (on the
// developer's own computer or phone, storing and sending nothing), its command line (cli.mjs), and
// the firmware's own build, which packs CLOCK, TIMER and MEDIA with it as any author's screen is
// packed.
//
// It refuses what the clock would refuse and says why, so a mistake shows up before the clock. The
// clock's rules it copies are held to the firmware's own constants by test/firmware.test.mjs, and its
// bytes to pack.py's, which it replaced, by test/golden.test.mjs. Plain JavaScript with JSDoc types,
// so Node runs it with no build step; the docs build type-checks it.
//
// An add-on is known on a clock by its ID, a UUID in manifest.json, whatever its file is called: a
// file with the same ID replaces it, settings and all. A manifest without one gets one on its first
// pack (`manifestText` is the manifest to keep from then on). The firmware's own screens are packed
// as built-ins: known by a key of the firmware's, they need no ID.
//
// Nobody writes or looks up the API version: a manifest that doesn't say one is packed for the
// newest, API_VERSION, written into the packed manifest alone. Never into the developer's own, where
// it would stay behind when the API moves on. A clock with older firmware refuses the file as
// needing an update, and the phone app says so.

import { FONT_SUFFIX, IMAGE_SUFFIX, assetProblem } from "./assets.mjs";
import { PackError } from "./errors.mjs";
import { convertFont, isFontName } from "./font.mjs";
import { helpProblem, isHelpName } from "./help.mjs";
import { IMAGE_MODES, convertImage, isImageName } from "./image.mjs";
import { convertJson, isJsonName } from "./json.mjs";
import { descriptionWarning, packedManifest } from "./manifest.mjs";
import { tenthsUp, words } from "./words.mjs";
import { zip } from "./zip.mjs";

export { PackError } from "./errors.mjs";
export { IMAGE_MODES } from "./image.mjs";
export { API_VERSION, DISTANCE_API_VERSION, KNOWN_FEATURES, MANIFEST_TEXT, MAX_DESCRIPTION_BYTES, MAX_MANIFEST_BYTES, MAX_MANIFEST_DEPTH, MAX_MANIFEST_VALUES, MAX_NET_HOST_CHARS, MAX_NET_HOSTS, NET_API_VERSION, OLDEST_API_VERSION, PRIVATE_HOST_ENDINGS, RESUME_API_VERSION, isNetHost, withNewId } from "./manifest.mjs";
export { HELP_ENDING, MAX_HELP_BYTES, helpProblem } from "./help.mjs";
export { unzip, zip } from "./zip.mjs";

export const MAX_ENTRIES = 32;
export const MAX_NAME_CHARS = 48;
/**
 * The most an add-on's file can be: what the store takes (test/firmware.test.mjs holds the two together),
 * and more than a clock's storage holds. A bundle bigger is refused, and a folder whose files come to more
 * before any is read (folder.mjs), by the firmware's own tools too.
 */
export const MAX_BUNDLE_BYTES = 4 * 1024 * 1024;

/** A size in MiB, as "4.0 MB": in tenths, rounded up (words.mjs's tenthsUp). */
const megabytes = (/** @type {number} */ bytes) => `${tenthsUp(bytes, 1024 * 1024)} MB`;

/**
 * What the Packer says of a folder whose files come to `bytes`, over MAX_BUNDLE_BYTES, as the firmware's own tools say it.
 * @param {number} bytes
 */
export function tooBigFolder(bytes) {
  return words.folder.tooBig(megabytes(bytes), megabytes(MAX_BUNDLE_BYTES));
}
const SAFE_NAME = /^[A-Za-z0-9_.\-/]+$/;

/** @typedef {import("./zip.mjs").PackFile} PackFile */
/**
 * @typedef {object} Packed
 * @property {Uint8Array} bundle the .c944s file
 * @property {string | undefined} id the add-on's ID, as its manifest says it (none for a built-in without one)
 * @property {string | undefined} manifestText the manifest with its new ID, on a first pack: to keep from now on
 * @property {string | undefined} idLine that ID as a line to add to manifest.json by hand, just after its first {
 * @property {string[]} warnings what the clock will do that the author may not expect
 */

/**
 * Packs a folder's files, each named as in the folder ("lib/maths.lua"), in any order. Pictures (.png,
 * .gif, .bmp), fonts (.bdf) and data (.json but the manifest) are converted to what the clock reads; a
 * picture is converted as the manifest's "images" says, if it names it. Each converted picture or font is
 * stored under its own name with the clock's ending after it (packedName), so a computer opening the
 * bundle doesn't take the clock's file for the picture it was, and a data file keeps its name: it's still
 * text. The clock finds each by the author's name, as bundle.image("logo.png").
 * @param {PackFile[]} files
 * @param {{ builtin?: boolean, newId?: () => string }} [options] `builtin`: one of the firmware's own
 *   screens, which needs no ID. `newId` makes the ID of a first pack (a test's fixed one).
 * @returns {Promise<Packed>}
 */
export async function pack(files, options = {}) {
  /** @type {Map<string, Uint8Array>} */
  const named = new Map();
  for (const file of files) {
    // Anything hidden stays out, and so does everything in a hidden folder, such as .git/.
    if (!file.name.split("/").some((part) => part.startsWith("."))) named.set(file.name, file.bytes);
  }
  // In order of name, which is the same everywhere, so the same files always make the same bytes.
  const names = [...named.keys()].sort();
  if (names.length > MAX_ENTRIES) throw new PackError(words.folder.tooManyFiles(names.length, MAX_ENTRIES));
  for (const required of ["main.lua", "manifest.json"]) {
    if (!named.has(required)) throw new PackError(words.folder.missing(required));
  }
  const { bytes, manifest, manifestText, idLine } = packedManifest(/** @type {Uint8Array} */ (named.get("manifest.json")), options);
  named.set("manifest.json", bytes);
  for (const name of names) checkNames(name, named);
  const modes = imageModes(manifest.images, names);
  /** @type {string[]} */
  const warnings = [];
  for (const name of names) {
    const bytes = /** @type {Uint8Array} */ (named.get(name));
    if (isImageName(name)) {
      const converted = await convertImage(name, bytes, modes.get(name));
      named.set(name, converted.bytes);
      warnings.push(...converted.warnings);
    } else if (isFontName(name)) {
      const converted = convertFont(name, bytes);
      named.set(name, converted.bytes);
      warnings.push(...converted.warnings);
    } else if (isJsonName(name)) {
      const converted = convertJson(name, bytes);
      named.set(name, converted.bytes);
      warnings.push(...converted.warnings);
    } else {
      const problem = assetProblem(name, bytes);
      if (problem) throw new PackError(`${name} ${problem}`);
      const helpWarning = isHelpName(name) ? helpProblem(bytes) : null;
      if (helpWarning) warnings.push(words.help.warning(name, helpWarning));
    }
  }
  const warning = descriptionWarning(manifest);
  if (warning) warnings.push(warning);
  const id = typeof manifest.id === "string" ? manifest.id : undefined;
  const packed = names.map((name) => ({ name: packedName(name), bytes: /** @type {Uint8Array} */ (named.get(name)) }));
  const bundle = zip(packed.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)));
  if (bundle.byteLength > MAX_BUNDLE_BYTES) {
    throw new PackError(words.pack.tooBig(megabytes(bundle.byteLength), megabytes(MAX_BUNDLE_BYTES)));
  }
  return { bundle, id, manifestText, idLine, warnings };
}

/**
 * Whether the Packer converts a file of this name, whatever its bytes: a picture (.png, .gif, .bmp), a
 * font (.bdf) or data (any .json but the manifest), the end of its name in any case. The firmware's own
 * tools keep a copy, for a folder they pack without Node, which their test holds to this one.
 * @param {string} name
 */
export function isConvertedName(name) {
  return isImageName(name) || isFontName(name) || isJsonName(name);
}

/**
 * The name a file of the folder has in the bundle: a picture's or font's own with the clock's ending after
 * it ("art/logo.png.c94i", "big.bdf.c94f"), any other file's its own.
 * @param {string} name
 */
export function packedName(name) {
  if (isImageName(name)) return name + IMAGE_SUFFIX;
  if (isFontName(name)) return name + FONT_SUFFIX;
  return name;
}

/**
 * The picture or font a name is what the Packer writes for ("logo.png" for "logo.png.c94i"), or null.
 * @param {string} name
 */
function convertedFrom(name) {
  for (const suffix of [IMAGE_SUFFIX, FONT_SUFFIX]) {
    const source = name.endsWith(suffix) ? name.slice(0, -suffix.length) : null;
    if (source !== null && packedName(source) === name) return source;
  }
  return null;
}

/**
 * Refuses a file of `folder` whose names won't do, in the bundle or as the Packer writes it: one the clock
 * would refuse (checkName), a picture or font whose converted name would be over its limit, one beside the
 * file the Packer makes of it, and what the Packer writes, not what it reads - a packed screen picked again:
 * a picture or font converted (its name says so, whatever its bytes), or data already written as Lua
 * ("return ...", which JSON never starts with).
 * @param {string} name
 * @param {Map<string, Uint8Array>} folder
 */
function checkNames(name, folder) {
  checkName(name);
  const packed = packedName(name);
  if (packed !== name && folder.has(packed)) throw new PackError(words.pack.convertedBeside(name, packed));
  if (packed.length > MAX_NAME_CHARS) throw new PackError(words.folder.convertedNameTooLong(name, packed, MAX_NAME_CHARS));
  // Names come in order, and a picture's own before the name the Packer writes for it, so one beside it is said above.
  const source = convertedFrom(name);
  const bytes = /** @type {Uint8Array} */ (folder.get(name));
  if (source !== null || (isJsonName(name) && String.fromCharCode(...bytes.subarray(0, 7)) === "return ")) {
    throw new PackError(words.pack.alreadyConverted(name));
  }
}

/**
 * How the manifest's "images" says to convert each picture it names: { "photo.png": "dither" }. A name
 * that isn't a picture in the folder, or a way the Packer hasn't, is a mistake to say now.
 * @param {unknown} images
 * @param {string[]} names
 * @returns {Map<string, string>}
 */
function imageModes(images, names) {
  /** @type {Map<string, string>} */
  const modes = new Map();
  if (images === undefined) return modes;
  if (images === null || typeof images !== "object" || Array.isArray(images)) {
    throw new PackError(words.manifest.imagesNotAnObject);
  }
  for (const [name, mode] of Object.entries(images)) {
    if (!names.includes(name) || !isImageName(name)) throw new PackError(words.manifest.imagesNotAPicture(name));
    if (typeof mode !== "string" || !IMAGE_MODES.includes(mode)) {
      throw new PackError(words.manifest.imagesBadMode(mode, name, IMAGE_MODES));
    }
    modes.set(name, mode);
  }
  return modes;
}

/**
 * As the clock's isSafeBundlePath: plain characters, and every part of the path a name, never
 * empty, . or .., so a file has one name and the clock finds it by that one.
 * @param {string} name
 */
export function checkName(name) {
  if (name.length > MAX_NAME_CHARS) throw new PackError(words.folder.nameTooLong(name, MAX_NAME_CHARS));
  if (!SAFE_NAME.test(name)) throw new PackError(words.folder.nameNotSafe(name));
  if (name.split("/").some((part) => part === "" || part === "." || part === "..")) {
    throw new PackError(words.folder.nameEmptyPart(name));
  }
}
