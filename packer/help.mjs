// @ts-check
// Help files (api 12): a setting's or a section's `info` names a Markdown file in the bundle, which the
// phone shows from the (i) beside it. The clock refuses a declaration naming one that breaks these rules,
// the same rules as here, and the Packer's tests hold the two to one list of cases. The Packer can't tell which .md files a
// screen names without running it, so it warns of every one that breaks them, and packs it: a README
// beside the screen is the author's own business until a setting names it.
import { words } from "./words.mjs";

export const MAX_HELP_BYTES = 4096;
export const HELP_ENDING = ".md";

/**
 * Whether the Packer reads this file as a help file: its name ends in .md.
 * @param {string} name
 */
export function isHelpName(name) {
  return name.endsWith(HELP_ENDING);
}

const UTF8 = new TextDecoder("utf-8", { fatal: true });

/**
 * Why these bytes can't be a help file, said after its name as the clock says it, or null: none, more than
 * MAX_HELP_BYTES, not UTF-8 or with a NUL in it, or a link, "](", to anything but an https:// address.
 * @param {Uint8Array} bytes
 * @returns {string | null}
 */
export function helpProblem(bytes) {
  if (bytes.byteLength === 0) return words.help.empty;
  if (bytes.byteLength > MAX_HELP_BYTES) return words.help.tooBig(MAX_HELP_BYTES);
  let text;
  try {
    text = UTF8.decode(bytes);
  } catch {
    return words.help.notText;
  }
  if (text.includes("\0")) return words.help.notText;
  for (let at = text.indexOf("]("); at !== -1; at = text.indexOf("](", at + 2)) {
    let target = at + 2;
    while (text[target] === " " || text[target] === "\t") target++;
    if (text.slice(target, target + 8).toLowerCase() !== "https://") return words.help.linkNotHttps;
  }
  return null;
}
