// @ts-check
// The bundle's zip, as the clock reads it in place: written
// stored, byte for byte as the old pack.py wrote one; and a phone's zip of a screen's folder, read.
import { PackError } from "./errors.mjs";
import { words } from "./words.mjs";

/** @typedef {{ name: string, bytes: Uint8Array }} PackFile */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

/** A zip's (and a PNG's) CRC-32. @param {Uint8Array} bytes */
export function crc32(bytes) {
  let c = 0xffffffff;
  for (const byte of bytes) c = /** @type {number} */ (CRC_TABLE[(c ^ byte) & 0xff]) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// A fixed time, 2026-01-01 00:00, so the same files always make the same bytes.
const DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;
const VERSION = 20; // made by and needed to extract: 2.0, the system 0, as the clock's own bundles have always said
// Read and write for the owner (0o600 in the high half), as every bundle has said since the first.
const EXTERNAL_ATTRIBUTES = 0o600 << 16;

/**
 * A stored zip of `entries`, in their order: no compression, no data descriptors and no extra
 * fields, which is what the clock reads in place.
 * @param {PackFile[]} entries
 */
export function zip(entries) {
  const encoder = new TextEncoder();
  /** @type {Uint8Array[]} */
  const parts = [];
  /** @type {Uint8Array[]} */
  const central = [];
  let offset = 0;
  for (const { name, bytes } of entries) {
    const nameBytes = encoder.encode(name);
    // UTF-8 names are flagged; the packer's own names are plain ASCII.
    const flags = /^[\x00-\x7f]*$/.test(name) ? 0 : 0x800;
    const crc = crc32(bytes);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, VERSION, true);
    local.setUint16(6, flags, true);
    local.setUint16(8, 0, true);
    local.setUint16(10, 0, true);
    local.setUint16(12, DOS_DATE, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, bytes.byteLength, true);
    local.setUint32(22, bytes.byteLength, true);
    local.setUint16(26, nameBytes.byteLength, true);
    local.setUint16(28, 0, true);
    parts.push(new Uint8Array(local.buffer), nameBytes, bytes);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, VERSION, true);
    entry.setUint16(6, VERSION, true);
    entry.setUint16(8, flags, true);
    entry.setUint16(10, 0, true);
    entry.setUint16(12, 0, true);
    entry.setUint16(14, DOS_DATE, true);
    entry.setUint32(16, crc, true);
    entry.setUint32(20, bytes.byteLength, true);
    entry.setUint32(24, bytes.byteLength, true);
    entry.setUint16(28, nameBytes.byteLength, true);
    entry.setUint32(38, EXTERNAL_ATTRIBUTES, true);
    entry.setUint32(42, offset, true);
    central.push(new Uint8Array(entry.buffer), nameBytes);
    offset += 30 + nameBytes.byteLength + bytes.byteLength;
  }
  const centralSize = central.reduce((sum, part) => sum + part.byteLength, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);
  const out = new Uint8Array(offset + centralSize + 22);
  let at = 0;
  for (const part of [...parts, ...central, new Uint8Array(end.buffer)]) {
    out.set(part, at);
    at += part.byteLength;
  }
  return out;
}

// The most a zip of a screen may unpack to: the store's limit on a file, far more than the clock's
// storage holds, so a bundle a zip unpacks to is never cut short by it.
export const MAX_UNZIPPED_BYTES = 4 * 1024 * 1024;

/**
 * The files in a zip of a screen's folder, as a phone makes one (stored or deflated), named as in a
 * bundle: without the one folder they're all in, folders themselves, or what the zip tool adds
 * (__MACOSX/). Hidden files are left for pack() to leave out. Anything it can't read as that,
 * whole and unchanged, is a PackError: a zip64, sizes or places past its end, two files of one
 * name, bytes that don't match their CRC, or more than MAX_UNZIPPED_BYTES unpacked.
 * @param {Uint8Array} data
 * @returns {Promise<PackFile[]>}
 */
export async function unzip(data) {
  const notAZip = () => new PackError(words.zip.notAZip);
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let end = -1;
  for (let at = data.byteLength - 22; at >= Math.max(0, data.byteLength - 22 - 0xffff); at--) {
    if (view.getUint32(at, true) === 0x06054b50) {
      end = at;
      break;
    }
  }
  if (end < 0) throw notAZip();
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const decoder = new TextDecoder();
  /** @type {Map<string, Uint8Array>} */
  const files = new Map();
  let unpacked = 0;
  const tooBig = () => new PackError(words.zip.tooBig(MAX_UNZIPPED_BYTES / 1024 / 1024));
  for (let i = 0; i < count; i++) {
    if (at + 46 > data.byteLength || view.getUint32(at, true) !== 0x02014b50) throw notAZip();
    const flags = view.getUint16(at + 8, true);
    const method = view.getUint16(at + 10, true);
    const crc = view.getUint32(at + 16, true);
    const compressed = view.getUint32(at + 20, true);
    const size = view.getUint32(at + 24, true);
    const nameLength = view.getUint16(at + 28, true);
    const extraLength = view.getUint16(at + 30, true);
    const commentLength = view.getUint16(at + 32, true);
    const localAt = view.getUint32(at + 42, true);
    // Zip tools on Windows can write a backslash between folders.
    const name = decoder.decode(data.subarray(at + 46, at + 46 + nameLength)).replaceAll("\\", "/");
    at += 46 + nameLength + extraLength + commentLength;
    if (name.endsWith("/") || name.startsWith("__MACOSX/")) continue;
    if (compressed === 0xffffffff || size === 0xffffffff || localAt === 0xffffffff) throw new PackError(words.zip.zip64(name));
    if (flags & 0x1) throw new PackError(words.zip.password(name));
    if (files.has(name)) throw new PackError(words.zip.twoOfName(name));
    if (localAt + 30 > data.byteLength || view.getUint32(localAt, true) !== 0x04034b50) throw notAZip();
    const start = localAt + 30 + view.getUint16(localAt + 26, true) + view.getUint16(localAt + 28, true);
    if (start > data.byteLength || compressed > data.byteLength - start) throw notAZip();
    if (size > MAX_UNZIPPED_BYTES - unpacked) throw tooBig();
    const stored = data.subarray(start, start + compressed);
    let bytes;
    if (method === 0) bytes = stored;
    else if (method === 8) bytes = await inflate(stored, size, tooBig);
    else throw new PackError(words.zip.unknownMethod(name));
    if (bytes.byteLength !== size || crc32(bytes) !== crc) throw new PackError(words.zip.fileDamaged(name));
    unpacked += size;
    files.set(name, bytes);
  }
  const all = [...files].map(([name, bytes]) => ({ name, bytes }));
  // A zip of the folder holds the folder: its files go to the bundle's top level. A hidden file the
  // zip tool put beside it (.DS_Store) doesn't count.
  const shown = all.filter((f) => !f.name.split("/").some((part) => part.startsWith(".")));
  const first = shown[0];
  const top = first !== undefined && shown.every((f) => f.name.includes("/")) ? `${first.name.split("/")[0]}/` : null;
  if (top !== null && shown.every((f) => f.name.startsWith(top))) {
    return all.filter((f) => f.name.startsWith(top)).map((f) => ({ name: f.name.slice(top.length), bytes: f.bytes }));
  }
  return all;
}

/**
 * Deflated bytes unpacked, never more than `size` of them (the size the zip says), so a small zip
 * can't unpack to more than it claims; damaged data is a PackError.
 * @param {Uint8Array} stored
 * @param {number} size
 * @param {() => PackError} tooBig
 */
async function inflate(stored, size, tooBig) {
  const reader = new Blob([stored]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  const out = new Uint8Array(size);
  let filled = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.byteLength > size - filled) {
        await reader.cancel();
        throw tooBig();
      }
      out.set(value, filled);
      filled += value.byteLength;
    }
  } catch (err) {
    if (err instanceof PackError) throw err;
    throw new PackError(words.zip.damaged);
  }
  return out.subarray(0, filled);
}

