// @ts-check
// Every word the Packer says: what it refuses and what it warns of, as the Packer page, the
// Playground's console and the command line show them. The page, the command line and the firmware's
// build all load the Packer's modules as they are, so their words live here, one file to read them all
// in. A word with a reason ("why") or a fault ("what") is said after the sentence that names the file.
// The command line's own frame (its usage, "error:" and "warning:", and what it says when the Packer
// itself won't load) stays in cli.mjs, which has to say it even when this file can't be loaded.

/**
 * `bytes` in tenths of `unit` bytes, rounded up, as "4.0" or "16.1", so a size only just over a limit
 * never reads as the limit itself; counted in whole numbers, as the firmware's own tools count them, so
 * all say the same of any size.
 * @param {number} bytes
 * @param {number} unit
 */
export function tenthsUp(bytes, unit) {
  const tenths = Math.floor((bytes * 10 + unit - 1) / unit);
  return `${Math.floor(tenths / 10)}.${tenths % 10}`;
}

/** Choices in quotes, as "threshold" or "dither". */
const quotedOr = (/** @type {readonly string[]} */ choices) => choices.map((c) => `"${c}"`).join(" or ");

export const words = Object.freeze({
  // manifest.json, as the clock reads it (manifest.mjs).
  manifest: Object.freeze({
    // What the Packer adds to the author's manifest, said in a limit's message as "with an id and the
    // api the Packer adds".
    anId: "an id",
    theApi: "the api",
    adds: (/** @type {readonly string[]} */ added) => (added.length > 0 ? ` with ${added.join(" and ")} the Packer adds` : ""),
    tooBigAdded: (/** @type {number} */ max, /** @type {string} */ adds) => `manifest.json would be over ${max} bytes${adds}: make it a little shorter`,
    tooBig: (/** @type {number} */ size, /** @type {number} */ max) => `manifest.json is ${size} bytes, and the limit is ${max}`,
    tooManyValuesAdded: (/** @type {number} */ max, /** @type {string} */ adds) =>
      `manifest.json would hold more than ${max} values${adds}, and the clock reads ${max} at most`,
    tooManyValues: (/** @type {number} */ max) => `manifest.json holds too many values: the clock reads ${max} at most`,
    notUtf8: "manifest.json isn't UTF-8",
    notAnObject: "manifest.json must be a JSON object, in { }",
    // Its text, keys included, said after "manifest.json: ".
    textProblem: (/** @type {string} */ problem) => `manifest.json: ${problem}`,
    textHasNul: "text has \\u0000 in it",
    textHasControl: "text has a control character in it, such as a line break or a tab",
    textHasHalfCharacter: "text has half of a character in it",
    apiNotWhole: "api in manifest.json must be a whole number: leave it out, and the Packer packs for the newest",
    apiTooNew: (/** @type {number} */ api, /** @type {number} */ newest) => `manifest.json asks for api ${api}, and this version knows up to ${newest}`,
    apiTooOld: (/** @type {number} */ api, /** @type {number} */ oldest) =>
      `manifest.json asks for api ${api}, and the clock runs api ${oldest} and newer: write the screen for the API these docs describe, then leave api out`,
    tooDeep: "manifest.json is nested too deeply",
    featuresIsUses: "features in manifest.json is uses from api 8",
    notAListOfText: (/** @type {string} */ key) => `${key} in manifest.json must be a list of text`,
    usesUnknown: (/** @type {readonly string[]} */ unknown) => `manifest.json uses what the clock doesn't have: ${unknown.map((f) => `"${f}"`).join(", ")}`,
    notText: (/** @type {string} */ field) => `${field} in manifest.json must be text`,
    idNotAUuid: "id in manifest.json must be a UUID, like 3f2a8c1e-5b7d-4e9a-9c61-0d4b2f7e8a13: remove it, and packing writes a new one",
    idIsBuiltIns: "id in manifest.json is a built-in screen's: remove it, and packing writes one of the screen's own",
    // Its "net", the sites a screen's web requests go to (api 11), as the clock reads it.
    netNotAList: (/** @type {number} */ most) => `net in manifest.json must be a list of up to ${most} sites, each once`,
    netNotAHost: (/** @type {string} */ host, /** @type {number} */ most) =>
      `net in manifest.json names ${JSON.stringify(host)}, which isn't a public site's host: lowercase, with a dot, up to ${most} characters, no scheme, port or path`,
    netNeedsUses: `net in manifest.json needs "net" in uses`,
    netNeedsApi: (/** @type {number} */ api) => `net in manifest.json needs api ${api} or newer`,
    // "distance" or "drives" in its uses, before the api that brought them.
    distanceNeedsApi: (/** @type {number} */ api) => `distance and drives in manifest.json need api ${api} or newer`,
    resumeNeedsApi: (/** @type {number} */ api) => `resume in manifest.json needs api ${api} or newer`,
    resumeNotABoolean: "resume in manifest.json must be true or false",
    // A warning: a description longer than the clock keeps.
    descriptionCut: (/** @type {number} */ size, /** @type {number} */ max) =>
      `description in manifest.json is ${size} bytes, and Chrono944 keeps ${max} (about 250 characters): it will cut it at a whole word`,
    // Its "images", which says how to convert some of the pictures (pack.mjs).
    imagesNotAnObject: `manifest.json: "images" should name pictures and how to convert each, like {"photo.png": "dither"}`,
    imagesNotAPicture: (/** @type {string} */ name) => `manifest.json: "images" names ${name}, which isn't a picture in the folder`,
    imagesBadMode: (/** @type {unknown} */ mode, /** @type {string} */ name, /** @type {readonly string[]} */ modes) =>
      `manifest.json: "images" says ${JSON.stringify(mode)} for ${name}: use ${quotedOr(modes)}`,
  }),

  // The folder and its files' names (pack.mjs, folder.mjs).
  folder: Object.freeze({
    tooManyFiles: (/** @type {number} */ count, /** @type {number} */ max) => `${count} files, and a bundle holds ${max} at most`,
    missing: (/** @type {string} */ required) => `the folder has no ${required} at its top level`,
    nameTooLong: (/** @type {string} */ name, /** @type {number} */ max) => `${name}: names can be ${max} characters at most`,
    nameNotSafe: (/** @type {string} */ name) => `${name}: names can only use letters, digits, dots, dashes and underscores`,
    nameEmptyPart: (/** @type {string} */ name) => `${name}: a folder in a name can't be empty, . or ..`,
    // A file or folder that can't be read, and why, if it's known: "can't read secret.txt: you don't
    // have permission to read it". The folder picked is "the folder".
    theFolder: "the folder",
    cantRead: (/** @type {string} */ name, /** @type {string | null} */ why) => `can't read ${name}${why ? `: ${why}` : ""}`,
    noPermissionToRead: "you don't have permission to read it",
    isAFolder: "it's a folder",
    // Sizes, each as "4.0 MB" (pack.mjs's megabytes).
    tooBig: (/** @type {string} */ size, /** @type {string} */ max) => `its files come to ${size}, and an add-on can be ${max} at most: is this the screen's own folder?`,
    // A picture or font whose name, once converted (pack.mjs's packedName), is over the clock's limit.
    convertedNameTooLong: (/** @type {string} */ name, /** @type {string} */ packed, /** @type {number} */ max) =>
      `${name} becomes ${packed} once converted, and names can be ${max} characters at most`,
  }),

  // Packing it (pack.mjs, assets.mjs).
  pack: Object.freeze({
    alreadyConverted: (/** @type {string} */ name) => `${name} is already converted for the clock: pick the screen's own folder, not a packed one`,
    // A picture or font beside the file the Packer would write for it.
    convertedBeside: (/** @type {string} */ name, /** @type {string} */ packed) =>
      `the folder has both ${name} and ${packed}, which is what the Packer makes of ${name}: take ${packed} out`,
    // A file put in as it is, named as the clock's own picture or font file and not one, said after its name.
    notAPictureFile: "is named as the clock's picture file (.c94i) and isn't one: give the Packer the picture itself (.png, .gif or .bmp)",
    notAFontFile: "is named as the clock's font file (.c94f) and isn't one: give the Packer the font itself (.bdf)",
    tooBig: (/** @type {string} */ size, /** @type {string} */ max) => `it would be ${size} packed, and an add-on can be ${max} at most`,
  }),

  // Pictures: PNG, BMP and GIF (image.mjs).
  image: Object.freeze({
    badMode: (/** @type {string} */ name, /** @type {string} */ mode, /** @type {readonly string[]} */ modes) =>
      `${name}: "${mode}" isn't a way to convert a picture: use ${quotedOr(modes)}`,
    // `kind` is the format its name says, or none.
    notAPicture: (/** @type {string} */ name, /** @type {string | undefined} */ kind) => `${name} isn't a ${kind ?? "PNG, BMP or GIF"} picture`,
    tooWide: (/** @type {string} */ name, /** @type {number} */ width, /** @type {number} */ max) =>
      `${name} is ${width} pixels wide; pictures are at most ${max} a side: resize it`,
    tooTall: (/** @type {string} */ name, /** @type {number} */ height, /** @type {number} */ max) =>
      `${name} is ${height} pixels tall; pictures are at most ${max} a side: resize it`,
    tooBig: (/** @type {string} */ name, /** @type {string} */ kb, /** @type {number} */ maxKb) =>
      `${name} would take ${kb} KB on the clock, and a picture can take ${maxKb} KB at most: use fewer frames or smaller ones`,
    pngFeature: (/** @type {string} */ name, /** @type {string} */ chunk) => `${name} uses a PNG feature the Packer doesn't know (${chunk}): save it again as a plain PNG`,
    os2Bitmap: (/** @type {string} */ name) => `${name} is an old OS/2 bitmap the Packer can't read: save it as a Windows BMP`,
    rle: (/** @type {string} */ name) => `${name} is compressed (RLE): save it uncompressed`,
    // `format` is JPEG or PNG.
    holdsAnother: (/** @type {string} */ name, /** @type {string} */ format) => `${name} holds a ${format} inside it: save it as an uncompressed BMP`,
    bitsAPixel: (/** @type {string} */ name, /** @type {number} */ depth) =>
      `${name} has ${depth} bits a pixel, which the Packer can't read: save it as 1, 4, 8, 16, 24 or 32`,
    tooManyFrames: (/** @type {string} */ name, /** @type {number} */ max) => `${name} has more than ${max} frames; an animation can have ${max} at most`,
    // A file of its format that's damaged, `kind` being PNG, BMP or GIF, and why, one of those below.
    notWhole: (/** @type {string} */ name, /** @type {string} */ kind, /** @type {string} */ why) => `${name} isn't a whole ${kind}: ${why}`,
    cutShort: "it's cut short",
    damaged: "it's damaged",
    chunkChecksum: (/** @type {string} */ chunk) => `it's damaged (its ${chunk} chunk's checksum doesn't match)`,
    noHeaderFirst: "it doesn't start with its header",
    headerDamaged: "its header is damaged",
    paletteDamaged: "its palette is damaged",
    noPalette: "it has no palette",
    noPictureData: "it has no picture data",
    dataDamaged: "its picture data is damaged",
    dataCutShort: "its picture data is cut short",
    unknownFilter: "its picture data is damaged (a row has an unknown filter)",
    colourNotInPalette: "it names a colour its palette doesn't have",
    masksDamaged: "its colour masks are damaged",
    unknownCompression: "its compression is one the Packer doesn't know",
    noSize: "its picture has no size",
    frameTooBig: (/** @type {number} */ max) => `a frame of it is bigger than ${max} a side`,
    noPicture: "it has no picture in it",
    // Warnings.
    animatedPng: (/** @type {string} */ name) => `${name} is animated: only its first picture is used, since an animation needs to be a GIF`,
    endsEarly: (/** @type {string} */ name) => `${name}: a frame's picture data ends early, so its last pixels show what was under them`,
  }),

  // Fonts: BDF (font.mjs). A character is shown as its own text in quotes ("A"), or as `aCharacter`
  // where its code isn't known yet.
  font: Object.freeze({
    aCharacter: "a character",
    notBdf: (/** @type {string} */ name) => `${name} isn't a BDF font (it should start with STARTFONT)`,
    // A line whose numbers after its keyword are missing or not whole: "BBX needs 4 whole numbers".
    lineNeeds: (/** @type {string} */ name, /** @type {string} */ keyword, /** @type {number} */ count, /** @type {string} */ line) =>
      `${name}: ${keyword} needs ${count === 1 ? "a whole number" : `${count} whole numbers`}: "${line}"`,
    negativeBox: (/** @type {string} */ name, /** @type {number} */ width, /** @type {number} */ height) =>
      `${name}: a character's BBX is ${width} by ${height}: a size can't be negative`,
    characterTooWide: (/** @type {string} */ name, /** @type {string} */ shown, /** @type {number} */ width, /** @type {number} */ max) =>
      `${name}: ${shown} is ${width} pixels wide; a character is at most ${max}`,
    characterTooTall: (/** @type {string} */ name, /** @type {string} */ shown, /** @type {number} */ height, /** @type {number} */ max) =>
      `${name}: ${shown} is ${height} pixels tall; a character is at most ${max}`,
    bbxAfterBitmap: (/** @type {string} */ name) => `${name}: a character's BBX comes after its BITMAP`,
    bitmapBeforeBbx: (/** @type {string} */ name) => `${name}: a character's BITMAP comes before its BBX`,
    twoBitmaps: (/** @type {string} */ name) => `${name}: a character has two BITMAPs`,
    cutShort: (/** @type {string} */ name, /** @type {string} */ shown) => `${name} is cut short: ${shown}'s bitmap runs past the end of the file`,
    badRow: (/** @type {string} */ name, /** @type {string} */ row) => `${name}: a character's bitmap row "${row}" is too short or isn't hex`,
    neverEndsBefore: (/** @type {string} */ name, /** @type {string} */ keyword) => `${name}: a character never ends (no ENDCHAR before the next ${keyword})`,
    neverEnds: (/** @type {string} */ name) => `${name}: a character never ends (no ENDCHAR)`,
    noEncodingOrBbx: (/** @type {string} */ name) => `${name}: a character has no ENCODING or no BBX`,
    noPrintable: (/** @type {string} */ name) => `${name} has none of the printable ASCII characters, 32 to 126, which are what the clock draws`,
    heightUnknown: (/** @type {string} */ name) => `${name} says neither FONT_ASCENT and FONT_DESCENT nor a FONTBOUNDINGBOX, so its height is unknown`,
    noHeight: (/** @type {string} */ name) => `${name} has no height`,
    tooTall: (/** @type {string} */ name, /** @type {number} */ height, /** @type {number} */ max) => `${name} is ${height} pixels tall; fonts are at most ${max}`,
    advance: (/** @type {string} */ name, /** @type {string} */ shown, /** @type {number} */ advance) =>
      `${name}: ${shown} moves on ${advance} pixels; the most is 255, and it can't go back`,
    left: (/** @type {string} */ name, /** @type {string} */ shown, /** @type {number} */ left) =>
      `${name}: ${shown} starts ${left} pixels from where it's drawn; the most is 127 either way`,
    tooBig: (/** @type {string} */ name, /** @type {string} */ kb, /** @type {number} */ maxKb) =>
      `${name} packs to ${kb} KB; a font is at most ${maxKb} KB: make it smaller or narrower`,
    // Warnings.
    cut: (/** @type {string} */ name) => `${name}: some characters reach above or below the font's height, and are cut to it`,
    // The characters it hasn't, in order, the first eight named.
    missing: (/** @type {string} */ name, /** @type {readonly string[]} */ missing) => {
      const some = missing.slice(0, 8).map((c) => (c === " " ? "space" : c)).join(" ");
      const others = missing.length > 8 ? ` and ${missing.length - 8} others` : "";
      const instead = missing.includes("?") ? "nothing" : 'its "?"';
      return `${name} has no ${some}${others}: the clock draws ${instead} for those`;
    },
  }),

  // JSON: manifest.json and data files (json.mjs).
  json: Object.freeze({
    // Where it stops being JSON, and what it found there, one of those below.
    notValid: (/** @type {string} */ file, /** @type {string} */ what, /** @type {number} */ character) =>
      `${file} isn't valid JSON: ${what} at character ${character}`,
    expectedKey: "expected a key in quotes",
    expectedColon: "expected ':'",
    expectedCommaOrBrace: "expected ',' or '}'",
    expectedCommaOrBracket: "expected ',' or ']'",
    expectedValue: "expected a value",
    textNeverEnds: "text that never ends",
    controlInText: "a control character written in text",
    shortUnicodeEscape: "a \\u without four hex digits",
    unknownEscape: "an escape JSON doesn't have",
    moreAfterEnd: "more after the end",
    tooDeep: (/** @type {string} */ file, /** @type {number} */ max) => `${file} goes more than ${max} lists or objects deep`,
    keyTwice: (/** @type {string} */ file, /** @type {string} */ key) => `${file}: "${key}" is given twice`,
    notUtf8: (/** @type {string} */ name) => `${name} isn't UTF-8 text`,
    numberTooBig: (/** @type {string} */ name, /** @type {string} */ written) => `${name}: ${written} is too big a number for the clock, whose numbers go to about 3.4e38`,
    tooManyLists: (/** @type {string} */ name) => `${name} has too many long lists inside each other for the clock: split it, or make the inner lists objects`,
    halfCharacter: (/** @type {string} */ file, /** @type {string} */ hex) => `${file} has text with half a character (a lone \\u${hex})`,
    // Warnings, of numbers the clock reads a little differently: the first three named.
    numbersChange: (/** @type {string} */ name, /** @type {readonly string[]} */ numbers) =>
      `${name}: the clock keeps numbers to about 7 digits, so ${numbers.slice(0, 3).join(", ")}${numbers.length > 3 ? " and others" : ""} will read a little differently`,
    numbersTooSmall: (/** @type {string} */ name, /** @type {readonly string[]} */ numbers) => {
      const many = numbers.length > 1;
      return `${name}: ${numbers.slice(0, 3).join(", ")}${numbers.length > 3 ? " and others" : ""} ${many ? "are" : "is"} too near 0 for the clock, whose numbers go down to about 1.2e-38, so ${many ? "they" : "it"} may read as 0`;
    },
  }),

  // A help file (help.mjs), said after its name as the clock says it. The Packer warns of one that breaks
  // them, as "help/units.md is over 4096 bytes: a setting naming it as its info won't load".
  help: Object.freeze({
    empty: "is empty",
    tooBig: (/** @type {number} */ max) => `is over ${max} bytes`,
    notText: "isn't UTF-8 text",
    linkNotHttps: "has a link that doesn't start with https://",
    warning: (/** @type {string} */ name, /** @type {string} */ problem) => `${name} ${problem}: a setting naming it as its info won't load`,
  }),

  // A zip of a screen's folder, picked on the Packer page (zip.mjs).
  zip: Object.freeze({
    notAZip: "That file isn't a zip of a screen's folder",
    tooBig: (/** @type {number} */ maxMb) => `That zip unpacks to more than ${maxMb} MB`,
    damaged: "That zip is damaged",
    zip64: (/** @type {string} */ name) => `${name}: zip64 isn't read: make the zip again with your computer's or phone's own zip`,
    password: (/** @type {string} */ name) => `${name}: the zip is locked with a password`,
    twoOfName: (/** @type {string} */ name) => `${name}: the zip holds two files of that name`,
    unknownMethod: (/** @type {string} */ name) => `${name}: the zip is packed in a way the Packer can't read; make it again with your computer's or phone's own zip`,
    fileDamaged: (/** @type {string} */ name) => `${name}: the zip is damaged`,
  }),

  // The command line's refusals (cli.mjs), said after its "error: ".
  cli: Object.freeze({
    notAFolder: (/** @type {string} */ given) => `${given} isn't a folder`,
    cantWrite: (/** @type {string} */ path, /** @type {string | null} */ why) => `can't write ${path}${why ? `: ${why}` : ""}`,
    noSuchFolder: "its folder doesn't exist",
    noPermissionToWrite: "you don't have permission to write there",
  }),
});
