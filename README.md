# Chrono944 SDK

Everything you need to write a screen for Chrono944, the replacement clock for the Porsche 944.

The docs are at https://docs.chrono944.com. This repository is made from the same build, once for
each firmware release; this copy is from firmware 1.0.27-beta.

## What's here

- `template/`: a screen to start from. Copy the folder, give it your own name, and change
  `main.lua` and `manifest.json`.
- `samples/`: finished screens to read and borrow from.
- `packer/`: packs a screen's folder into the `.c944s` file a clock installs. It needs Node.js 20
  or newer and nothing else:

  ```
  node packer/cli.mjs my_screen
  ```

  That writes `my_screen.c944s` beside the folder. The first time, it also writes the screen's
  new `id` into its `manifest.json`. The Packer page, https://docs.chrono944.com/pack, does the
  same in a browser.
- `docs/`: the whole reference in one Markdown file, `api.md` (`llms-full.txt` is the same file),
  and `llms.txt`, its index for AI tools.
- `types/chrono944.d.lua`: definitions for the Lua language server, so an editor completes calls
  and checks their arguments. Add the `types` folder to its `workspace.library`.

## Issues and pull requests

Issues are welcome: a call that doesn't do what the docs say, a sample that doesn't pack, a page
that's wrong or unclear. Pull requests aren't taken, because each release replaces what's here;
say what should change in an issue instead.

## Licences

The template and samples are MIT-0, so copy them into your own screens with no notice. The packer
and the definitions are MIT, and the docs CC BY 4.0. LICENSE.md has the details.
