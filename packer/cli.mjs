#!/usr/bin/env node
// @ts-check
// The packer on the command line, as the firmware's build and our own tools run it:
//
//     node cli.mjs my_screen                  writes my_screen.c944s beside the folder
//     node cli.mjs my_screen -o out.c944s
//     node cli.mjs my_screen --builtin        one of the firmware's own screens: no id, nothing written
//     node cli.mjs my_screen --no-write       nothing written into the folder: the runner's way
//
// What it packs is pack.mjs's, exactly as the Packer page packs it. On a first pack it writes the new
// id into the folder's manifest.json, as the page does where the browser lets it, unless --no-write
// says to leave the folder alone, as the runner does when it packs a folder only to run it. A refusal
// writes nothing: a bundle already there stays as it was, and the manifest gains no id.
//
// Its exit says which: 0 packed, 1 refused (what the Packer refuses, said on stderr), 2 a wrong command
// line, 3 the Packer failed unexpectedly (a bug, or a broken copy of it: Node's account follows). The
// Packer's own code is loaded inside that, so a copy that won't load fails as 3, never as a refusal.
import { existsSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";

const EXIT_REFUSED = 1;
const EXIT_USAGE = 2;
const EXIT_FAILED = 3;

async function main(/** @type {string[]} */ args) {
  const usage = "usage: node cli.mjs <folder> [-o <out.c944s>] [--builtin] [--no-write]";
  const builtin = args.includes("--builtin");
  const noWrite = args.includes("--no-write");
  const rest = args.filter((a) => a !== "--builtin" && a !== "--no-write");
  const o = rest.indexOf("-o");
  const out = o >= 0 ? rest[o + 1] : undefined;
  const positional = rest.filter((_, i) => o < 0 || (i !== o && i !== o + 1));
  if (positional.length !== 1 || (o >= 0 && !out)) {
    console.error(usage);
    return EXIT_USAGE;
  }
  const folder = resolve(positional[0]);
  const target = out ? resolve(out) : join(dirname(folder), `${basename(folder)}.c944s`);
  /** @type {(new (message: string) => Error) | undefined} the refusal's class, once it's loaded */
  let PackError;
  try {
    ({ PackError } = await import("./errors.mjs"));
    const { words } = await import("./words.mjs");
    const { filesIn } = await import("./folder.mjs");
    const { pack } = await import("./pack.mjs");
    if (!existsSync(folder) || !statSync(folder).isDirectory()) throw new PackError(words.cli.notAFolder(String(positional[0])));
    const result = await pack(filesIn(folder), { builtin });
    for (const warning of result.warnings) console.error(`warning: ${warning}`);
    // A file that can't be written is the author's to fix, as one that can't be read is: said plainly.
    const writing = (/** @type {string} */ path, /** @type {() => void} */ write) => {
      try {
        write();
      } catch (err) {
        const code = /** @type {{ code?: unknown }} */ (err)?.code;
        const why = code === "ENOENT" ? words.cli.noSuchFolder : code === "EACCES" || code === "EPERM" || code === "EROFS" ? words.cli.noPermissionToWrite : null;
        throw new PackError(words.cli.cantWrite(path, why));
      }
    };
    // Each written aside and put in place only once it's whole, so nothing reads half of one: the bundle,
    // then the manifest with its new id, so a bundle that can't be written or put in place leaves the
    // folder as it was, and a manifest that can't be written leaves no bundle beside it.
    const partial = `${target}.tmp`;
    const manifestPath = join(folder, "manifest.json");
    const manifestPartial = join(folder, ".manifest.json.tmp"); // hidden, so a pack never takes it in
    const newManifest = noWrite ? undefined : result.manifestText;
    try {
      writing(out ?? target, () => writeFileSync(partial, result.bundle));
      if (newManifest !== undefined) {
        writing(join(positional[0], "manifest.json"), () => writeFileSync(manifestPartial, newManifest, "utf-8"));
      }
      writing(out ?? target, () => renameSync(partial, target));
      if (newManifest !== undefined) writing(join(positional[0], "manifest.json"), () => renameSync(manifestPartial, manifestPath));
    } finally {
      rmSync(partial, { force: true });
      rmSync(manifestPartial, { force: true });
    }
    console.log(`${target} (${result.bundle.byteLength} bytes)`);
    return 0;
  } catch (err) {
    if (PackError !== undefined && err instanceof PackError) {
      console.error(`error: ${err.message}`);
      return EXIT_REFUSED;
    }
    // Said here, not in words.mjs: it has to be said when the Packer's own modules won't load.
    console.error("error: the Packer failed unexpectedly:");
    console.error(err);
    return EXIT_FAILED;
  }
}

process.exitCode = await main(process.argv.slice(2));
