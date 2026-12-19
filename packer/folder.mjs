// @ts-check
// A screen's folder read from disk, as the packer's command line and the firmware's build read it.
import { lstatSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { PackError } from "./errors.mjs";
import { MAX_BUNDLE_BYTES, tooBigFolder } from "./pack.mjs";
import { words } from "./words.mjs";

/**
 * Why a file or folder can't be read, in plain words: a PackError, as the author can fix it.
 * @param {string} name as in the bundle, or the folder's own
 * @param {unknown} err what Node threw
 */
export function unreadable(name, err) {
  const code = /** @type {{ code?: unknown }} */ (err)?.code;
  const why =
    code === "EACCES" || code === "EPERM" ? words.folder.noPermissionToRead
    : code === "EISDIR" ? words.folder.isAFolder
    : null;
  return new PackError(words.folder.cantRead(name, why));
}

/**
 * Every file under `folder`, named as in a bundle, as the firmware's own tools find them (findFiles):
 * a link to a file is followed, a link to a folder isn't, and a broken link or a loop is left out. Nothing hidden is
 * read at all, a file or a folder (pack() leaves them out anyway). One that can't be read is a
 * PackError naming it. Files that come to more than a clock could hold are a PackError before any is
 * read, so a big folder picked by mistake costs nothing.
 * @param {string} folder
 * @returns {{ name: string, bytes: Uint8Array }[]}
 */
export function filesIn(folder) {
  /** @type {{ name: string, path: string, size: number }[]} */
  const found = [];
  const named = (/** @type {string} */ path) => relative(folder, path).split(sep).join("/") || ".";
  const walk = (/** @type {string} */ dir) => {
    let names;
    try {
      names = readdirSync(dir).sort();
    } catch (err) {
      throw unreadable(dir === folder ? words.folder.theFolder : `${named(dir)}/`, err);
    }
    for (const name of names) {
      if (name.startsWith(".")) continue;
      const path = join(dir, name);
      let link;
      try {
        link = lstatSync(path);
      } catch (err) {
        throw unreadable(named(path), err);
      }
      if (link.isDirectory()) {
        walk(path);
        continue;
      }
      let target;
      try {
        target = link.isSymbolicLink() ? statSync(path) : link;
      } catch {
        continue; // a broken link, or a loop
      }
      if (!target.isFile()) continue;
      found.push({ name: named(path), path, size: target.size });
    }
  };
  walk(folder);
  const total = found.reduce((sum, file) => sum + file.size, 0);
  if (total > MAX_BUNDLE_BYTES) throw new PackError(tooBigFolder(total));
  return found.map((file) => {
    try {
      return { name: file.name, bytes: new Uint8Array(readFileSync(file.path)) };
    } catch (err) {
      throw unreadable(file.name, err);
    }
  });
}
