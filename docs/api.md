# Chrono944 screen API

The reference, from firmware 1.0.28-beta. Online: https://docs.chrono944.com

# Getting started

Chrono944 is a replacement clock for the Porsche 944. Besides telling the time, it shows screens: the clock's own, and add-ons that anyone can write. A screen is a small Lua program that draws on the clock's panel. It's packed into one file with any pictures and text it needs, and the phone app adds that file to a clock.

## The clock

The panel is 128x52 amber pixels. Each pixel is lit or not, and (0, 0) is the top left. There are three buttons under it: A on the left, B in the middle and C on the right. [Buttons](https://docs.chrono944.com/guide/buttons) covers what a screen can do with them.

## Example screen

A screen is as basic as a folder holding two files:

```
my_screen/
  main.lua        <-- # what it draws and does
  manifest.json   <-- # what it is
```

The template folder in the [Chrono944 SDK](https://github.com/Chrono944/sdk) is a good start. `manifest.json` describes the screen:

```json
{
  "title": "My screen",
  "description": "A number that counts up.",
  "author": "",
  "version": "1.0"
}
```

`main.lua` counts seconds, and C resets the count:

```lua panel
local count = 0
local elapsed = 0

screen.menu_name = "MY SCREEN"
screen.nav = { C = "cancel" }

function screen.enter()
  count = 0
  elapsed = 0
end

function screen.update(dt)
  elapsed = elapsed + dt
  if elapsed >= 1000 then
    elapsed = elapsed - 1000
    count = count + 1
  end
end

function screen.pressed(button)
  if button == "C" then count = 0 end
end

function screen.draw()
  gfx.text(64, 2, "SECONDS", 10, "center")
  gfx.text(64, 12, tostring(count), 20, "center")
end
```

`main.lua` fills in the ready-made `screen` table. What each part does:

| Part | What it does |
|---|---|
| `menu_name` | The screen's name in the clock's menu |
| `nav` | The hints along the bottom of the panel: here, a cancel icon over C |
| `enter` | Runs once, when the screen opens |
| `update(dt)` | Runs every frame. `dt` is the milliseconds since the last frame |
| `pressed(button)` | Runs when a button is tapped: here, C resets the count |
| `draw` | Runs every frame after `update`, on a blank panel, so it draws the whole screen each time |

[How a screen runs](https://docs.chrono944.com/guide/how-a-screen-runs) has the full order, and [All calls](https://docs.chrono944.com/all) lists every call.

[Bundles](https://docs.chrono944.com/guide/bundles) says what else `manifest.json` can hold.

## Try it

The [Playground](https://docs.chrono944.com/playground) runs a screen in your browser on the clock's own code. Paste `main.lua` into it, or open your screen's folder there, and press Run. Tap C under its panel to reset the count.

## Put it on a clock

Open the [Packer](https://docs.chrono944.com/pack) and choose your screen's folder. It packs it into `my_screen.c944s`, the file the clock takes, on your own device. The first time, it gives your screen an `id`: it saves it into `manifest.json` where your browser lets it, and otherwise shows you the line to add. Keep it: it's what lets an update replace your screen on the clock, settings and all.

Then add the file to the clock from the phone app. If you packed it on a computer, send the file to your phone first: AirDrop, email or a cloud drive all work. To update the screen, pack it and add it again.

## Share it

- **Publish it** from the phone app, and anyone with the app can find it there. [Publishing](https://docs.chrono944.com/guide/publishing) has the rules.
- **Link to it.** A get.chrono944.com link adds a `.c944s` from any https site to a clock in one tap ([Install links](https://docs.chrono944.com/guide/install-links)).

# How a screen runs

## The top level runs more than once

The top level of `main.lua` is everything outside its functions. It fills in the ready-made `screen` table: the screen's name, its hints and the functions the clock calls. It returns nothing. The clock runs it more than once, each time in a fresh Lua state that remembers nothing from the last:

- when the clock checks the add-on, before adding it;
- when the clock starts, and when the add-on's file changes;
- when the screen opens, unless it goes on from where it was left ([below](#when-its-left));
- after its settings change, once no Lua screen is showing.

So the top level should only work out what the screen says about itself: its settings, its name, its hints. It can declare and read settings, load the bundle's own modules with `require` and its data with `bundle.json`, measure text with `gfx.text_width`, use `anim`, `print`, `log`, `system.firmware()` and `system.api()`, and read the panel's size: [All calls](https://docs.chrono944.com/all) marks everything that works there as Load. Anything not marked Load raises an error such as `bundle.read can't run while the screen is loading: call it from enter, update or draw`. Draw in `draw`, and build tables and read files in `enter`.

The top level also has less memory than the running screen ([Limits](https://docs.chrono944.com/guide/limits)). If it fails when the clock starts, the menu shows the manifest's title instead of the screen's `menu_name`.

## The screen table

```lua
settings.declare {
  { key = "big", type = "bool", title = "Big number", default = false },
}

screen.menu_name = settings.big and "BIG BOOST" or "BOOST"
screen.summary = settings.big and "Big number" or "Small number"

function screen.draw()
  gfx.text(64, 4, "1.2", settings.big and 32 or 16, "center")
end
```

| Field | |
|---|---|
| `draw` | Required. Draws a frame on a blank panel |
| `menu_name` | The screen's name in the clock's menu, up to 15 characters: that's what the menu fits at its smallest size, and what the phone app shows. A longer one stops the screen as it loads, and the log says why |
| `nav` | The hints over A, B and C, and their holds ([Buttons](https://docs.chrono944.com/guide/buttons)). Leave it out to disable the nav icons |
| `summary` | A short description of the screen, up to 31 characters |
| `enter` | The screen has just opened, from the top |
| `pressed(button)` | A tap of `"A"`, `"B"` or `"C"`, before that frame's `update` ([Buttons](https://docs.chrono944.com/guide/buttons)) |
| `long_pressed(button)` | A button's hold, when its bar fills |
| `update(dt)` | Runs every frame before `draw`. `dt` is how many milliseconds have really gone by |
| `exit` | The driver is leaving the screen. Keep it short |
| `resumed` | The screen shows again, going on from where it was left ([below](#when-its-left)) |
| `settings_changed(key)` | The owner changed a setting while the screen showed, or while it was away ([Settings](https://docs.chrono944.com/guide/settings)) |
| `preview` | The phone app's moving picture of the screen, there from the start ([Previews](https://docs.chrono944.com/guide/previews)) |

`menu_name` and `summary` can depend on settings, as above. The top level runs again after a setting changes, so they follow it.

Without a `menu_name`, or until the clock has read it, the menu shows the manifest's `title` in capitals, cut to 15 characters: `"Boost gauge"` shows as `BOOST GAUGE`. If none of the title can be drawn, it shows `ADD-ON`. Two screens may share a name.

An invalid `menu_name` or `nav` stops the screen with an error, and the menu keeps the name it had. A `summary` that's wrong never stops the screen. It just shows no line, and the reason goes in the screen's log.

## Each frame

Once the top level has run:

1. `enter()` runs, then `update(0)` straight after it, so the first `draw` finds everything ready.
2. Every frame, up to 60 a second: `settings_changed(key)` for each setting the owner has just changed, then `pressed` or `long_pressed` for each press, then `update(dt)`, then `draw()`. When no time has passed, such as as the screen fades in, `pressed`, `long_pressed` and `update` wait for the next frame.
3. `exit()` runs when the driver leaves the screen.
4. When the screen shows again, `settings_changed(key)` runs for each setting changed meanwhile, then `resumed()`, then `update(0)` before the first `draw`, and the frames go on.

`dt` is real time, and a slow frame can bring many times the usual at once. Keep time by adding up `dt`, never by counting frames.

Time stands still inside a call: `time.uptime()` and `time.localtime()` give the time the call began. A loop that waits for time to pass never ends, and is stopped.

## Time limits

A call past 500 ms, or a load of `main.lua` past 2 seconds, is stopped, and the screen with it. That's the most, not the aim: [Limits](https://docs.chrono944.com/guide/limits) gives a budget.

## When it's left

The driver leaves the screen for another, or a notice or a pairing code covers it. `exit` runs, and the screen stands still: no call runs, and no time passes for it. When it shows again it goes on from there, with every variable, table and picture it had. `enter` doesn't run again. `resumed` runs if the screen has one, and the first `update` after it counts none of the time away.

`time.uptime()` and `time.localtime()` do move on while the screen is away. A movement worked out from `time.uptime()` jumps when the screen comes back; one that adds up `dt` doesn't. Use `resumed` for what may be out of date, such as asking a site again. In CYCLE, a screen that uses the web gets its `resumed`, and the answers to what it asks, up to 5 seconds before it shows:

```lua panel
local shown, back = 0, 0

function screen.update(dt)
  shown = shown + dt
end

function screen.resumed()
  back = back + 1
end

function screen.draw()
  gfx.text(64, 4, "SHOWN " .. shown // 1000 .. " s", 14, "center")
  gfx.text(64, 26, "CAME BACK " .. back, 14, "center")
end
```

The screen can also start again from the top level instead, with nothing it had. That happens:

- after the clock turns off or restarts;
- after the screen stopped with an error;
- after its file is updated, or the owner changes whether it may use the network;
- when the clock needs its memory. The screen left longest ago goes first;
- every time, if `manifest.json` has `"resume": false`.

So keep anything that matters in [saved values](https://docs.chrono944.com/saved). They're kept whatever happens, as are settings and the screen's [timers](https://docs.chrono944.com/timer), which count whatever shows.

`exit` runs every time the screen is left, and after it the screen may go on or never run again. So don't let go of what `draw` needs there. `__gc` finalizers don't run when a screen's memory is freed, because it's freed all at once. Ask nothing of the clock in `exit`: another screen and the phone's player are done once a call is over, and by then the screen has gone. What it changes of its timers, its saved values and its hints is kept, as in any call.

The clock writes saved values to its storage 5 minutes after they change, and at once as the screen is left and before the clock sleeps. A crash, a power cut or a restart the phone asks for can lose up to the last 5 minutes of them, and the last 10 seconds of a timer's changes.

## Keeping values

`saved` is a table the clock keeps for the screen. Set a field, and it's there the next time the screen opens, even after the key has been off. It keeps booleans, numbers, text and tables of them, up to 4000 bytes packed: [saved](https://docs.chrono944.com/saved) has the rules.

```lua panel
function screen.enter()
  saved.opened = (saved.opened or 0) + 1
end

function screen.draw()
  gfx.text(64, 8, "OPENED " .. saved.opened, 14, "center")
end
```

A table taken from `saved` and changed in place is kept too, checked as the call ends. Updating the add-on keeps its saved values, and removing it removes them. The [Playground](https://docs.chrono944.com/playground) prints them each time a call changes them, and keeps them for its next run until you clear them.

## Opening another screen

[`screen.switch_to(id)`](https://docs.chrono944.com/screen.switch_to) opens another screen by its ID: an add-on's `id`, or one of the clock's own, which never change:

| Screen | ID |
|---|---|
| The menu | `7d858bd9-4844-4ec6-b14e-f00f52619464` |
| Clock | `a3bb1b18-a3f8-47d0-95de-660b180e1ec8` |
| Timer | `e138a3f4-a92e-46ca-8479-3bdf7ad9175a` |
| Engine gauges | `c58cf32f-07f8-426b-bd5f-cede8dc1caac` |
| Media | `a77f66ee-9c61-478f-95bc-068fd678e25f` |
| GIF | `64782283-ff53-4b09-b7d9-461bcba0f7fa` |
| Cycle | `757e9c43-ec47-4f6f-8dc9-92ac2c3ccd9c` |
| Settings | `910510e1-6728-4135-b5d3-ecc1fc42fa90` |

A screen setting reads as one of these IDs too ([Settings](https://docs.chrono944.com/guide/settings)).

## When it goes wrong

A screen stops at its first error that nothing catches (`pcall` catches one). The panel shows the screen's name over STOPPED, and holding A goes home as always. The error goes in the screen's log, and the phone app shows it and warns that the screen stopped. In the app's Developer mode, which tapping Version on Settings > About turns on, that page shows what the screen printed too (see `log`).

`print` and `log.warn` write their own lines, never the log of why it stopped. The [Playground](https://docs.chrono944.com/playground) shows them as they come.

Nothing a screen does should be able to restart the clock. A screen that restarts the clock twice in a row is switched off until it or the clock's firmware is updated, or until one of its settings is changed.

# Where code runs

Each call says where it works, as one or more of these:

| | Where |
|---|---|
| Load | `main.lua`'s top level, as the screen loads |
| Live | `enter`, `update`, `exit` and `settings_changed` |
| Draw | `draw` |
| Preview | a preview's `draw(t)` |

Called anywhere else, a call is an error that says where it works. [All calls](https://docs.chrono944.com/all) shows where each one works.

# Buttons

The clock has three buttons under its panel: A on the left, B in the middle and C on the right. A screen hears them through [`screen.pressed`](https://docs.chrono944.com/callbacks/pressed) and [`screen.long_pressed`](https://docs.chrono944.com/callbacks/long_pressed), and labels them with hints along the bottom of the panel.

## Taps and holds

Every button follows the clock's one rule for a press, as the clock's own screens do:

- **A button with no hold** taps when it's let go, however long it was held.
- **A, and B or C with a hold,** tap if let go within 250 ms. Held longer, a bar fills over the hint, and letting go while the bar is filling does nothing. When the bar is full, 600 ms in, that's the hold.

There's no hold length to choose. The bar and the timing are the clock's, so every screen feels the same under the driver's thumb.

## Reading them

```lua
function screen.pressed(button) end       -- after a tap: button is "A", "B" or "C"
function screen.long_pressed(button) end  -- when a hold's bar fills
buttons.is_down("B")                      -- true while B is down
```

Both run before the frame's `update`. A hold is never a tap as well.

A tap of B counts, and holding B starts again from 0:

```lua
local count = 0

screen.nav = { B = "ok", B_hold = "cancel" }

function screen.pressed(button)
  if button == "B" then count = count + 1 end
end

function screen.long_pressed(button)
  if button == "B" then count = 0 end
end

function screen.draw()
  gfx.text(64, 8, tostring(count), 24, "center")
end
```

For a long press, give the button a hold in `screen.nav` (`B_hold`, `C_hold`, or `A_hold` below) and define `screen.long_pressed`: the clock times it and draws its bar. To time a hold of your own, read `buttons.is_down`.

## The hints

`screen.nav` puts an icon over each button:

```lua
screen.nav = { A = "up_arrow", B = "ok", C = "down_arrow" }
```

The icons: `none`, `up_arrow`, `down_arrow`, `left_arrow`, `right_arrow`, `fast_arrow`, `cancel`, `ok`, `back_chevron`, `wait`, `play`, `pause`, `edit`, `replay`, `timer`, `clock`, `prev` and `next`.

<!-- nav icons -->

`B_hold` and `C_hold` name an icon drawn after a slash in that button's hint, and give the button the clock's hold. `screen.nav = { B = "ok", B_hold = "cancel" }` taps ok and holds cancel. A hold with no tap icon shows a dash before the slash.

A's hold is home, and its hint is drawn for you. A screen may take A's hold with `A_hold`, for a game or an editor that needs every button: holding A is then `screen.long_pressed("A")`. It must keep another way to leave, such as a press that runs `screen.switch_to("7d858bd9-4844-4ec6-b14e-f00f52619464")`, the menu. The store's review looks for one, and a screen it finds none in waits for the owner of the store to look at it. A screen that stops always lets holding A go home.

A screen with no `screen.nav` has no hint row, and gets every tap; holding A still goes home.

## Your own icons

An icon can be a picture from the screen's folder instead of a name: give the [Image](https://docs.chrono944.com/types/Image) that `bundle.image` loads. It must be one frame, up to 11 by 11 pixels, and it's drawn as the built-in icons are, a smaller one centred on the row's height. Pictures load from `enter` on, so set these hints there:

```lua panel
local tick

function screen.enter()
  tick = bundle.image("tick.png")
  screen.nav = { B = tick, B_hold = "cancel" }
end

function screen.draw() end
```

Reading `screen.nav` back gives the same Image.

## When the hints hide

The hints hide after 5 seconds with nothing pressed. A tap that brings them back does nothing else, and the screen never sees it, so the driver never taps a button without seeing what it does. A hold still runs, on any button: the hints come up as it's held, so its icon and bar show what it does.

`pinned = true` keeps the hints up for as long as the screen shows. It's for a screen whose hints say what it's doing now, such as play or pause. Then every press is the screen's.

## Changing them as it runs

Assigning `screen.nav` again as the screen runs replaces the hints from then on, with the same checks. Whatever it leaves out has no icon, and a `pinned` or `keep_y` it leaves out is off. Assign it only when the hints change. `screen.nav_showing` says whether they're up now: false once they've hidden, and always true while pinned.

B plays and pauses, and its hint says which it will do:

```lua
local running = false

local function show()
  screen.nav = { B = running and "pause" or "play", pinned = true }
end

screen.nav = { B = "play", pinned = true }

function screen.pressed(button)
  if button == "B" then
    running = not running
    show()
  end
end

function screen.draw()
  gfx.text(64, 10, running and "ON" or "OFF", 24, "center")
end
```

## Leave room for them

While it's showing, the hint row covers y = 37 to 51, in the panel's corners and middle. While a hold counts, its bar shows above that button's hint, up to y = 33. So what has to be read belongs in y = 0 to 32. The [Playground](https://docs.chrono944.com/playground) draws the row as the clock does.

The hint row draws a black margin round each icon, down to the panel's bottom. `keep_y = { first, last }` draws that range of y from your screen again on top of the hint row, so a line along the bottom stays whole under the icons. A song bar at y = 51 uses `keep_y = { 51, 51 }`. `last` can't be less than `first`.

# Bundles

A bundle is the `.c944s` file a screen goes onto a clock as: its folder, packed.

## The folder

```
my_screen/
  main.lua        required
  manifest.json   required
  anything else   pictures, fonts, data, text, more Lua
```

The [Packer](https://docs.chrono944.com/pack) packs it into `my_screen.c944s`. It leaves out anything whose name starts with a dot, such as `.git` or `.vscode`. It checks what the clock would check, and if it finds a problem it says what.

- A bundle holds 32 files at most, `main.lua` and `manifest.json` included.
- File names use letters, digits, dots, dashes and underscores, with `/` between folders, and 48 characters at most including the folders. A converted picture or font counts with the ending the Packer gives its name, `.c94i` or `.c94f`.
- There's no size limit of its own: any size that fits on the clock. What holds a big bundle back is time and memory. `main.lua` has to load within 2 seconds, in the memory [Limits](https://docs.chrono944.com/guide/limits) gives.

The first two are because the clock reads a bundle where it lies, without unpacking it, and keeps a small table of its files in memory while it does.

The phone app shows how much room each add-on takes, its settings and log included.

## manifest.json

```json
{
  "id": "3f2a8c1e-5b7d-4e9a-9c61-0d4b2f7e8a13",
  "uses": ["ecu"],
  "title": "Boost gauge",
  "description": "Big boost number with a peak hold.",
  "author": "Your name",
  "version": "1.0"
}
```

| Key | |
|---|---|
| `id` | Required. A UUID the Packer makes the first time it packs the folder, to keep in `manifest.json` |
| `uses` | What the screen uses beyond drawing: any of `"ecu"`, `"media"`, `"net"`, `"distance"` and `"drives"` |
| `images` | How the Packer converts some of its pictures: `{"photo.png": "dither"}` (Pictures, below) |
| `api` | Leave it out: the Packer writes the newest. A screen written for an older one has to be changed for this one first ([Changes](https://docs.chrono944.com/changes)) |
| `title` | Up to 31 bytes |
| `author` | Up to 31 bytes |
| `version` | Up to 15 bytes |
| `description` | Up to 255 bytes |

The phone app shows the title, author, version and description when someone adds the screen, and with the screen's details. The clock keeps each in a field of a fixed size, so every add-on's details take the same small room. Limits are in bytes of UTF-8, so a letter such as é takes more than one. The clock cuts a longer title, author or version at the last whole character that fits, and a longer description at a whole word, with nothing added to show it was cut. The Packer warns you when a description will be cut, and the store refuses a version longer than 15 bytes.

The manifest itself must be UTF-8 JSON of 2 KB at most, give each key once, nest no more than 4 deep and hold 32 values at most. Its text can't hold a line break, a tab or any other control character, written or escaped (`\n`, `\u0000`), nor half of a character (a lone `\ud800`). Two JSON readers can read text like that two different ways, so the clock takes such a manifest as damaged.

## The id

A screen's `id` must always be unique to it.

If you're forking an existing screen, change its `id`, or remove it and the [Packer](https://docs.chrono944.com/pack) gives it a new one.

The first account to publish an `id` owns it ([Publishing](https://docs.chrono944.com/guide/publishing)).

## uses

| Use | Gives |
|---|---|
| `ecu` | The [`ecu`](https://docs.chrono944.com/ecu) table, and keeps the engine computer connected while the screen shows |
| `media` | The [`media`](https://docs.chrono944.com/media) table, and follows what the driver's phone is playing while the screen shows |
| `net` | The [`net`](https://docs.chrono944.com/net) table, for web requests the owner's phone makes, to the sites the manifest lists and the addresses the owner types in |
| `distance` | The [`distance`](https://docs.chrono944.com/distance) table: counters of how far the car goes, counted by the owner's phone |
| `drives` | The [`drives`](https://docs.chrono944.com/drives) table: the owner's past drives, each with when it was and how far |

A call to something the screen didn't ask for stops it, with an error saying what to add. Ask only for what you use, since the owner sees the list before adding the screen.

## Files

`bundle.read("notes.txt")` returns a file's contents as a string, or `nil` if it isn't there.

Reading a file is slow on the clock ([Limits](https://docs.chrono944.com/guide/limits)), so read in `enter` and keep what you read, never in `draw`. `bundle.read`, `bundle.image` and `bundle.font` don't work at the top level, and only `bundle.image` and `bundle.font` work in a preview.

## Pictures

Put PNG, GIF and BMP files in the folder. The Packer converts each to the clock's own picture, one colour on black, and stores it with `.c94i` after its name: `logo.png` goes in the bundle as `logo.png.c94i`. Your code still uses the name you gave it: `bundle.image("logo.png")` loads it, and [`gfx.image`](https://docs.chrono944.com/gfx.image) draws it. A small one can be a button's hint icon too ([Buttons](https://docs.chrono944.com/guide/buttons)). A picture is up to 256 pixels a side and 16 KB once converted.

Light pixels are lit and dark ones aren't. Anything transparent is dark. A picture of two colours keeps them exactly, the lighter lit. Any other is cut at half brightness, or dithered if the manifest's `images` asks for it, which suits a photo or a gradient:

```json
{
  "images": { "photo.png": "dither", "art/logo.gif": "threshold" }
}
```

Here `photo.png`, a grey ball, is dithered as that manifest asks:

```lua panel
local photo

function screen.enter()
  photo = bundle.image("photo.png")
end

function screen.draw()
  gfx.image(photo, 40, 2)
end
```

A GIF of more than one frame is an animation, of up to 256 frames. `image.frames` says how many it has, and `image.frame_ms` how long the GIF shows each. `gfx.image` draws the frame you give it, so choose the frame by the time.

For a sprite sheet, put many small pictures in one file and draw one at a time by its rectangle in the file: `gfx.image(sheet, x, y, 1, sx, sy, sw, sh)` draws just the part of `sheet` whose top left corner is at sx, sy in it, `sw` wide and `sh` high.

Load a picture in `enter`, or the first time `draw` needs it, and keep it. The clock goes by the name: a file is a picture only if its name ends in `.c94i`, and any other file is plain data for `bundle.read`, whatever it holds. So if the bundle has `logo.png` itself and no `logo.png.c94i`, as when a picture is added to the bundle some other way, `bundle.image("logo.png")` is an error, which packing the screen again fixes. The bundle's own name works too, so `bundle.image("logo.png.c94i")` loads the same picture, and one already in the clock's own form, `name.c94i`, loads with `bundle.image("name")`.

## Fonts

Put BDF fonts in the folder: it's the plain-text format pixel font editors export, and most pixel fonts on the web come in it. The Packer converts each to the clock's own font and stores it with `.c94f` after its name, as `big.bdf.c94f`, and `bundle.font("big.bdf")` loads it by the name you gave it, or by that one. Give the font where `gfx.text`, `gfx.text_width` or `gfx.marquee` take a size, and the text draws in its letters:

```lua panel
local big

function screen.enter()
  big = bundle.font("big.bdf")
end

function screen.draw()
  gfx.text(64, 16, "0.8", big, "center")
end
```

A font is up to 40 pixels tall and 16 KB once converted. The clock keeps its printable ASCII characters, from the space to `~`, each as the BDF draws it: its own width, the place it starts and how far it moves on, so a proportional font stays proportional. `gfx.text_width` adds up how far each character moves on.

Accented letters draw plain, whatever the language pack. A character the font hasn't draws as its `?`, or, in a font with no `?`, as nothing, taking no room. The Packer warns you which characters a font hasn't.

`font.height` is its height, and `font.baseline` how far below the top of the text its letters stand.

## Data

Put JSON files in the folder, any but `manifest.json`. The Packer converts each to the Lua that makes the same table and keeps its name: `bundle.json("cars.json")` returns what `cars.json` holds, an object as a table of its keys and a list as a table numbered from 1.

```lua panel
local cars = bundle.json("cars.json")

screen.menu_name = "CARS"

function screen.draw()
  for i, car in ipairs(cars) do
    gfx.text(4, (i - 1) * 13, car.name)
  end
end
```

It works at the top level as well as in `enter`, so data can give the screen its name or its settings. It reads the file again and makes a new table each time, so call it once and keep the table.

What changes on the way:

- `null` is nil, so a list keeps its length but for a `null` at its end, and an object's key whose value is `null` isn't there.
- Numbers are the clock's ([Limits](https://docs.chrono944.com/guide/limits)): a whole number that fits in 32 bits stays whole, and any other is a decimal good to about 6 digits. The Packer warns you when one will read differently.
- Lists and objects go 16 deep at most.

The Packer refuses a file that isn't valid JSON, and the clock refuses one the Packer didn't convert. A data file adds 20 times its size to the memory a screen gets ([Limits](https://docs.chrono944.com/guide/limits)).

## More Lua

`require("helpers")` runs `helpers.lua` from the bundle, once, and returns what it returned. A dot stands for a folder: `require("lib.maths")` is `lib/maths.lua`. `require` works at the top level too.

## Checksums

The Packer writes a checksum for every file, and the clock checks each file against it every time the file is read. So a file damaged on its way to the clock, or in the clock's storage, is never run. The screen stops instead, with the reason in its log.

## What the clock refuses

When the phone app sends an add-on, the clock checks it before the owner says yes. It reads every file against its checksum, loads `main.lua` once for its name, settings and preview, and draws a still of the preview for the app. The only add-ons it refuses are:

- a file that isn't an add-on: not a zip, or one with no `main.lua` or no `manifest.json`;
- a damaged one, or one the Packer would refuse, such as more than 32 files, a picture or font that isn't exactly as the Packer converted it, or a `manifest.json` that isn't valid JSON;
- one with no `id`, or an `id` that isn't a UUID;
- one packed for newer firmware than the clock's: the phone app says the clock needs an update first;
- an add-on past the 16 a clock holds, or one that needs more room than the clock has.

Anything else is added, whether it works or not. One that doesn't work is added, and the phone app says it stopped working, with the reason in its log: a load over 2 seconds, an error as it loads, more memory than it may have, or a file that doesn't match its checksum. The [Playground](https://docs.chrono944.com/playground) is the place to find that out first.

# Settings

A screen's settings are what the owner can change on its page in the phone app. The screen declares them and reads them. Only the owner changes them.

## Declaring them

Call [`settings.declare`](https://docs.chrono944.com/settings.declare) at the top level of `main.lua`, before reading any. Each setting is then `settings.<key>`:

```lua
settings.declare {
  { key = "shift_rpm", type = "number", title = "Shift at", default = 6500,
    min = 3000, max = 9000, step = 100, units = "rpm",
    help = "The panel flashes at this engine speed." },
  { key = "flash", type = "bool", title = "Flash the panel", default = true },
  { key = "pressure", type = "choice", title = "Pressure in", default = "psi",
    options = { { value = "psi", title = "psi" }, { value = "bar", title = "bar" } } },
  { key = "label", type = "text", title = "Label", default = "BOOST", max = 15 },
}

function screen.draw()
  gfx.text(0, 0, settings.label, "fixed")
  gfx.text(0, 18, "SHIFT " .. settings.shift_rpm, 10)
end
```

`settings.declare` runs once, as the screen loads. A mistake in it is an error like any other, and the message names the setting.

## Types

| `type` | On the phone | Reads as |
|---|---|---|
| `bool` | A switch | `true` or `false` |
| `number` | A number with − and + | A number |
| `choice` | A list of the screen's options | The chosen option's `value`, as text |
| `text` | A text field | Text |
| `slider` | A slider | A number |
| `pick` | A list of options with numbers for values | The chosen option's `value` |
| `screen` | A list of the clock's screens | A screen's ID |
| `time` | A time | `"HH:MM"`, 24-hour |
| `date` | A date | `"YYYY-MM-DD"` |
| `page` | A row that opens a page of settings | Nothing |
| `section` | A heading over settings | Nothing |

`slider`, `pick`, `screen`, `time` and `date` are the kinds the phone app shows the clock's own settings as:

```lua
settings.declare {
  { key = "show_peak", type = "bool", title = "Show the peak", default = true },
  { key = "brightness", type = "slider", title = "Brightness", default = 80,
    min = 10, max = 100, step = 10, units = "%" },
  { key = "peak_brightness", type = "slider", title = "Peak brightness", default = 50,
    min = 0, max = 100, step = 5, units = "%", max_from = "brightness", shown_while = "show_peak" },
  { key = "hold_peak", type = "pick", title = "Hold the peak", default = 3,
    options = { { value = 1, title = "1 second" },
                { value = 3, title = "3 seconds", summary = "For 3 seconds" },
                { value = -1, title = "Until reset", note = "Hold B to reset it" } } },
  { key = "then_show", type = "screen", title = "Then show" },
  { key = "lights_on", type = "time", title = "Lights on at", default = "19:30" },
  { key = "service_due", type = "date", title = "Service due", default = "2027-06-01", min = "2026-01-01" },
}
```

## Fields

| Field | |
|---|---|
| `key` | Required. How the value is read: a Lua name of up to 23 characters, not a Lua keyword and not `declare` |
| `type` | Required. One of the types above |
| `title` | Required. What the phone calls it, up to 32 bytes |
| `default` | Required, except for a `screen`, whose default is the menu. A screen's is an ID. It can be worked out in code |
| `help` | A line under the title on the phone, up to 100 bytes |
| `min`, `max` | A number's or a slider's limits, required for both. A date's earliest and latest, `"2000-01-01"` and `"2099-12-31"` if left out |
| `step` | How far one press of − or + moves a number, or one notch moves a slider. 1 if left out. Its decimals are the number's: a step of 0.05 keeps two |
| `units` | Shown after a number or a slider, up to 8 bytes: `"rpm"`, `"°C"` |
| `options` | A choice's or a pick's 2 to 16 options. Each has a `value`, which is what's read, and a `title`, which the phone shows. A choice's values are plain text of up to 23 characters, and a pick's are numbers. A pick's option may also have a `summary`, what its row on the phone shows while it's picked (up to 32 bytes), and a `note`, a grey line under it (up to 100 bytes) |
| `max` | For text: its longest, 1 to 31 characters. 31 if left out |
| `max_from` | A slider's: the key of a slider declared before it. This one reads no higher than that one, and the phone stops it there. The owner's own setting is kept, so raising the other slider again brings it back |
| `shown_while` | Any setting's: the key of a `bool` declared before it. The phone shows the setting only while that switch is on. It reads the same either way |

Titles, help, units and option titles only ever show on the phone, so they can use any character but a zero byte. Their limits are bytes of UTF-8, and ° or é takes more than one. A `text` setting's value is what the panel can draw: letters, digits, spaces and the usual symbols.

## How values read

A setting always reads as a value its declaration allows:

- the default, when nothing is saved;
- the nearest allowed value, for a saved number outside the limits;
- saved text cut short, when `max` has shrunk since;
- the default, for a saved value of the wrong kind, or a choice or pick the setting no longer has.

Every value is a plain boolean, number or string. Reading a key that isn't declared, or any key before `settings.declare`, is an error that names it, never a quiet `nil`. A screen can't change its own settings.

A setting's `key` is what its value is saved under. Rename it, and the setting starts again from its default.

Each type reads like this:

- A **number** reads as an integer when its `step` is whole, and as a float otherwise. With decimals, it has at most 7 digits.
- A **slider** reads as a number does, no lower than its own `min`, and no higher than the slider its `max_from` names.
- A **pick** reads as an integer when every value is whole, and a float otherwise. Its values may have up to 7 decimals, and 7 digits in all. No two may be the same, and its `default` must be one of them.
- A **screen** reads as a screen's ID: a built-in's ([How a screen runs](https://docs.chrono944.com/guide/how-a-screen-runs) lists them) or an add-on's `id`. The phone offers the menu and every screen the clock can start on, so they aren't declared. If the chosen screen is removed later, the phone shows the default, or the menu if that's gone too, but the screen still reads the ID that was saved. [`screen.switch_to`](https://docs.chrono944.com/screen.switch_to) goes to it.
- A **time** reads as 24-hour text, from `"00:00"` to `"23:59"`.
- A **date** reads as text such as `"2027-06-01"`: a real day from 2000 to 2099, within its own `min` and `max`.

## Pages and sections

Settings can go on pages and under section headings, one inside another to any depth. A page is a row on the screen's settings page that opens a page of its own. A section puts a heading over the settings it holds.

```lua
settings.declare {
  { key = "show_peak", type = "bool", title = "Show the peak", default = true },
  { type = "page", key = "gauge", title = "Gauge", icon = "gauge", summary = "warn_at", settings = {
      { key = "warn_at", type = "pick", title = "Warn at", default = 1.5,
        options = { { value = 1, title = "1 bar" }, { value = 1.5, title = "1.5 bar" } } },
      { type = "section", title = "Brightness", settings = {
          { key = "brightness", type = "slider", title = "Brightness", default = 80, min = 10, max = 100, step = 10 },
      } },
      { type = "page", key = "peak", title = "Peak needle", summary = "hold_peak", shown_while = "show_peak", settings = {
          { key = "hold_peak", type = "pick", title = "Hold the peak", default = 3,
            options = { { value = 1, title = "1 second" }, { value = 3, title = "3 seconds" } } },
      } },
  } },
  { type = "section", title = "Shown", shown_while = "show_peak", settings = {
      { key = "label", type = "text", title = "Label", default = "BOOST", max = 15 },
  } },
}
```

| Field | |
|---|---|
| `type` | `"page"` or `"section"` |
| `settings` | Required. What's on it: a list like the one `settings.declare` takes, of settings, pages and sections. At least one |
| `key` | A page's, required: a Lua name of up to 23 characters, not a keyword and not `declare`. It must differ from the keys of the pages beside it, on the same page or at the top |
| `title` | Required for a page, up to 32 bytes: the words on its row and over the page. A section's heading, up to 32 bytes. A section without one has no heading |
| `icon` | A page's: the name of the phone app's icon for its row, such as `"gauge"`, `"sun"` or `"moon"`. Letters, digits and underscores, up to 23 characters. A name the app doesn't know shows a plain icon, so a newer icon is safe on an older app |
| `summary` | A page's: the key of a setting on it, or on a page inside it, whose value its row shows |
| `shown_while` | A page's or a section's: the key of a `bool` declared before it. The phone shows it only while that switch is on |

How a list lays out on its page:

- Settings and pages are rows of the section they're in. A list that starts with them starts with a section with no heading.
- A section's heading is over what it holds. What comes after the section, in the list it's in, goes in a new section with no heading.
- A section inside a section is the next section on the same page, so the outer heading is over only what comes before the inner one. The outer section's `shown_while` still covers all of it.
- So a section inside one with a `shown_while` can't have its own, however deep inside. A page inside it starts afresh, and a section on that page may.

Keys are one flat set, wherever a setting sits. `settings.hold_peak` reads the same from a page three deep as from the top, and no two settings anywhere may share a key. A page or a section has no value to read.

A mistake in a page names it by its `key`. One in a section names it by its place among the declaration's sections, counting from 1: `section 2: settings must be a list`.

## How much a screen can declare

A screen declares at most 16 settings, and 16 pages and sections together besides them. All of it, titles, help, units and options included, must come to 4088 bytes at most as the clock keeps it. The error says how big a list came to.

A `screen` setting counts as 2087 bytes of that, room for every screen the clock might list, so declare one at most. Keep titles short, and add help only where the title isn't enough.

The declaration must be plain tables: none of them may have a metatable.

## When a setting changes

When the owner changes a setting while the screen shows, the new value is there from the next frame. A screen that reads `settings.x` where it uses it needs nothing more.

Anything worked out from a setting, in `enter` say, has to be worked out again. [`settings_changed(key)`](https://docs.chrono944.com/callbacks/settings_changed) runs before the next `update`, once for each setting whose value changed, and its example re-centres a label when the owner changes it.

The top level runs again later, once no Lua screen is showing, so a `menu_name` or `summary` worked out from a setting follows it too.

# Previews

The phone app shows each screen as a small moving picture: in its list of screens, and on the screen's own page. A screen gives it one by defining `screen.preview.draw`. A screen without one shows an empty window.

## A preview

```lua
local function gauge(level)
  gfx.text(64, 4, string.format("%.1f", level * 2), 20, "center")
  gfx.rect(4, 26, 120, 6)
  gfx.fill(4, 26, math.floor(120 * level + 0.5), 6)
end

function screen.draw()
  gauge(0.6)
end

screen.preview.length_ms = 4000

function screen.preview.draw(t)
  gauge((1 - math.cos(t / 4000 * 2 * math.pi)) / 2)  -- one whole swing a loop
end
```

| Field | |
|---|---|
| `draw(t)` | Draws the moment `t`, in milliseconds from the start of the loop. Without it there's no preview |
| `length_ms` | How long one loop is, in ms: more than 0 and at most 20,000. 5000 if left out |
| `fps` | Frames a second: a whole number from 1 to 20. 20 if left out |
| `still_ms` | The moment of the loop shown while the rest loads, and while the phone is set to reduce motion, in ms. 0 if left out |

## How it's drawn

The clock draws the preview when the phone asks for it: a frame at each `t` of 0, 1000/`fps`, 2000/`fps` and so on, up to 400 frames. It keeps none of them. The phone plays the loop round and round, so make the last frame run on into the first: things that turn by whole turns, or come round a whole number of times, as the gauge above swings once a loop.

## It depends on t alone

The clock draws the frames in any order, a few at a time, in a fresh copy of the screen loaded only to draw them. That copy never runs `enter`, `update` or the screen's own `draw`. So `draw(t)` must keep nothing from one call to the next but what `t` alone decides, such as a picture it loaded once.

A preview's `draw` may use:

- all of `gfx`, on a blank panel each time;
- `anim`, `math`, `string`, `utf8`, `table` and the rest of Lua, and `require`;
- `settings.<key>`, which read their factory values (below);
- `saved`, which reads empty, as on a clock just made; changing it raises;
- `bundle.image`, for the screen's own pictures. Load one the first time `draw` needs it, and keep it;
- `time.localtime()`, which in a preview always says 9:44, with the seconds of `t` (`t // 1000 % 60`), on a 12-hour clock, and `time.date()`, which always says 2026-01-01. So a clock face can draw its preview, and each moment is the same every time;
- `media.read()` and `media.text()`, for a screen whose manifest `uses` `media`. They give a made-up song: playing, 81 seconds into 214, and scrolling with `t`.

Everything else raises "is not available in a preview": `buttons`, `time.uptime`, `screen`'s calls, `timer`, `ecu`, `bundle.read`, `print`, `log`, `system` and the `media` presses.

`math.random` starts from the same seed at every call to `draw`, whatever the script does to `math.randomseed`. So "random" stars land in the same places each time a frame is drawn.

## Factory settings

In a preview, every `settings.<key>` reads the default it was declared with, whatever the owner has chosen, so the phone shows every clock the same picture.

`length_ms`, `fps` and `still_ms` must not depend on settings at all. The phone is told them from the screen as its owner has set it, and the clock draws the frames on factory settings, so numbers that differ mean no picture. The screen's log then says "preview gave other numbers when loaded again: keep them fixed".

## Limits

A preview runs in 256 KB of memory, with 3 times the size of the bundle's `.lua` files, 20 times the size of its data files and the size of its pictures and fonts on top. On the clock, each call to `draw` must take under 40 ms. A frame that runs over once is drawn again; twice running and the preview is broken. A computer is far faster than the clock and can't judge that, so keep a preview's frame much smaller than one of the screen's own.

The clock draws previews while any screen shows, a Lua one included, if the preview's memory comes to 1 MB or less. One that needs more waits until no Lua screen is showing.

## When it's wrong

A preview that's wrong never stops the screen. A `preview` that isn't a table, has no `draw` or has a number out of range, a `draw` that raises an error, and a frame over either limit all mean no picture. The screen's log says why, and the app doesn't warn that the screen stopped, because it didn't. The clock then remembers the preview as broken, and doesn't draw it again until the add-on changes or the clock's firmware is updated.

## Check it

The [Playground](https://docs.chrono944.com/playground) doesn't draw previews. Add the screen to a clock: the phone app shows its preview as the clock draws it. When you publish, the store draws it too, and shows a screen whose preview is broken by its last frame ([Publishing](https://docs.chrono944.com/guide/publishing)).

# Install links

An install link lets anyone with the phone app add your add-on with a tap. Put it on any web page:

```
https://get.chrono944.com/add?file=FILE&sha256=HASH
```

## FILE

`FILE` is your `.c944s` file's https address, URL-encoded: in JavaScript `encodeURIComponent(address)`, in Python `urllib.parse.quote(address, safe='')`.

- It has to be https, on a named site: not an IP address or a local name, and with no port or user name.
- Room on the clock is the limit: its storage is shared by every add-on and GIF.
- If the address redirects, the redirect has to stay on the same site. GitHub's release download links (`https://github.com/<you>/<repo>/releases/download/<tag>/<file>.c944s`) work as they are, although they redirect.

## HASH

`&sha256=HASH` is optional: the file's SHA-256 in hex, from `sha256sum my_screen.c944s` or the like. A file that doesn't match it isn't added, so nobody gets a file swapped in after you made the link. Make a new link each time you change the file.

## What happens

The phone app downloads the file, the clock checks it, and the app asks before adding it, as it does for a file from the phone. It adds one more line saying where the file came from, the site in your link: "From github.com", say.

A link that doesn't follow the rules above opens "This link doesn't work." On a phone without the app, the link opens a page pointing to the App Store and Google Play.

## An example

For a release on GitHub:

```
https://get.chrono944.com/add?file=https%3A%2F%2Fgithub.com%2Falexrivera%2Fshift-light%2Freleases%2Fdownload%2Fv1.0%2Fshift-light.c944s&sha256=3a7bd3e2360a3d29eea436fcfb7e44c735d117c42d1c1835420b6b9942dd4f1b
```

# Publishing

A published add-on is in the phone app, where anyone with the app can find it and add it to their clock.

## How to publish

You publish the `.c944s` file the [Packer](https://docs.chrono944.com/pack) made from the phone app.

You publish under the author name you chose in the phone app. The app asks for one the first time you publish, and a name is for good once chosen. Signing in means you agree to the [add-on terms](https://chrono944.com/add-on-terms.html) and the [privacy policy](https://chrono944.com/privacy.html).

## What the server takes

The server takes a file the clock would take, and is stricter:

- **It runs.** A file whose checksums don't match, or that stops or breaks the [limits](https://docs.chrono944.com/guide/limits), is refused. The server runs the top level, the preview, and the screen for 120 frames with no engine computer and nothing playing, then again with each feature the manifest asks for. Each of those runs three times: with the clock's own settings the other way (voltage, units, temperature, dimming) and the time unknown; after a restart, from what the first run saved; and fresh. The last two have today's date at a random time. A refusal that starts "after a restart, with the values it saved" came from the second. The [Playground](https://docs.chrono944.com/playground) keeps saved values from one run to the next, so it can show that too: run the screen with those settings the other way, then again. The review sees every frame, the hint row up for the first half and hidden for the second, and a screen with no preview is shown in the catalog by its last frame.
- **`id` is its own.** Never one of the samples', and never one another author published under. The first account to publish an `id` keeps it, even after unpublishing.
- **`version` is there, and new.** 1 to 15 bytes with no control characters. Each version is published once, so raise it for each new one.
- **`title` is there.** It mustn't be empty once cut to 31 bytes. The app shows it with the `description`. The author it shows is your account's author name, not the manifest's `author`.
- **It was packed for the firmware released to owners**, and lists in `uses` only what it knows.
- **It isn't a copy** of an add-on already published, or of one of the clock's own screens.

Each account can upload 5 times a day, and an author the store has verified 20.

Then a review looks at what the screen draws, its text and its scripts. Each new version is checked and reviewed again.

## The verdict

You get one of three answers:

- **Published:** anyone with the phone app can find it now.
- **Waiting for review:** someone will look at it by hand.
- **Not published,** and why. Fix that and publish again.

The phone app shows the same, and lets you unpublish an add-on.

## New versions

Publish a new version the same way, with the same `id` and a new `version`. Once it's published, the phone app moves the copies already on people's clocks to it, unless they've switched that off.

# Designing a screen

The clock sits in the dash, an arm's length from the driver, and is read at a glance while driving. A good screen is quiet and has one thing to read.

## One thing to read

Pick the one number or word that matters, and draw it in the biggest type that fits. Everything else is smaller, and optional. If the driver has to look twice, there's too much on the screen.

## Hard edges

The panel's pixels are lit or not, nothing between. Use straight lines and 1-pixel outlines. Fill only what means something, such as a bar's level or the option that's picked.

Dither only for movement: a fade in or out with [`gfx.dither`](https://docs.chrono944.com/gfx.dither), or a change from one text to the next. Never use it at rest, as a shadow, a gradient or a texture. On a panel this small, a static pattern reads as noise.

## Keep the bottom for the hints

Whatever the driver has to read belongs in y = 0 to 32, above the hints and a hold's bar ([Buttons](https://docs.chrono944.com/guide/buttons)).

Check where text really lands in the [Playground](https://docs.chrono944.com/playground), not by arithmetic. Its lit pixels don't start exactly at the `x` and `y` you give, and each face sits a little differently.

## Type

`size` is a height in pixels from 7 to 40:

- 7 to 11 are small hand-drawn faces, for labels that matter less.
- 12 to 19 are Terminus Bold at its own pixel size, with lowercase and a clear M and W.
- From 20 up the font is scaled. It's at its best with digits and short capitals you've checked in the Playground.

For text you can't know in advance, such as a song title or a label the owner types, use a fixed face: `"fixed"` (Terminus Bold 16), `"fixed14"` or `"fixed20"`. They're hand-drawn pixel fonts that draw every letter cleanly, and letters take the same width, so you can tell how many will fit: 8 pixels each at `"fixed"`.

For a number that should look like the clock's own, such as a timer or a gauge's reading, `"seg32"` and `"seg48"` draw the clock face's seven-segment digits. They draw digits, a colon, a dash and spaces, and nothing else.

Measure text with [`gfx.text_width`](https://docs.chrono944.com/gfx.text_width), never `#text * width`. One character can be several bytes, and some draw as more than one letter. Plan for text at its longest, and scroll a line that's too long with [`gfx.marquee`](https://docs.chrono944.com/gfx.marquee).

Keep a number still as it changes. A reading that jumps sideways as it goes from 9 to 10 is hard to follow at a glance, so place it by the width of the widest value it can show.

## nil isn't zero

With no engine computer connected, or a reading more than 3 seconds old, an [`ecu`](https://docs.chrono944.com/ecu) reading is `nil`. Show that as something other than a number, such as dashes, never as a confident 0 on someone's gauge. With `"uses": ["ecu"]` in the manifest:

```lua
function screen.draw()
  local rpm = ecu.rpm
  gfx.text(64, 6, rpm and tostring(rpm) or "----", 24, "center")
end
```

`ecu.connected` says whether an engine computer is there, so a screen can tell no engine computer from one whose readings stopped.

## Movement

Move only to show that something changed: a fade as a screen's content changes, a bar easing towards a new reading. The number itself always shows the latest reading at once; only a bar or a needle may ease towards it.

## Period-correct restraint

Think of a 1980s Porsche instrument, not a phone: few elements, plain type, nothing for decoration. Take its restraint, not its look: a copy of a factory gauge isn't the aim.

## Before you share it

- Run it in the [Playground](https://docs.chrono944.com/playground) with no engine computer, and with engine readings at both ends of their range.
- Press every button, tap and hold.
- Make the first frame whole. It's drawn straight after `enter` and `update(0)`, before any time has passed.
- Make sure a long `dt` works: `dt` is real time, and a slow frame can be long.
- Try every text at its longest.

# Limits

## The limits

| | |
|---|---|
| Memory while the screen shows | 1 MB, with 3 times the size of the bundle's `.lua` files, 20 times the size of its data files and the size of its pictures and fonts on top, and 3 MB at most |
| Memory for the top level, when the clock starts or checks the add-on, and for a preview | 256 KB, with 3 times the size of the bundle's `.lua` files, 20 times the size of its data files and the size of its pictures and fonts on top |
| One call | 500 ms |
| Loading `main.lua`, its top level included | 2 seconds |
| A preview | 20 seconds a loop, 20 frames a second and 400 frames at most; 40 ms a frame on the clock |
| Recursion through C (`string.gsub`, `pcall`, metamethods) | 200 levels at most, fewer on a busy stack. Plain Lua-to-Lua calls go far deeper |
| `gfx.lines` | 1024 lines a call |
| Text size | 7 to 40 pixels high, a fixed face, or a font of the screen's own |
| The menu's name | 15 characters |
| `summary` | 31 characters |
| Files in a bundle | 32 |
| A picture | 256 pixels a side and 16 KB once converted; 256 frames |
| A font | 40 pixels tall and 16 KB once converted; the printable ASCII characters |
| A data file | Lists and objects 16 deep |
| A bundle's size | Any that fits on the clock. The phone app shows what each add-on takes, its settings, saved values and log included |
| Add-ons on one clock | 16 |
| `saved` | 4000 bytes packed, tables 8 deep, keys of up to 255 bytes |
| Settings | 16, and 16 pages and sections besides, nested to any depth, in 4088 bytes |
| Numbers | 32-bit integers, which wrap past 2,147,483,647; 32-bit floats, good to 6 significant digits |

## What happens at them

A call past its time limit, or too much memory, stops the screen as an error does ([How a screen runs](https://docs.chrono944.com/guide/how-a-screen-runs)).

**Memory:** A screen whose bundle would need more than a screen may have doesn't start at all, and its log says "not enough memory to start". If the top level runs out of memory when the clock starts, the menu shows the manifest's title in capitals instead of the screen's `name`.

**A slow load** says "Took over 2 seconds to load." in the log. The [Playground](https://docs.chrono944.com/playground) names the line where it stopped one for running too many Lua instructions.

**A preview over its limits** never stops the screen: there's just no picture, and a line in the log ([Previews](https://docs.chrono944.com/guide/previews)).

**An add-on that restarts the clock** is a bug in the clock, not the screen, so please report it. One that restarted the clock while it was being checked, before it was added, is added switched off, and runs only once it or the firmware is updated.

## Staying well inside them

The Playground can't time the clock, so it counts Lua instructions instead. It stops a call after 1,500,000, and a load after 4 times that, as an estimate of the clock's limits. Stop the screen and it reports the worst call it saw.

500 ms is the most, not the aim. At 60 frames a second a frame has about 16 ms, so aim for under 100,000 Lua instructions a frame, in the Playground's count. The count doesn't see the work inside a library call, so long strings and big `gfx.lines` calls cost more than they look. `gfx.lines` is still far cheaper than a loop of `gfx.line`.

Making new tables every frame costs garbage collection later. Make them once, in `enter`, and reuse them.

Reading a file is slow on the clock, far slower than drawing. Read in `enter` and keep what you read, and open few files in any one call.

# Lua

Screens are written in Lua 5.4. Most of the language and its standard library are there. What's missing is anything that reaches outside the screen: files, the operating system, the debugger.

## What's there

- The whole language: tables, closures, metatables, coroutines, integer division (`//`), `goto` and the rest.
- The libraries `math`, `string`, `table`, `utf8` and `coroutine`.
- The base library: `pcall`, `error`, `assert`, `type`, `tostring`, `tonumber`, `pairs`, `ipairs`, `select`, `setmetatable`, `collectgarbage` and the rest, but for the few below.
- `require`, which loads Lua files from the screen's own bundle ([Bundles](https://docs.chrono944.com/guide/bundles)).
- `print`, which the [Playground](https://docs.chrono944.com/playground) and the phone app's Developer mode show (see `log`).

## What isn't

| Missing | Instead |
|---|---|
| `io`, `dofile`, `loadfile` | `bundle.read` and `require`, for the bundle's own files |
| `os` | `time.uptime()` for milliseconds since the clock started, `time.localtime()` for the time of day |
| `warn` | `log.warn` |
| `debug`, `package`, `string.dump` | Nothing |

`load` is there, but it takes source text only: a precompiled chunk is refused.

## Numbers

Integers are 32-bit and wrap past 2,147,483,647. Floats are 32-bit, good to 6 significant digits.

That's plenty for a screen, with one thing to watch: a float that keeps growing loses its fine detail. Add up milliseconds as integers, from `dt` or `time.uptime()`, and turn them into seconds only to show them.

## Errors

An error that nothing catches stops the screen ([How a screen runs](https://docs.chrono944.com/guide/how-a-screen-runs)). `pcall` catches one, as anywhere in Lua. Here a module the bundle may not have:

```lua
local ok, extras = pcall(require, "extras")
if not ok then
  log.warn("no extras: " .. extras)
  extras = nil
end
```

## Memory and garbage

Lua frees what nothing uses any more, a little at a time. Making new tables or long strings every frame keeps it busy, and that costs time later, so build what you can once in `enter` and reuse it.

`__gc` finalizers run while the screen shows, but not when its memory is freed, because it's freed all at once. Use `exit` for anything that has to happen as the screen is left.

## Recursion

Lua calling Lua can go far deeper than any screen needs. Recursion through C stops at 200 levels, fewer on a busy stack: a `string.gsub` whose replacement function calls `string.gsub`, `pcall` inside `pcall`, or a metamethod that triggers another.

## Randomness

`math.random` works as usual. In a preview it starts from the same seed at every call to `draw`, so a preview's frames come out the same each time they're drawn ([Previews](https://docs.chrono944.com/guide/previews)).

# Using an AI assistant

An AI assistant can write a good screen if it knows what exists and each version is run in the [Playground](https://docs.chrono944.com/playground). Left to guess, it reaches for files, the operating system or a framework, and none of those is there.

## What to give it

- **These docs.** [All calls](https://docs.chrono944.com/all) is everything a screen can call, and the guides say how a screen runs and what makes a good one. Tell it that nothing else exists.
- **The template folder**, to start from.
- **What the Playground shows**: what the panel draws, and what the console prints.

## A brief to start from

Paste this into any AI assistant, then say what you want the screen to do:

```text
You are writing a screen for Chrono944, a replacement clock for the
Porsche 944's dashboard. A screen is a small Lua 5.4 program. Its panel
is 128x52 pixels, amber, each pixel lit or not. Three buttons
sit under it: A on the left, B in the middle, C on the right.

The whole API is at https://docs.chrono944.com, and in one text file at
https://docs.chrono944.com/llms-full.txt. Read it before writing code.
Only what it lists exists: Lua's own string, table, math, utf8 and
coroutine, and Chrono944's calls. No io, os, network or other libraries.

Work like this:
1. Start from the template: a folder holding main.lua and manifest.json.
2. After every change, give me the whole main.lua. I run it in the
   Playground, https://docs.chrono944.com/playground, on the clock's
   own code, and tell you what the panel shows and what it prints.
3. Fix every error it prints before going on.

Unless I say otherwise, follow these design rules:
- The driver reads it at a glance from the driver's seat. Pick the one
  number or word that matters and draw it in the biggest type that fits.
  Everything else is smaller and optional.
- Lit pixels only: straight lines, 1-pixel outlines, fills only for real
  values such as a bar's level. No gradients, shadows or textures.
- Keep what must be read in y = 0 to 32. The button hints
  cover y = 37 to 51 while they show.
- For text you can't know in advance, use the "fixed" faces. Measure text
  with gfx.text_width. Keep a changing number from moving sideways.
- A missing engine reading is nil: show dashes, never 0.
- Move only to show a change. Numbers show the latest value at once.
- Restraint, like a 1980s Porsche instrument, not a phone app.

Don't publish anything: I'll do that.
```

## How it should work

Every change goes through the [Playground](https://docs.chrono944.com/playground), as the brief says. It runs the screen on the clock's own code, with its buttons, and the car, phone and settings as you set them. An error prints with the line it was on, and so does a call stopped for running too many Lua instructions. Tell the assistant what the panel shows, and paste in what the console prints.

When it looks right, you pack it with the [Packer](https://docs.chrono944.com/pack), which makes the `.c944s` file. It refuses what the clock would refuse. The first time it packs a folder it gives it an `id`, saved into `manifest.json` or shown as a line to add. That `id` should be left alone, and taken out of a copied folder so the copy becomes a screen of its own.

## What it should know

The brief carries the design rules. Beyond them, the points an assistant most often gets wrong:

- **Holds are the clock's.** `B_hold` or `C_hold` in `screen.nav`, heard as `screen.long_pressed`. Time a hold yourself with `buttons.is_down` only when the clock's won't do: the button still taps when it's let go. Holding A goes home: leave it so unless the screen needs every button, and then give `A_hold` and keep a press that runs `screen.switch_to` to leave.
- **The top level runs more than once**, with little memory and few calls. It declares settings and says what the screen is called. Tables are built in `enter`, files read in `enter` and kept.
- **Settings change while the screen shows.** Anything worked out from one in `enter` is worked out again in `settings_changed`. A setting's `key` is what its value is saved under, so renaming it starts it again from its default. Keep the list short.
- **A preview's `draw(t)` depends on `t` alone**, on factory settings, and its last frame runs on into its first.
- **Each call is small.** A call is stopped at 500 ms, and the clock is far slower than a computer: under 100,000 Lua instructions a frame in the Playground's count. No new tables every frame, no file read every frame.
- **A screen that's left goes on later from where it was.** `exit` runs each time it's left, and `resumed`, not `enter`, as it shows again. So `exit` never throws away what `draw` needs. It can start again from the top too, so what matters goes in `saved`.
- **`__gc` doesn't run when a screen's memory is freed.** What has to happen goes in `exit`.
- **List in `uses` only what it uses.** The owner sees the list before adding the screen.

[Designing a screen](https://docs.chrono944.com/guide/designing) ends with a list of checks to run before sharing a screen. The clock won't catch a broken screen for you: it refuses only a file it can't take at all, and adds anything else, which the phone app says stopped working if it fails. The Playground is where to find that out.

## What stays yours

Publishing is yours: it happens in your phone app, signed in as you, and agreeing to the add-on terms is yours.

Before publishing, a screen needs its own `id` (never a sample's), a `version` not published before, and a `title`. A refusal says why in a sentence: fix that and try again, within the store's 5 uploads a day ([Publishing](https://docs.chrono944.com/guide/publishing)).

# Reference

## anim

The sums behind fades, slides and scrolling text.

They work on the numbers given and read no clock: keep time with `dt` or `time.uptime()` and pass it in.

### `anim.marquee(overflow, longest, ms) -> integer`

How far a line too wide for its box is scrolled, `ms` into its scroll.

Lines beside each other scroll together, starting and finishing at once: give each line its own overflow, and all of them the longest. The scroll is still for 2000 ms, goes across at about 20 pixels a second (taking 1000 ms at least), is still for 1500 ms, and goes round again. Draw the line at its box's left minus the result, inside a `gfx.clip` of the box.

Works in: load, live, draw, preview

Arguments:

- `overflow` (number): How many pixels too wide this line is. 0 or less never moves.
- `longest` (number): How many pixels too wide the widest of the lines is.
- `ms` (number): How long the lines have been scrolling, in milliseconds.

Returns integer: How many pixels to move the line left, from 0 to `overflow`.

```lua
local line, box = "A title too long for its box", 96
local shown_at

function screen.enter()
  shown_at = time.uptime()
end

function screen.draw()
  local over = gfx.text_width(line, "fixed") - box
  local x = anim.marquee(over, over, time.uptime() - shown_at)
  gfx.clip(16, 10, box, 16)
  gfx.text(16 - x, 10, line, "fixed")
end
```

### `anim.ramp(ms, duration) -> number`

How far `ms` is through `duration`, from 0 to 1: a fade's level.

`1 - anim.ramp(ms, duration)` fades out instead.

Works in: load, live, draw, preview

Arguments:

- `ms` (number): The time since the fade began, in milliseconds.
- `duration` (number): How long the fade takes, in milliseconds. 0 or less gives 1 at once.

Returns number: 0 at the start, rising evenly to 1 at `duration` and staying there.

```lua
local saved_at = -1000

screen.nav = { B = "ok" }

function screen.pressed(button)
  if button == "B" then saved_at = time.uptime() end
end

function screen.draw()
  gfx.dither(1 - anim.ramp(time.uptime() - saved_at, 600))
  gfx.text(64, 10, "SAVED", "fixed", "center")
end
```

### `anim.swipe(ms [, way]) -> integer, number, boolean`

Where a slide from one line of text to the next is, `ms` into it.

The old text slides away and fades for 200 ms, then the new one slides in and fades up for 200 ms. From 400 ms on, it's at rest: 0, 1, true.

Works in: load, live, draw, preview

Arguments:

- `ms` (number): The time since the change, in milliseconds.
- `way` (string, optional, default "next"): `"next"`: out to the left and in from the right. `"back"`: the other way round.

Returns:

1. integer: How far to move the text sideways, in pixels.
2. number: How much of it shows, from 0 to 1, for `gfx.dither`.
3. boolean: True for the new text arriving, false for the old one leaving.

```lua
local words = { "ONE", "TWO", "THREE" }
local now, before, changed_at = 1, 1, -1000

screen.nav = { B = "next" }

function screen.pressed(button)
  if button == "B" then
    before, now, changed_at = now, now % #words + 1, time.uptime()
  end
end

function screen.draw()
  local x, level, arriving = anim.swipe(time.uptime() - changed_at)
  local text = words[arriving and now or before]
  gfx.dither(level)
  gfx.text((gfx.width - gfx.text_width(text, "fixed")) // 2 + x, 14, text, "fixed")
end
```

## bundle

Reads the screen's own files: text, pictures, fonts and data.

A screen reads only the files in its own bundle, the folder the Packer packed. Every file is checked against the checksum the bundle carries for it each time it's read, so a damaged file is never used.

Reading is slow on the clock ([Limits](https://docs.chrono944.com/guide/limits)), so read in `enter` and keep what you read.

### `bundle.font(path) -> Font|nil`

Loads a font from the bundle, for the text calls.

Put BDF fonts in the screen's folder: the Packer converts each to the clock's own font, stored as big.bdf.c94f for big.bdf, and `bundle.font("big.bdf")` loads it by the name you gave it. A font is up to 40 pixels tall, and draws the printable ASCII characters, from the space to `~` ([Bundles](https://docs.chrono944.com/guide/bundles)).

Give the Font where `gfx.text`, `gfx.text_width` or `gfx.marquee` take a size, and it draws the text in its own letters.

Reading is slow on the clock ([Limits](https://docs.chrono944.com/guide/limits)), so load a font once, in `enter` or the first time it's drawn, and keep it.

Works in: live, draw, preview

Arguments:

- `path` (string): The font's path as you named it, such as `"big.bdf"` or `"fonts/big.bdf"`: the bundle holds big.bdf as big.bdf.c94f, and that name works too.

Returns Font|nil: The font, or nil if the bundle has no such file.

Note: A file of that name the Packer didn't convert, such as a font added to the bundle some other way, is an error: pack the screen again.

```lua
local big

function screen.enter()
  big = bundle.font("big.bdf")
end

function screen.draw()
  gfx.text(64, 16, "12.4", big, "center")
end
```

### `bundle.image(path) -> Image|nil`

Loads a picture from the bundle, for `gfx.image`.

Put PNG, GIF and BMP files in the screen's folder: the Packer converts each to the clock's own one-colour picture, stored as logo.png.c94i for logo.png, and `bundle.image("logo.png")` loads it by the name you gave it. A picture is up to 256 pixels a side and 16 KB once converted, and an animation up to 256 frames ([Bundles](https://docs.chrono944.com/guide/bundles)).

Reading is slow on the clock ([Limits](https://docs.chrono944.com/guide/limits)), so load a picture once, in `enter` or the first time it's drawn, and keep it.

Works in: live, draw, preview

Arguments:

- `path` (string): The picture's path as you named it, such as `"logo.png"` or `"art/car.gif"`: the bundle holds logo.png as logo.png.c94i, and that name works too.

Returns Image|nil: The picture, or nil if the bundle has no such file.

Note: A file of that name the Packer didn't convert, such as a picture added to the bundle some other way, is an error: pack the screen again.

```lua
local logo

function screen.enter()
  logo = bundle.image("logo.png")
end

function screen.draw()
  gfx.image(logo, 0, 0)
  gfx.text(0, 26, logo.width .. " x " .. logo.height, 12)
end
```

### `bundle.json(path) -> any`

Loads a data file from the bundle: the value its JSON holds, a table for an object or a list.

Put `.json` files in the screen's folder, any but `manifest.json`: the Packer converts each to the Lua that makes the same table, under the same name, so `bundle.json("gears.json")` loads gears.json. In the table an object's keys are its fields and a list's items are numbered from 1. A JSON `null` is nil, so a list with one keeps its length but for a null at its end. Numbers are the clock's own ([Bundles](https://docs.chrono944.com/guide/bundles)). Lists and objects go up to 16 deep.

It works at the top level too, so data can set the screen's name or settings. Each call reads the file again and makes a new table, and reading is slow on the clock ([Limits](https://docs.chrono944.com/guide/limits)): call it once, at the top level or in `enter`, and keep the table.

Works in: load, live, draw, preview

Arguments:

- `path` (string): The file's path in the bundle, such as `"gears.json"` or `"data/cars.json"`.

Returns any: What the file holds, or nil if the bundle has no such file.

Note: The data can't reach the screen's globals: it only gives back the file's value. A file the Packer didn't convert, or one with a mistake in it, is an error naming the file.

```lua
local gears = bundle.json("gears.json")

function screen.draw()
  for i, ratio in ipairs(gears) do
    gfx.text(4, (i - 1) * 9, string.format("%d  %.2f", i, ratio), 8)
  end
end
```

### `bundle.read(name) -> string|nil`

Reads one of the bundle's files whole, as a string.

Reading is slow on the clock ([Limits](https://docs.chrono944.com/guide/limits)), so read in `enter` and keep what you read.

Works in: live, draw

Arguments:

- `name` (string): The file's path in the bundle, such as `"notes.txt"` or `"data/table.txt"`.

Returns string|nil: The file's contents, or nil if the bundle has no such file.

Note: A file that isn't the bytes its checksum says, damaged on its way to the clock or in its storage, is an error rather than read.

```lua
local notes

function screen.enter()
  notes = bundle.read("notes.txt") or "NO NOTES"
end

function screen.draw()
  gfx.marquee(0, 10, 128, notes, "fixed", time.uptime())
end
```

## buttons

The three buttons, A, B and C, read as they are now.

A tap is the screen's when the button is let go, and comes as `screen.pressed`. B or C has a hold only when the screen's hints give it one, and holding A goes home unless the screen takes A's hold with `A_hold`. [Buttons](https://docs.chrono944.com/guide/buttons) has the rules.

### `buttons.is_down(button) -> boolean`

Whether the button is down now, so a screen can time a hold of its own.

Only in a press the screen gets: not one that's bringing the hints back. Taps and the clock's own holds come as [screen.pressed](https://docs.chrono944.com/callbacks/pressed) and [screen.long_pressed](https://docs.chrono944.com/callbacks/long_pressed).

Works in: live, draw

Arguments:

- `button` (string): `"A"`, `"B"` or `"C"`.

Returns boolean: True while it's down.

```lua
function screen.draw()
  gfx.text(64, 10, buttons.is_down("C") and "DOWN" or "UP", "fixed", "center")
end
```

## distance

The screen's own distance counters, counted by the owner's phone.

Needs `"distance"` in manifest.json's `uses`. The phone works out how far the car goes from its own location, only while it's with the clock and the key is on, and tells the clock the distance alone: a screen never gets where the car is, its route or its speed. The numbers move in steps, a few times each minute. As the owner adds the screen, the phone app says it counts distance and asks for the phone's location; without it the screen isn't added. A screen that also makes web requests may wait for a person to review it before it's published.

A counter is a name and a distance, such as an odometer and a trip, and every counter counts the same drives. They keep counting while other screens show, and are kept through the key being turned off, restarts and new versions of the screen. No other screen can see them, and they go when the owner removes the screen. A counter starts to count once the screen sets or resets it, or, from the moment the screen is added, when it's declared as a `"distance"` setting (see Setting), which the owner also sees in the phone app.

What a screen sets is seen at once by `distance.read`. The clock writes counters to flash at most every 30 seconds while they change, and as the screen closes and the clock sleeps, so a power cut can lose that much of what the screen itself set. The phone sends its total for the drive again, so the distance driven isn't lost with it.

Distance from a phone's location is close to what the car's own odometer counts, and not the same. Don't call it the car's recorded mileage.

```lua
settings.declare { { key = "odometer", type = "distance", title = "Odometer", edit = "set" } }

function screen.draw()
  local _, tenths = distance.read("odometer")
  gfx.text(64, 8, string.format("%d", tenths // 10), 28, "center")
  local _, drive = distance.drive()
  if drive then gfx.text(64, 38, string.format("+%d.%d", drive // 10, drive % 10), "fixed", "center") end
end
```

### `distance.counting() -> string`

Whether distance is being counted for this screen now, or why not.

The first of these that's so:

`"key_off"`: the key is off.

`"no_phone"`: no phone is with the clock, or one has only just connected.

`"update_app"`: the phone's app is too old to count distance.

`"paused"`: the phone can't use its location now, or the owner hasn't let this screen count.

`"counting"`: the phone is counting.

It doesn't need `"distance"` in `uses`.

Works in: live, draw, preview

Since API 13

Returns string: `"key_off"`, `"no_phone"`, `"update_app"`, `"paused"` or `"counting"`.

Note: In a preview it's `"counting"`.

```lua
local WORDS = { no_phone = "NO PHONE", update_app = "UPDATE APP", paused = "LOCATION OFF" }

function screen.draw()
  gfx.text(64, 10, WORDS[distance.counting()] or "ALL GOOD", "fixed", "center")
end
```

### `distance.drive() -> integer|nil, integer|nil`

How far this drive has come, or nil with no drive open.

A drive opens when the phone starts counting. It ends once the phone has been away, or the key off, for 2 minutes: one back sooner goes on with the same drive. It's what this screen has counted, so a screen added part way through a drive has less of it than the drive is long. It's nil too while the owner hasn't let this screen count, whatever others do.

Works in: live, draw, preview

Since API 13

Returns:

1. integer|nil: Meters this drive, or nil.
2. integer|nil: The same in tenths of the owner's unit, cut as `distance.read` cuts them, or nil.

Note: In a preview it reads 68,400 meters.

```lua
function screen.draw()
  local _, tenths = distance.drive()
  local shown = tenths and string.format("%d.%d", tenths // 10, tenths % 10) or "PARKED"
  gfx.text(64, 8, shown, 24, "center")
  gfx.text(64, 38, "THIS DRIVE", "fixed", "center")
end
```

### `distance.read(name) -> integer, integer`

How far one of the screen's counters has come.

A counter that has never been set, reset or declared as a setting reads `0, 0`, and reading one doesn't make it. A change made earlier in the same call is seen at once. `settings.<key>` gives the same meters for a counter that's a `"distance"` setting.

Works in: live, draw, preview

Since API 13

Arguments:

- `name` (string): Its name: a letter or `_`, then letters, digits and `_`, up to 23 characters, and not a word Lua keeps for itself.

Returns:

1. integer: Meters, at most 2,147,483,647, where it stops.
2. integer: The same in tenths of the owner's unit, a mile or a kilometer as `system.units` says. Cut, never rounded, so `tenths // 10` never shows a mile that hasn't been driven yet.

Note: In a preview a counter reads 68,400 meters, or 198,684,300 if it's a setting the owner may set, always in miles.

```lua
settings.declare { { key = "trip", type = "distance", title = "Trip", edit = "reset" } }

function screen.draw()
  local _, tenths = distance.read("trip")
  gfx.text(64, 8, string.format("%d.%d", tenths // 10, tenths % 10), 28, "center")
  gfx.text(64, 38, system.units == "metric" and "KM" or "MI", "fixed", "center")
end
```

### `distance.reset(name)`

Takes one of the screen's counters back to 0, which counts on from there.

It's `distance.set(name, 0)`: a reset trip goes on counting. A name that isn't a counter yet becomes one.

Works in: live

Since API 13

Arguments:

- `name` (string): Its name, as `distance.read` takes it.

Note: Not in `draw`: change a counter in `update` or where a button is handled.

```lua
settings.declare { { key = "trip", type = "distance", title = "Trip", edit = "reset" } }

screen.nav = { B_hold = "replay" }

function screen.long_pressed(button)
  if button == "B" then distance.reset("trip") end
end

function screen.draw()
  local _, tenths = distance.read("trip")
  gfx.text(64, 8, string.format("TRIP %d.%d", tenths // 10, tenths % 10), 16, "center")
end
```

### `distance.set(name, meters)`

Sets one of the screen's counters, which counts on from there.

A new name makes a new counter. A screen has up to 8, its `"distance"` settings among them, and keeps each for good: a counter is only given back when the owner removes the screen. So keep a counter's name from one version of the screen to the next.

Works in: live

Since API 13

Arguments:

- `name` (string): Its name, as `distance.read` takes it.
- `meters` (integer): Where to count on from: 0 to 2,147,483,647 meters.

Note: Not in `draw`: change a counter in `update` or where a button is handled.

## drives

The screen's own list of past drives: when each started, and how far it was.

Needs `"drives"` in manifest.json's `uses`, with or without `"distance"`. Drives are counted by the owner's phone as `distance` says, and the owner is asked for the phone's location the same way. The list starts with the first drive after the screen is added, and keeps the last 1000: a new one then replaces the oldest. It's kept through restarts and new versions of the screen, and goes when the owner removes the screen.

The phone keeps the route of each drive and shows it to the owner on a map. A route never leaves the phone, and a screen can't ask for one. The owner can delete a drive in the phone app, which takes it off this list and leaves the counters as they are.

### `drives.count() -> integer`

How many past drives are kept.

Works in: live, draw, preview

Since API 13

Returns integer: 0 to 1000. The drive open now isn't one until it ends.

Note: In a preview it's 5.

### `drives.read(first [, count]) -> Drive[]`

Some of the past drives, newest first.

The drives move up a place when one ends, and when the owner deletes one in the phone app.

Works in: live, draw, preview

Since API 13

Arguments:

- `first` (integer): Where to start: 1 is the newest.
- `count` (integer|nil, optional): How many, 1 to 16: 16 if left out.

Returns Drive[]: A new list each time: fewer than asked past the oldest, and an empty one after it.

Note: In a preview they're 5 made-up drives.

```lua
function screen.draw()
  for i, drive in ipairs(drives.read(1, 3)) do
    local when = drive.month and string.format("%d/%d", drive.month, drive.day) or "--"
    local far = string.format("%d.%d", drive.tenths // 10, drive.tenths % 10)
    gfx.text(6, i * 14 - 10, when, "fixed")
    gfx.text(122, i * 14 - 10, far, "fixed", "right")
  end
end
```

## ecu

Live readings from the car's engine computer.

Needs `"ecu"` in manifest.json's `uses`, which also keeps the engine computer connected while the screen shows. Each reading is a field: the latest value, or nil when there's no reading or the latest is more than 3 seconds old. Show nil as something other than zero: it means no reading, not a reading of 0.

Reading is all a screen can do: nothing here sends anything to the engine computer.

```lua
local function reading(x, label, value)
  gfx.text(x, 2, label, 10)
  gfx.text(x, 14, value and tostring(value) or "--", 16)
end

function screen.draw()
  reading(4, "OIL", ecu.oil_psi)
  reading(70, "WATER", ecu.coolant_c)
end
```

| Call | | Works in |
|---|---|---|
| `ecu.advance_deg : integer\|nil` | Ignition advance, in degrees before top dead centre. | live, draw |
| `ecu.afr : number\|nil` | Air-fuel ratio, to a tenth, such as 14.7. | live, draw |
| `ecu.after_start : boolean\|nil` | Whether the engine computer is adding extra fuel just after a start. | live, draw |
| `ecu.baro_kpa : integer\|nil` | Barometric pressure, in kPa. | live, draw |
| `ecu.battery_v : number\|nil` | Battery voltage, to a tenth of a volt. | live, draw |
| `ecu.boost_duty_pct : integer\|nil` | Boost control valve duty, in percent. | live, draw |
| `ecu.boost_target_kpa : integer\|nil` | The manifold pressure boost control aims for, in kPa. | live, draw |
| `ecu.coolant_c : integer\|nil` | Coolant temperature, in °C. | live, draw |
| `ecu.cranking : boolean\|nil` | Whether the engine is cranking on the starter. | live, draw |
| `ecu.fuel_psi : integer\|nil` | Fuel pressure, in psi. | live, draw |
| `ecu.gear : integer\|nil` | The gear, as the engine computer reports it. | live, draw |
| `ecu.iat_c : integer\|nil` | Intake air temperature, in °C. | live, draw |
| `ecu.knock_deg : integer\|nil` | Ignition timing taken out for knock, in degrees. | live, draw |
| `ecu.map_kpa : integer\|nil` | Manifold pressure, in kPa absolute (not boost). | live, draw |
| `ecu.oil_psi : integer\|nil` | Oil pressure, in psi. | live, draw |
| `ecu.pulse_width_us : integer\|nil` | Injector pulse width, in microseconds. | live, draw |
| `ecu.rpm : integer\|nil` | Engine speed, in revolutions a minute. | live, draw |
| `ecu.running : boolean\|nil` | Whether the engine is running. | live, draw |
| `ecu.speed_kph : integer\|nil` | Road speed, in km/h. | live, draw |
| `ecu.sync_loss : integer\|nil` | How many times the engine computer has lost crank sync, 0 to 255. | live, draw |
| `ecu.tps : integer\|nil` | Throttle position, in percent: 0 closed, 100 wide open. | live, draw |
| `ecu.ve_pct : integer\|nil` | Volumetric efficiency from the fuel table, in percent. | live, draw |
| `ecu.warmup : boolean\|nil` | Whether the engine computer is adding extra fuel while the engine warms up. | live, draw |

### `ecu.connected : boolean`

Whether an engine computer is connected and has sent a reading.

While it's connected its readings can still be nil, when the latest is more than 3 seconds old: show those as out of date.

Works in: live, draw

## gfx

Draws on the clock's panel: shapes, text, images and effects.

The panel is 128 by 52 pixels, one bit each, with (0, 0) at the top left; `gfx.width` and `gfx.height` hold those two numbers. It starts each frame blank. Anything drawn off it is cut off, and a coordinate with a fraction is rounded down.

What has to be read belongs in y = 0 to 32: the hints cover y = 37 to 51 while they show ([Buttons](https://docs.chrono944.com/guide/buttons)).

A text size is a height in pixels from 7 to 40, 12 if left out, or a face of letters all one width: `"fixed"` (Terminus Bold 16), `"fixed14"` or `"fixed20"`. `gfx.text` and `gfx.text_width` also take the clock face's own seven-segment digits, `"seg32"` and `"seg48"`, for numbers that look like the clock's: their digits are 25 and 37 pixels high, starting 4 and 6 pixels below the y given. [Designing a screen](https://docs.chrono944.com/guide/designing) says which to use. Check where text lands in the [Playground](https://docs.chrono944.com/playground): it draws every size as the clock does.

Or give a Font where a size goes: `bundle.font` loads one of the screen's own, and every text call draws in its letters ([Bundles](https://docs.chrono944.com/guide/bundles)).

Text is UTF-8, drawn in the clock's ASCII letters: accents are dropped ("Björk" shows Bjork), decorated letters show plain, and anything else shows as "?". With the owner's language pack on (in the phone app), accented letters, Greek, Cyrillic, everyday Chinese, Japanese and Korean, and a few symbols draw as themselves; Chinese, Japanese and Korean characters, and ★ ☆ ♡, take two letters' width. From size 20 up, and in a Font, accents are always dropped. A Font draws a character it hasn't as its own "?".

So measure text with `gfx.text_width`, and lay out text that follows other text from the x `gfx.text` returns: one character can be several bytes, and some draw as more than one letter ("Ⅷ" draws VIII) or as one letter twice as wide.

What `gfx.dither`, `gfx.clip` and `gfx.mark` set lasts until the call ends and is undone then, so each `draw` starts solid, with no clip and nothing marked.

| Call | | Works in |
|---|---|---|
| `gfx.height : integer` | The panel's height in pixels: 52. | load, live, draw, preview |
| `gfx.width : integer` | The panel's width in pixels: 128. | load, live, draw, preview |

### `gfx.clear([x, y, w, h])`

Unlights the whole panel, or one rectangle of it.

The panel starts each frame blank, so this is for cutting a hole in what's already drawn, or for starting again after `gfx.mark`. Inside a `gfx.clip`, only what's inside the clip is cleared.

Works in: draw, preview

Arguments:

- `x` (number, optional): The x of its left edge. Leave out all four to clear the whole panel.
- `y` (number, optional): The y of its top edge.
- `w` (number, optional): The width in pixels.
- `h` (number, optional): The height in pixels.

```lua
function screen.draw()
  gfx.fill(0, 0, 128, 32)
  gfx.clear(8, 8, 112, 16)
  gfx.text(64, 10, "INSIDE", 12, "center")
end
```

### `gfx.clip([x, y, w, h])`

Keeps everything drawn after it inside one rectangle.

It lasts until `gfx.clip()` with no arguments, or the end of the call. A new clip replaces the one before.

Works in: draw, preview

Arguments:

- `x` (number, optional): The x of its left edge. Leave out all four to stop clipping.
- `y` (number, optional): The y of its top edge.
- `w` (number, optional): The width in pixels.
- `h` (number, optional): The height in pixels.

```lua
function screen.draw()
  gfx.rect(20, 8, 88, 18)
  gfx.clip(21, 9, 86, 16)
  gfx.text(4, 10, "CUT AT THE BOX", "fixed")
end
```

### `gfx.dissolve(level [, x, y, w, h])`

Fades from what `gfx.mark` kept to what's drawn now, `level` of the way.

This fades one whole picture into another, such as one word into the next, which `gfx.dither` can't: a dither only adds or takes away what's drawn after it. Draw the old picture, mark it, clear and draw the new one, then dissolve. Outside the rectangle, if one is given, the panel stays as it's drawn now.

Works in: draw, preview

Arguments:

- `level` (number): How far from the marked picture to the new one, from 0 to 1.
- `x` (number, optional): The x of the part to blend's left edge. Leave out all four for the whole panel.
- `y` (number, optional): The y of its top edge.
- `w` (number, optional): The width in pixels.
- `h` (number, optional): The height in pixels.

Note: Needs a `gfx.mark()` earlier in the same call: without one it's an error.

```lua
local words = { "OIL", "WATER", "FUEL" }
local now, before, changed_at = 1, 1, -1000

screen.nav = { B = "next" }

function screen.pressed(button)
  if button == "B" then
    before, now, changed_at = now, now % #words + 1, time.uptime()
  end
end

function screen.draw()
  gfx.text(64, 14, words[before], "fixed", "center")
  gfx.mark()
  gfx.clear()
  gfx.text(64, 14, words[now], "fixed", "center")
  gfx.dissolve(anim.ramp(time.uptime() - changed_at, 300))
end
```

### `gfx.dither([level])`

Shows whatever's drawn after it only part of the way, for fading it in or out.

It uses the dither the clock's own screen changes use, and works on shapes, text, images and clears alike. It lasts until another `gfx.dither` or the end of the call. A dither only adds or takes away what's drawn after it; to fade one picture into another, use `gfx.mark` and `gfx.dissolve`.

Works in: draw, preview

Arguments:

- `level` (number, optional, default 1): How much shows, from 0 (nothing) to 1 (all of it: solid again).

```lua
local shown_at

function screen.enter()
  shown_at = time.uptime()
end

function screen.draw()
  gfx.dither(anim.ramp(time.uptime() - shown_at, 400))
  gfx.text(64, 10, "BOOST", "fixed", "center")
end
```

### `gfx.fill(x, y, w, h)`

Lights a whole rectangle.

Works in: draw, preview

Arguments:

- `x` (number): The x of its left edge.
- `y` (number): The y of its top edge.
- `w` (number): The width in pixels.
- `h` (number): The height in pixels.

```lua
local level = 0.7

function screen.draw()
  gfx.rect(4, 12, 120, 10)
  gfx.fill(6, 14, math.floor(116 * level), 6)
end
```

### `gfx.image(image, x, y [, frame [, sx, sy, sw, sh]])`

Draws a picture from the bundle with its top left corner at x, y.

Its light pixels are lit; its dark ones leave what's already drawn under them. A `gfx.clip` holds it and a `gfx.dither` fades it, as they do everything drawn.

An animation draws the frame asked for: to play one, choose the frame by the time, from its `frame_ms`. To draw one part of a picture, such as one sprite of a sheet, give that part's rectangle in the picture: the part is drawn with its own top left corner at x, y, and anything of it past the picture's edges draws nothing.

Works in: draw, preview

Arguments:

- `image` (Image): The picture `bundle.image` returned.
- `x` (number): The x of its left edge.
- `y` (number): The y of its top edge.
- `frame` (integer, optional, default 1): Which frame to draw, from 1 to `image.frames`. Any other is an error.
- `sx` (number, optional): The x of the part's left edge in the picture, from 0 at the picture's left. Give all four of sx, sy, sw and sh to draw a part, or none of them to draw all of it.
- `sy` (number, optional): The y of the part's top edge in the picture, from 0 at its top.
- `sw` (number, optional): The part's width in pixels.
- `sh` (number, optional): The part's height in pixels.

```lua
local logo

function screen.enter()
  logo = bundle.image("logo.png")
end

function screen.draw()
  gfx.image(logo, (gfx.width - logo.width) // 2, 16)
end
```

```lua
local walk, length

function screen.enter()
  walk = bundle.image("walk.gif")
  length = 0
  for _, ms in ipairs(walk.frame_ms) do
    length = length + ms
  end
end

-- The frame showing at `ms`, played round and round.
local function frame_at(ms)
  if length == 0 then return 1 end
  ms = ms % length
  for frame, frame_ms in ipairs(walk.frame_ms) do
    if ms < frame_ms then return frame end
    ms = ms - frame_ms
  end
  return walk.frames
end

function screen.draw()
  gfx.image(walk, 56, 16, frame_at(time.uptime()))
end
```

```lua
-- digits.png holds 0 to 9 in a row, each digit W wide and H high.
local W, H = 8, 12
local digits

function screen.enter()
  digits = bundle.image("digits.png")
end

-- A number drawn from the sheet, one digit's part of it at a time.
local function draw_number(n, x, y)
  local text = tostring(n)
  for i = 1, #text do
    local digit = tonumber(text:sub(i, i))
    gfx.image(digits, x + (i - 1) * W, y, 1, digit * W, 0, W, H)
  end
end

function screen.draw()
  draw_number(944, 52, 20)
end
```

### `gfx.line(x0, y0, x1, y1)`

Draws a 1-pixel line from one point to another, both ends included.

Works in: draw, preview

Arguments:

- `x0` (number): The first point's x.
- `y0` (number): The first point's y.
- `x1` (number): The second point's x.
- `y1` (number): The second point's y.

```lua
function screen.draw()
  gfx.line(0, 31, 127, 0)
  gfx.line(0, 0, 127, 31)
end
```

### `gfx.lines(points)`

Draws many lines in one call, much faster than `gfx.line` in a loop.

For drawings made of hundreds of lines, such as a wireframe or a dial's ticks.

Works in: draw, preview

Arguments:

- `points` (table): A flat list of numbers, four for each line: `{ x0, y0, x1, y1, x0, y0, x1, y1, ... }`.

Note: Up to 1024 lines a call. More, or a list whose length isn't a multiple of 4, is an error.

```lua
local ticks

function screen.enter()
  ticks = {}
  for i = 0, 12 do
    local a = math.pi * (1 + i / 12)
    local c, s = math.cos(a), math.sin(a)
    for _, v in ipairs({ 64 + c * 22, 32 + s * 22, 64 + c * 30, 32 + s * 30 }) do
      ticks[#ticks + 1] = v
    end
  end
end

function screen.draw()
  gfx.lines(ticks)
end
```

### `gfx.mark()`

Keeps the panel as it is now, for `gfx.dissolve` to fade from.

What it keeps lasts until the next `gfx.mark` or the end of the call.

Works in: draw, preview

### `gfx.marquee(x, y, w, text [, size [, ms [, align]]]) -> boolean`

Draws text in a box, scrolling it when it's too wide to fit.

Text that fits stands still, at the box's left or in its middle. Text that doesn't is cut off at the box's sides and scrolls: still for 2000 ms, across at about 20 pixels a second, still for 1500 ms, and round again.

Works in: draw, preview

Arguments:

- `x` (number): The x of the box's left edge.
- `y` (number): The y of the text's top.
- `w` (number): The box's width in pixels.
- `text` (string): UTF-8 text.
- `size` (integer|string|Font, optional, default 12): As for `gfx.text`, a Font included, but not `"seg32"` or `"seg48"`.
- `ms` (number, optional, default 0): How long the text has been showing, in milliseconds: where it is in its scroll.
- `align` (string, optional): `"center"` to centre text that fits. Anything else is an error.

Returns boolean: Whether the text is too wide for the box, and so scrolls.

Note: To scroll two lines together, use `anim.marquee` with `gfx.clip` instead.

```lua
local shown_at = 0

function screen.enter() shown_at = time.uptime() end

function screen.draw()
  local ms = time.uptime() - shown_at
  gfx.marquee(4, 4, 120, "A very long song title indeed", "fixed", ms)
  gfx.marquee(4, 18, 120, "Short", "fixed", ms, "center")
end
```

### `gfx.pixel(x, y)`

Lights one pixel.

Works in: draw, preview

Arguments:

- `x` (number): x, from 0 at the left.
- `y` (number): y, from 0 at the top.

```lua
function screen.draw()
  for x = 0, 127, 4 do
    gfx.pixel(x, 16)
  end
end
```

### `gfx.rect(x, y, w, h)`

Draws a rectangle's 1-pixel outline.

Works in: draw, preview

Arguments:

- `x` (number): The x of its left edge.
- `y` (number): The y of its top edge.
- `w` (number): The width in pixels.
- `h` (number): The height in pixels.

```lua
function screen.draw()
  gfx.rect(4, 4, 120, 26)
  gfx.text(64, 10, "OIL", "fixed", "center")
end
```

### `gfx.spinner(x, y)`

Draws the clock's own spinner, the turning ring of dots its update notice shows.

The ring is 11 pixels across, its head going round once every 720 ms. It keeps its own time from the clock's uptime, so call it every frame you want it shown and it turns, with nothing to keep track of.

Works in: draw, preview

Arguments:

- `x` (number): The x of its centre.
- `y` (number): The y of its centre.

Note: In a preview it turns with the preview's moment, so each frame draws the same every time.

```lua
function screen.draw()
  gfx.text(64, 4, "Waiting", 12, "center")
  gfx.spinner(64, 24)
end
```

### `gfx.text(x, y, text [, size [, align]]) -> integer`

Draws text with its top edge at y, and its left edge, middle or right edge at x.

Works in: draw, preview

Arguments:

- `x` (number): Where the text starts, or its middle, or where it ends, as `align` says.
- `y` (number): The y of its top edge.
- `text` (string): UTF-8 text. A number is drawn as its digits.
- `size` (integer|string|Font, optional, default 12): A height from 7 to 40 pixels, a face: `"fixed"`, `"fixed14"` or `"fixed20"` (see gfx), the clock face's digits, `"seg32"` or `"seg48"`, which draw digits, `:`, `-` and spaces, or a Font of the screen's own from `bundle.font`.
- `align` (string, optional, default "left"): `"left"`, `"center"` or `"right"`. Centred, its middle is at x: `gfx.text(64, y, text, size, "center")` centres it on the panel. Right-aligned, its last character's cell ends just before x, gap after the letter included: at `gfx.width` the text sits against the panel's right edge, a pixel or so in. In a Font, its last character's advance ends at x.

Returns integer: The x just past the text, where text drawn next can start.

Warning: From size 20 up, accented letters lose their accents, even with the language pack on. If you can't know the text in advance, like a name the owner typed, use a size under 20 or a `"fixed"` face: every letter keeps its accents.

```lua
function screen.draw()
  local x = gfx.text(4, 4, "88", 30)
  gfx.text(x + 2, 20, "PSI", 10)
  gfx.text(gfx.width, 4, "OIL", "fixed", "right")
end
```

### `gfx.text_width(text [, size]) -> integer`

Measures how wide text would draw, without drawing it.

Use it to centre text, right-align it or check that it fits, never `#text` times a letter's width: one character can be several bytes, and some draw as more than one letter. The x `gfx.text` returns can be more: a pixel, for the gap after the last letter, and for the `seg32`/`seg48` faces, the rest of the last character's cell. In a Font it's how far its characters move the pen on, each by its advance, the same as `gfx.text` returns.

Works in: load, live, draw, preview

Arguments:

- `text` (string): UTF-8 text. A number is measured as its digits.
- `size` (integer|string|Font, optional, default 12): As for `gfx.text`.

Returns integer: The width in pixels.

```lua
function screen.draw()
  local text = "14.7"
  gfx.text(124 - gfx.text_width(text, 20), 6, text, 20)
end
```

## json

JSON text to Lua values and back.

For reading what a web request answers, and for writing what it sends. Strict JSON both ways: text that isn't JSON doesn't decode, and a value JSON can't spell doesn't encode. Works anywhere, in a preview too.

### `json.decode(text) -> any|nil, string|nil`

The value JSON text spells, as Lua: for reading a web answer's `body`.

Objects become tables keyed by their names, lists become tables numbered from 1, `null` becomes nil and `true` and `false` booleans. A number is an integer when it's whole and fits one, and a float otherwise. Lists and objects go 16 deep at most.

Text that isn't JSON gives nil and the reason, such as `"unexpected character at byte 12"`.

Works in: load, live, draw, preview

Since API 11

Arguments:

- `text` (string): The JSON, such as a web answer's `body`.

Returns:

1. any|nil: The value, or nil when the text isn't JSON (or is `null`).
2. string|nil: Why it isn't JSON, or nil when it is.

Note: A `null` in a list leaves its place empty, so `#` may not count past it.

```lua
local forecast = json.decode('{"name":"Tonight","temperature":41,"wind":["5 mph","NW"]}')

function screen.draw()
  gfx.text(0, 4, forecast.name .. " " .. forecast.temperature .. "F", "fixed")
  gfx.text(0, 24, forecast.wind[1] .. " " .. forecast.wind[2], "fixed")
end
```

### `json.encode(value) -> string`

The JSON text for a Lua value: for a request's body, or to keep a table as text.

A table numbered 1 to n with nothing else in it is written as a list; any other table, an empty one included, as an object, whose keys must all be text. nil is `null`. Lists and objects go 16 deep at most.

A function, a table inside itself, a number that isn't finite or text that isn't UTF-8 is an error.

Works in: load, live, draw, preview

Since API 11

Arguments:

- `value` (any): The value: nil, a boolean, a number, text or a table of these.

Returns string: Its JSON, with no spaces.

```lua
local text = json.encode({ name = "boost", peaks = { 12, 14.5, 9 } })

function screen.draw()
  gfx.text(0, 4, #text .. " bytes", "fixed")
end
```

## log

Lines for finding out what a screen is doing.

`log.warn` and `print` both write them. The [Playground](https://docs.chrono944.com/playground) shows them as they come. On the clock, the phone app's Developer mode shows the newest 4000 bytes of them on the screen's log, under why it last stopped, with a button to copy them, the screen showing or not. A line the same as the one just before it, while the screen shows, counts up rather than taking another. They're saved as the screen closes or stops, so everything printed since it opened is lost if the clock restarts while it shows: the log says why it stopped. Lua's own `warn` isn't there: use `log.warn`.

### `log.warn(text)`

Writes a line marked as a warning, kept with the screen's other lines.

Works in: load, live, draw

Arguments:

- `text` (string): The line. A number is written as its digits. Longer than 199 bytes, it's cut.

## media

What the driver's phone is playing, and the presses that control it.

Needs `"media"` in manifest.json's `uses`. While the screen shows, the clock follows what the phone plays; leaving stops it.

In a preview, `media.read` and `media.text` give a made-up song: playing, 81 seconds into 214.

```lua
screen.nav = { A = "prev", B = "play", C = "next" }

function screen.pressed(button)
  if button == "A" then media.prev() end
  if button == "B" then media.toggle() end
  if button == "C" then media.next() end
end

function screen.draw()
  local now = media.read()
  local line = now.title ~= "" and now.title or now.status_text
  gfx.marquee(0, 8, 128, line, "fixed", time.uptime())
end
```

### `media.next()`

Skips to the next song once this call is over.

A press the phone's player can't take does nothing (see `can` in MediaState). If a call asks for more than one press, the last one counts.

Works in: live, draw

### `media.prev()`

Goes back a song once this call is over.

A press the phone's player can't take does nothing (see `can` in MediaState). If a call asks for more than one press, the last one counts.

Works in: live, draw

### `media.read() -> MediaState`

What the phone is playing now: the status, the song, how far in, and what each press would do.

It's a new table each time, so keep what you want to compare later, such as `song`.

Works in: live, draw, preview

Returns MediaState: What shows now.

Note: In a preview it's a made-up song: playing, 81 seconds into 214.

### `media.text() -> string|nil, string|nil, integer, integer, number`

The title and artist laid out for the panel, and how they're moving.

The title has `...` after it when it was cut short. Spaces round both lines are gone, and tabs and other control characters are spaces. During a change of song the lines are the song leaving, then the one arriving, and `offset` and `level` say where they are in the slide.

Works in: live, draw, preview

Returns:

1. string|nil: The first line: the title, or the artist when there's no title. Nil with neither.
2. string|nil: The second line: the artist under a title, or nil.
3. integer: How long the lines have been scrolling, in milliseconds, for `anim.marquee`.
4. integer: How far to move them sideways during a change of song, in pixels; 0 at rest.
5. number: How much of them shows, from 0 to 1, for `gfx.dither` or `gfx.dissolve`; 1 at rest.

Note: In a preview it's the made-up song `media.read` gives, with the scroll time the preview's moment.

```lua
local function centred(text, y, size, offset)
  gfx.text((gfx.width - gfx.text_width(text, size)) // 2 + offset, y, text, size)
end

function screen.draw()
  local one, two, _, offset, level = media.text()
  if one == nil then
    gfx.text(64, 14, media.read().status_text, "fixed", "center")
    return
  end
  gfx.mark()
  centred(one, 4, "fixed", offset)
  if two then centred(two, 23, 10, offset) end
  gfx.dissolve(level)
end
```

### `media.toggle()`

Plays or pauses once this call is over.

A press the phone's player can't take does nothing (see `can` in MediaState). If a call asks for more than one press, the last one counts.

Works in: live, draw

## net

Web requests, made for the screen by the owner's phone.

The clock has no network of its own. A request goes to the phone app, which makes it and sends the answer back to `screen.response`. A screen can only reach the sites manifest.json's `net` lists, by https, and addresses the owner typed into its secret settings: https, or http to one on the owner's home network. When the owner adds the screen, the phone app shows those sites and asks whether it may use the network; the owner can change that at any time, and the phone app keeps a list of every request each screen made.

Passwords, keys and addresses are secret settings (see Setting): the owner types them on the phone, which fills them into a request where it says `"{name}"`, and only where that secret's `to` allows. The clock and the screen never see them.

A sign-in setting (see Setting) is for a site that has the owner sign in with OAuth 2.0 instead: the phone opens the site's own page in its browser, keeps the key the site gives it, renews it, and fills it in where the request says `"{name}"`, only where the sign-in's `to` allows, as it does a key secret.

### `net.phone() -> string`

Whether the phone can make requests now.

`"ready"`, `"no_phone"` (no phone is with the clock) or `"update_app"` (the phone's app is too old to make them).

It doesn't need `"net"` in `uses`, so a screen can say what's missing before anything is asked.

Works in: live, draw

Since API 11

Returns string: `"ready"`, `"no_phone"` or `"update_app"`.

```lua
function screen.draw()
  local phone = net.phone()
  gfx.text(64, 10, phone == "ready" and "PHONE READY" or "NO PHONE", "fixed", "center")
end
```

### `net.request(t) -> integer|nil, string|nil`

Asks the phone to make a web request, and returns at once.

The answer comes later, to `screen.response`.

Needs `"net"` in manifest.json's `uses`, and the site in its `net`. A screen has up to 4 requests waiting at a time, so it makes at most 4 at once. After a quiet spell it may make 5 in all, the rest as answers come back, then one more every 1000 ms.

A request that can't be made now gives nil and why: `"no_phone"` (no phone is with the clock), `"update_app"` (the phone's app is too old to make requests), `"not_allowed"` (the owner hasn't let this screen use the network), `"busy"` (too many at once, or the clock is installing an update: try again later) or `"too_big"` (its url, method, headers and body, as the phone gets them, come to more than 1024 bytes). A mistake in it, such as a site that isn't listed, is an error.

In a header's value or the body, `{name}` is a secret only where name is the key of a secret the screen declares: a key secret's `to` must allow where the request goes, and an address secret there is an error. Braces around anything else, such as `{viewer}` in a GraphQL query, are sent as written.

Works in: live

Since API 11

Arguments:

- `t` (Request): The request.

Returns:

1. integer|nil: The request's ID, which its answer comes with, or nil.
2. string|nil: Why it wasn't made, or nil.

Note: Not in `exit`, where a request is an error: the screen may never run again to have its answer. Ask in `resumed` instead.

```lua
local shown = "PRESS B"

screen.nav = { B = "replay" }

function screen.pressed(button)
  if button ~= "B" then return end
  local id, why = net.request({ url = "https://api.weather.gov/gridpoints/BOU/63,61/forecast" })
  shown = id and "ASKING" or string.upper(why)
end

function screen.response(id, r)
  local forecast = r.ok and r.status == 200 and json.decode(r.body)
  local now = forecast and forecast.properties and forecast.properties.periods[1]
  shown = now and (now.temperature .. " F") or "NO FORECAST"
end

function screen.draw()
  gfx.text(64, 10, shown, "fixed", "center")
end
```

## saved

What a screen keeps for itself, from one time it opens to the next: a best lap, a count, a list.

Set a field of `saved` as you would a table's, and it's still there the next time the screen opens, after the key has been off and the clock has restarted. Each screen has its own. Removing the screen from the clock removes them; an update of it keeps them.

### `saved.<key> : boolean|number|string|table|nil`

A value the screen keeps for itself, there again the next time it opens.

Set it as you would a table's field, and it's still there after the key is turned off and the clock has restarted. Keep booleans, numbers, text and tables of them, nested up to 8 deep. A key is text of 1 to 255 bytes, or a whole number. Setting a key to nil removes it.

A screen keeps up to 4000 bytes, packed. A boolean takes 1, a number 5, and text its length and 2 more (3 more past 255 bytes), a key the same, and a table 2 for itself. A table set under two keys is kept twice, and opens as two tables. Setting something that can't be kept, or that would go past the most, is an error at that line. A table changed in place is checked as the call ends.

`saved` acts as a table for `pairs`, `ipairs`, `#`, `table.insert` and `table.remove`. It's there from `enter` on, `exit` included. The clock writes it to flash 5 minutes after a change, and at once as the screen closes and before the clock sleeps, so a power cut, a crash or a restart the phone asks for can lose up to the last 5 minutes' changes.

Works in: live, draw, preview

Note: In a preview `saved` reads empty, and changing it is an error: the phone shows every clock the same picture.

```lua
local laps

function screen.enter()
  saved.opened = (saved.opened or 0) + 1
  laps = saved.laps or {}
  saved.laps = laps
end

function screen.pressed(button)
  if button == "B" then
    table.insert(laps, time.uptime())
    if #laps > 20 then table.remove(laps, 1) end -- the last 20
  end
end

function screen.draw()
  gfx.text(64, 10, saved.opened .. " / " .. #laps, 14, "center")
end
```

## screen

The screen itself, and a way to open another.

It's the ready-made table main.lua fills in ([Screen](https://docs.chrono944.com/types/Screen)).

What a call asks happens once the call that asked is over, never inside it, and only on the screen that's showing.

### `screen.nav_showing : boolean`

Whether the hint row is up now.

False once the hints have hidden, or on a screen with none; always true while they're pinned.

Works in: live, draw

### `screen.offer(key, options)`

Offers the options of the filled choice `key`, which the owner then picks from on the phone.

It works only in `screen.fill_choices` and the `screen.response` calls after it, for the key it was given. The phone lists the options in the order given, under their groups, and can search them. The one picked is what `settings.<key>` reads from then on - for a list's field, that item's - and the phone shows its title. An empty list says there's nothing to pick. Offering ends the copy of the screen it runs in.

At most 500 options, in 64 KB as the phone receives them. A title, detail or group that's too long is cut, and a line break in one is a space.

Works in: live

Since API 12

Arguments:

- `key` (string): The filled choice's key, as `screen.fill_choices` was given it.
- `options` (table): A list of tables, each with a `value`: plain text of 1 to 127 characters, no two the same, which is what's read. And maybe a `title`, what the phone shows (the value if left out), up to 48 bytes; a `detail`, a grey line beside it, up to 48 bytes; and a `group`, the heading it's listed under, up to 32 bytes.

Note: It works in no other call, `exit` among them: the phone asks for options apart from the screen showing.

```lua
settings.declare {
  { key = "station", type = "choice", filled = true, title = "Station" },
}

function screen.fill_choices(key)
  net.request({ url = "https://api.weather.gov/stations?state=CO&limit=50" })
end

function screen.response(id, r)
  local list = {}
  local data = r.ok and json.decode(r.body)
  for _, station in ipairs(data and data.features or {}) do
    local p = station.properties
    list[#list + 1] = { value = p.stationIdentifier, title = p.name, group = p.timeZone }
  end
  screen.offer("station", list)
end

function screen.draw()
  gfx.text(64, 10, settings.station == "" and "NO STATION" or settings.station, "fixed", "center")
end
```

### `screen.switch_to(id [, page])`

Switches to another screen once this call is over, with the fade the menu uses.

An ID no screen on the clock has, or a switch the clock can't make then (a notice is showing, or a switch is already on its way), does nothing, and the screen carries on. If a call asks more than once, the last one counts.

Works in: live, draw

Arguments:

- `id` (string): The screen's ID: an add-on's, or a built-in screen's ([How a screen runs](https://docs.chrono944.com/guide/how-a-screen-runs) lists them). Anything else opens nothing.
- `page` (string, optional): Only `"time"`, with Settings' ID: opens Settings at its time editor, which comes back to this screen when it's left. Any other page is an error.

```lua
local MENU = "7d858bd9-4844-4ec6-b14e-f00f52619464" -- the menu

screen.nav = { B = "ok" }

function screen.pressed(button)
  if button == "B" then screen.switch_to(MENU) end
end

function screen.draw()
  gfx.text(64, 10, "TO THE MENU", "fixed", "center")
end
```

## settings

What the owner can change about a screen, on its page in the phone app.

Declare them once at the top of main.lua with `settings.declare`, then read each as `settings.<key>`. A screen can't change its settings: only the owner can, from the phone app.

A setting the owner changes reads its new value from the next frame. A screen that works something out from one redoes it in `settings_changed`.

### `settings.<key> : boolean|number|string|table`

A declared setting's value, as the owner set it on the phone.

It's always a value its declaration allows (see `settings.declare`). Reading a key that isn't declared, or any before `settings.declare`, is an error that names it. Settings are read-only: setting one is an error, since only the owner changes them.

A list reads as a table of its items in the owner's order, each a table of its fields' values by their keys, as `settings.buttons[1].name`: empty until the owner adds one. It's a new table each time the owner changes the list. Read it, but don't change it.

Works in: load, live, draw, preview

Note: In a preview every setting reads its `default`, whatever the owner chose, and a list reads empty: the phone shows every clock the same picture.

```lua
settings.declare {
  { key = "label", type = "text", title = "Label", default = "BOOST", max = 15 },
}

function screen.draw()
  gfx.text(64, 10, settings.label, "fixed", "center")
end
```

### `settings.declare(list)`

Declares the screen's settings: what the owner can change on its page in the phone app.

Call it once, at the top of main.lua, before reading any setting. Each entry is a table (see Setting): its `key`, which is how it's read, its `type`, its `title` on the phone, its `default`, and what else its type needs. [Settings](https://docs.chrono944.com/guide/settings) has every type, how each reads, and pages and sections.

A declaration has at most 16 settings, and 16 pages and sections besides, in 4088 bytes as the clock keeps it. A mistake in it is an error that names the setting.

Works in: load

Arguments:

- `list` (table): The settings, pages and sections, in the order the phone shows them.

```lua
settings.declare {
  { key = "shift_rpm", type = "number", title = "Shift at", default = 6500,
    min = 3000, max = 9000, step = 100, units = "rpm",
    help = "The panel flashes at this engine speed" },
  { key = "label", type = "text", title = "Label", default = "SHIFT", max = 15 },
}

screen.summary = "Shift at " .. settings.shift_rpm

function screen.draw()
  gfx.text(64, 0, settings.label, "fixed", "center")
  gfx.text(64, 16, tostring(settings.shift_rpm), 16, "center")
end
```

## system

The clock itself: its firmware, its owner's units, the car's supply and its night dimming.

```lua
function screen.draw()
  local volts = system.voltage
  gfx.text(64, 10, volts and string.format("%.1f V", volts) or "-- V", 24, "center")
end
```

| Call | | Works in |
|---|---|---|
| `system.temperature : string` | The owner's temperatures, as Chrono944's settings say: `"fahrenheit"` or `"celsius"`. | live, draw |
| `system.units : string` | The owner's units, as Chrono944's settings say: `"imperial"` or `"metric"`. | live, draw |

### `system.api() -> integer`

A number that goes up each time this API gains something.

The Packer packs a screen for the newest, and a clock won't add a screen newer than its firmware, so a screen never needs to check it.

Works in: load, live, draw

Returns integer: The number.

### `system.dimmed : boolean`

Whether the clock is dimmed for night now.

With DIMMER on and the car's lights on, Chrono944 fades its panel to NIGHT from about an hour before sunset until about an hour after sunrise, and dims it at any hour with no location or time set. With NIGHT as bright as LEVEL, it's never dimmed.

Works in: live, draw

### `system.firmware() -> string`

The clock's firmware version, as text.

Works in: load, live, draw

Returns string: The version, such as `"1.0.14-beta"`.

```lua
function screen.draw()
  gfx.text(64, 10, system.firmware(), 12, "center")
end
```

### `system.voltage : number|nil`

The car's voltage on the clock's ignition line, in volts to a tenth, such as `13.8`.

It's a guide, good to a few tenths, not a meter. It's nil with the key off, which the clock can stay awake after.

Works in: live, draw

## time

The time since the clock started, and the time of day.

Both are the time the current call began, and don't move during it. So a script can't wait for time to pass inside a call: the wait would never end, and the call would be stopped after 500 ms. Keep count with `dt` in `update` instead.

### `time.date() -> integer|nil, integer, integer, integer`

The date, or nil if the clock has never been told it.

Works in: live, draw, preview

Returns:

1. integer|nil: The year, or nil (and nothing else) if the clock has never been told the date.
2. integer: The month, 1 to 12.
3. integer: The day of the month, 1 to 31.
4. integer: The day of the week, 1 for Monday to 7 for Sunday.

Note: In a preview it always says 2026-01-01, so a screen can draw its preview the same every time.

```lua
local DAYS = { "MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN" }

function screen.draw()
  local year, month, day, weekday = time.date()
  local text = year and string.format("%s %d/%d", DAYS[weekday], month, day) or "--"
  gfx.text(64, 8, text, 16, "center")
end
```

### `time.localtime() -> integer|nil, integer, integer, boolean`

The time of day, or nil if the clock has never been told the time.

Show the hour as the owner chose: 3:41 on a 12-hour clock, with no AM or PM, and 15:41 on a 24-hour one.

Works in: live, draw, preview

Returns:

1. integer|nil: The hour, 0 to 23, or nil (and nothing else) if the clock has never been told the time.
2. integer: The minute, 0 to 59.
3. integer: The second, 0 to 59.
4. boolean: Whether the owner chose a 12-hour clock in Settings (12/24 HOUR).

Note: In a preview it always says 9:44 on a 12-hour clock, with the seconds of the preview's moment (`t // 1000 % 60`), so a clock face can draw its preview the same every time.

```lua
function screen.draw()
  local h, m, _, twelve = time.localtime()
  local text = "--:--"
  if h then
    if twelve then h = (h - 1) % 12 + 1 end
    text = string.format("%d:%02d", h, m)
  end
  gfx.text(64, 6, text, 24, "center")
end
```

### `time.uptime() -> integer`

Milliseconds since the clock started.

It counts from 0 again after about 24 days without a restart.

Works in: live, draw

Returns integer: Milliseconds, as the call began.

```lua
function screen.draw()
  if time.uptime() // 500 % 2 == 0 then
    gfx.text(64, 8, "SHIFT", 20, "center")
  end
end
```

## timer

The screen's own named timers, counting up or down.

They keep counting while other screens show, through the key being turned off, and through restarts: the time the clock was off is counted from its clock, so one that has never been told the time carries on from where it was. Each screen has its own, by name, and no other screen can see them. A new version of an add-on starts with none. A change is seen at once by `timer.read`. The clock writes them to flash at most every 10 seconds while they change, and at once as the screen closes, the clock sleeps or its time is changed, so a power cut, a crash or a restart the phone asks for can lose up to the last 10 seconds' changes. A power cut that also loses the clock's time can set a running timer back further: to when it was last written, which is soon after it last changed, or as the clock last slept.

```lua
screen.nav = { B = "play", C = "replay" }

function screen.pressed(button)
  local running = timer.read("lap")
  if button == "B" then
    if running then timer.stop("lap") else timer.start("lap") end
  elseif button == "C" then
    timer.reset("lap")
  end
end

function screen.draw()
  local _, ms = timer.read("lap")
  gfx.text(64, 6, string.format("%.1f", ms / 1000), 24, "center")
end
```

### `timer.read(name) -> boolean, integer, boolean`

Whether a timer is running, its time, and whether a countdown has reached 0.

One never started reads `false, 0, false`. A countdown reads the time left, and once that's 0 it's done and no longer running.

Works in: live, draw

Arguments:

- `name` (string): Its name.

Returns:

1. boolean: Whether it's running.
2. integer: Its time in ms: counted, or for a countdown, left. At most 2,147,483,647, about 24.8 days, where it stops counting (still reading as running until it's stopped).
3. boolean: Whether a countdown has reached 0.

### `timer.reset(name)`

Takes a timer back to never started.

It's stopped, at 0, and no longer one of the screen's 8.

Works in: live, draw

Arguments:

- `name` (string): Its name.

### `timer.start(name [, options])`

Starts a timer, or carries a stopped one on.

A new name makes a new timer, at 0. A screen has up to 8: `timer.reset` frees one. Starting one that's running changes nothing, unless `down_ms` gives it a new length. A countdown that has reached 0 starts again only after `timer.reset`, or with a longer `down_ms`.

Works in: live, draw

Arguments:

- `name` (string): Its name: text of 1 to 15 bytes, any characters but `\0`.
- `options` (table|nil, optional): `{ down_ms = N }` makes it count down from N ms, 1 to 2,147,483,647, keeping what it has counted: a countdown given a longer length has that much more left, and one given a length it has already counted to is done at once.

### `timer.stop(name)`

Stops a timer, keeping what it has counted. Stopping one that isn't running changes nothing.

Works in: live, draw

Arguments:

- `name` (string): Its name.

## Globals

### `print(...)`

Writes its arguments as one line, kept with the screen's other lines (see `log`).

Each is turned into text as `tostring` would, with a tab between them. A line longer than 199 bytes is cut.

Works in: load, live, draw

Arguments:

- `...` (any): What to write.

```lua
function screen.enter()
  print("opened at", time.uptime())
end

function screen.draw() end
```

### `require(name) -> any`

Runs a Lua file from the bundle, once, and returns what it returned.

A dot stands for a folder: `require("lib.maths")` runs `lib/maths.lua`. A second `require` of the same name returns the same value without running the file again. Only the bundle's own files can be required: there's nowhere else to look.

Works in: load, live, draw, preview

Arguments:

- `name` (string): The module's name, without `.lua`, up to 40 characters.

Returns any: What the file returned, or true if it returned nothing.

Note: A file that isn't there is an error, and so is one required again while it's still loading, in a circle of requires. Like `bundle.read`, it's slow on the clock: require at the top level or in `enter`.

## Callbacks

### `draw()`

Draws the screen, once a frame. Every screen needs one.

The panel is already blank when it runs. Draw the whole picture each time, from what `enter`, `update` and `settings_changed` worked out.

```lua
function screen.draw()
  gfx.rect(0, 0, 128, 33)
  gfx.text(64, 10, "HELLO", "fixed", "center")
end
```

### `enter()`

Runs as the screen opens, before anything is drawn.

Set up here what the screen keeps while it shows, and read its files here rather than in `draw`. `update(0)` runs right after it, so the first `draw` finds everything ready.

```lua
local opened_at

function screen.enter()
  opened_at = time.uptime()
end

function screen.draw()
  gfx.text(64, 8, tostring((time.uptime() - opened_at) // 1000), 20, "center")
end
```

### `exit()`

Runs each time the screen is left. Keep it short.

The screen may go on later from where it is ([resumed](https://docs.chrono944.com/callbacks/resumed)), or never run again, and `__gc` finalizers don't run then, so do here anything that has to happen. What a call asks of the clock, such as opening another screen, isn't done from `exit`: by then the screen has been left. What it changes of its timers, its counters, `saved` and its hints is kept, as in any call.

```lua
function screen.exit()
  print("left at", time.uptime())
end

function screen.draw() end
```

### `fill_choices(key)`

Runs when the owner opens one of the screen's filled choices on the phone, to fill its list.

A filled choice is a `choice` declared with `filled = true` and no options of its own. This offers them, with `screen.offer`, here or from the `screen.response` of a web request made here. A list's field may be one too: the owner then picks for one item, and the key names the list and the field, such as `"buttons.device"`. It runs in a copy of the screen of its own, beside the one showing, with the owner's settings: nothing it does reaches the panel, and `enter`, `update` and `draw` never run in it. The copy ends once it offers, or after 15 seconds, and may make 10 web requests in all.

When the options can't be had, such as a request that failed, offer nothing: the phone says it couldn't load them once the copy ends, at once if it stops with an error. An empty list says there's nothing to pick.

Arguments:

- `key` (string): The filled choice's key, or a list's and its field's joined by a dot.

```lua
settings.declare {
  { key = "zone", type = "choice", filled = true, title = "Zone" },
}

function screen.fill_choices(key)
  screen.offer(key, {
    { value = "east", title = "Eastern" },
    { value = "west", title = "Western", detail = "Pacific" },
  })
end

function screen.draw()
  gfx.text(64, 10, settings.zone == "" and "PICK A ZONE" or settings.zone, "fixed", "center")
end
```

### `long_pressed(button)`

Runs when a hold of the screen's finishes, as its bar fills, before that frame's `update`.

The button needs a hold in the screen's hints, `A_hold`, `B_hold` or `C_hold` (see Nav), which gives it the clock's own bar and timing. A press that ends in a hold is never a tap as well. Without `A_hold`, holding A goes home.

Arguments:

- `button` (string): `"A"`, `"B"` or `"C"`.

```lua
local count = 0

screen.nav = { C = "replay", C_hold = "cancel" }

function screen.pressed(button)
  if button == "C" then count = count + 1 end
end

function screen.long_pressed(button)
  if button == "C" then count = 0 end
end

function screen.draw()
  gfx.text(64, 8, tostring(count), 20, "center")
end
```

### `pressed(button)`

Runs when the screen gets a tap of A, B or C.

It runs as the button is let go, before that frame's `update`.

A press that only brings the hints back never comes here, and a press that ends in one of the clock's holds is a `long_pressed` instead. [Buttons](https://docs.chrono944.com/guide/buttons) has the rules.

Arguments:

- `button` (string): `"A"`, `"B"` or `"C"`.

```lua
local count = 0

screen.nav = { B = "ok" }

function screen.pressed(button)
  if button == "B" then count = count + 1 end
end

function screen.draw()
  gfx.text(64, 8, tostring(count), 20, "center")
end
```

### `preview.draw(t)`

Draws one moment of the screen's preview, the phone app's moving picture of it.

It must depend on `t` alone: the clock draws the frames in any order, in a fresh copy of the screen that never runs `enter`, `update` or `draw`, with every setting at its default. The loop plays round and round, so make the last frame run on into the first. [Previews](https://docs.chrono944.com/guide/previews) has what it may call, its limits, and how to check it.

Arguments:

- `t` (integer): Milliseconds from the start of the loop.

```lua
local function gauge(level)
  gfx.rect(4, 12, 120, 10)
  gfx.fill(6, 14, math.floor(116 * level), 6)
end

function screen.draw()
  gauge(0.6)
end

screen.preview.length_ms = 4000

function screen.preview.draw(t)
  gauge((1 - math.cos(t / 4000 * 2 * math.pi)) / 2)
end
```

### `response(id, r)`

Runs with the answer to one of the screen's web requests, before the next frame.

Each request made with `net.request` gets one answer, or a reason it has none, as its own call with the same time limits as `update`. A screen that's been left gets its answers once it shows again. It may make another request.

Arguments:

- `id` (integer): The ID `net.request` gave the request.
- `r` (Answer): The answer.

```lua
local status = "PRESS B"

screen.nav = { B = "replay" }

function screen.pressed(button)
  if button == "B" then
    net.request({ url = "https://api.weather.gov/alerts/active?area=CO" })
  end
end

function screen.response(id, r)
  if r.ok then
    status = "HTTP " .. r.status .. (r.cut and " CUT" or "")
  else
    status = string.upper(r.error)
  end
end

function screen.draw()
  gfx.text(64, 10, status, "fixed", "center")
end
```

### `resumed()`

Runs as the screen shows again, going on from where it was left.

A screen that's left is paused: nothing of it runs, and it keeps everything it holds. Shown again, it carries on, and `enter` doesn't run a second time. The next `update` isn't given the time it was away, so what counts with `dt` goes on from where it stood, while `time.uptime` has moved on. This is the place to bring up to date what may have changed, such as asking a site again. A setting changed meanwhile has had its `settings_changed` first.

In CYCLE, a screen that uses the web gets this up to 5 seconds before it shows, once, and its answers as they come, so its first frame has them. Nothing else of it runs until then. A press that puts its turn off can bring another. The first time, the screen is opened a turn early, with its `enter`, and then gets `resumed` like any other, unless its `enter` has only just run, so before it has ever been drawn.

An answer to a request made before the screen was left comes first, to `response`.

A screen starts from the top again, with `enter` and without this, once the clock has been turned off, the screen has stopped, its add-on or its permission to use the web has changed, or its memory was needed for another. So whatever it can't do without belongs in `enter` too. One that should always start from the top says `"resume": false` in manifest.json.

```lua
local visits = 1

function screen.resumed()
  visits = visits + 1
end

function screen.draw()
  gfx.text(64, 8, tostring(visits), 20, "center")
end
```

### `settings_changed(key)`

Runs when the owner has changed one of the screen's settings.

It runs at the start of the next frame, before `update`, once for each setting whose value changed, with every new value already in place. For a change made while the screen was left, it runs as the screen comes back, before `resumed`. A screen that reads its settings in `draw` doesn't need it: it's for one that works something out from a setting.

Arguments:

- `key` (string): The changed setting's key.

```lua
settings.declare {
  { key = "label", type = "text", title = "Label", default = "BOOST", max = 15 },
}

local x

local function place()
  x = (gfx.width - gfx.text_width(settings.label, "fixed")) // 2
end

screen.enter = place

function screen.settings_changed(key)
  if key == "label" then place() end
end

function screen.draw()
  gfx.text(x, 10, settings.label, "fixed")
end
```

### `update(dt)`

Runs once a frame, before `draw`, with the time since the frame before.

Frames come up to 60 a second, and `update` is skipped in a frame when no time has passed. Keep count of time with `dt`: the clock's time doesn't move during a call.

Arguments:

- `dt` (integer): Milliseconds that have really gone by: 0 only as the screen shows, in the call right after `enter` and in the first after it was left.

```lua
local x = 0

function screen.update(dt)
  x = (x + dt * 0.05) % 128
end

function screen.draw()
  gfx.fill(math.floor(x), 14, 4, 4)
end
```

## Types

### Answer

What `screen.response` is given: the site's answer to a request, or why there's none.

- `ok` (boolean): Whether the site answered, whatever its status: a 404 is an answer too.
- `status` (integer|nil): The HTTP status, such as 200, when `ok`.
- `body` (string|nil): The body as text when `ok`: as much of it as `max_answer` allows.
- `cut` (boolean): Whether the body was longer than that, and was cut.
- `ms` (integer): How long it took, in milliseconds.
- `error` (string|nil): Why there's no answer, when not `ok`: `"network"` (the phone couldn't reach the site), `"refused"` (the phone wouldn't make it: a secret the owner hasn't filled in, or a site the add-on doesn't list; or the owner turned the add-on's network off while it waited), `"no_phone"` (the phone left first) or `"no_answer"` (none came back in time: the request's timeout and 5000 ms more, or too little of its timeout was left by the time the phone could take it).

### Drive

One of the past drives `drives.read` gives.

- `year` (integer|nil): The local date it started, in full: 2027. These five are nil when the clock didn't know the time.
- `month` (integer|nil): 1 to 12.
- `day` (integer|nil): 1 to 31.
- `hour` (integer|nil): The local time it started, 0 to 23.
- `minute` (integer|nil): 0 to 59.
- `meters` (integer): How far it was, in meters.
- `tenths` (integer): The same in tenths of the owner's unit, cut as `distance.read` cuts them.

### Font

A font `bundle.font` loaded, for the text calls.

Give it where `gfx.text`, `gfx.text_width` and `gfx.marquee` take a size. Its fields are read, never set.

- `height` (integer): Its height in pixels: every character's cell is this tall, from the y the text is drawn at.
- `baseline` (integer): How many pixels below the top of the cell its letters stand on, with the tails of letters such as g and j below it. To line up text in two fonts by their letters, draw each at the same y minus its own baseline.

### Image

A picture `bundle.image` loaded, ready for `gfx.image`. Its fields are read, never set.

- `width` (integer): Its width in pixels.
- `height` (integer): Its height in pixels.
- `frames` (integer): How many frames it has: 1 for a still picture, more for an animation.
- `frame_ms` (table): How long each frame shows, in ms, as a list from frame 1: the times the GIF gave its frames, and `{ 0 }` for a still picture. A new list each time it's read, so read it once and keep it.

### MediaState

What `media.read` returns: what the phone is playing now.

- `status` (string): `"connect"` (no phone), `"connecting"`, `"check_app"` (the phone's app isn't sharing what it plays), `"nothing"` (nothing playing) or `"showing"`.
- `status_text` (string): Words for the status, such as `"CONNECT PHONE"`; `""` while a song shows.
- `title` (string): The song's title as the phone sent it, in UTF-8; `""` for none.
- `artist` (string): The artist as the phone sent it, in UTF-8; `""` for none.
- `title_cut` (boolean): Whether the title was cut short, by the phone or because it's longer than the clock keeps.
- `song` (integer): A number that changes with each new song, and not when the same song starts again.
- `direction` (string|nil): `"next"` or `"back"` for the last change of song, when the clock could tell; nil otherwise.
- `playing` (boolean): Whether it's playing, as the play and pause icons should show it. A press shows at once, before the phone answers, and a change the phone takes back within 500 ms never shows.
- `duration` (number|nil): The song's length in seconds, or nil when no song shows or the phone hasn't said.
- `position` (number|nil): How far into the song it is, in seconds, or nil when no song shows or the phone hasn't said.
- `bar_px` (integer|nil): How many pixels of a song bar 126 pixels long are lit, or nil for no bar.
- `wait_px` (integer|nil): The same for the bar while it's `"connecting"`: how much of the wait has passed, full when it gives up and says `"check_app"`. Nil otherwise.
- `can` (table): `{ prev =, toggle =, next = }`: whether each press would do anything now.

### Nav

The hint row's icons and holds: what `screen.nav` is set to, as the screen loads or as it runs.

Each icon is named by a string: `none`, `up_arrow`, `down_arrow`, `left_arrow`, `right_arrow`, `fast_arrow`, `cancel`, `ok`, `back_chevron`, `wait`, `play`, `pause`, `edit`, `replay`, `timer`, `clock`, `prev` and `next`. A button left out has no icon.

An icon can also be an [Image](https://docs.chrono944.com/types/Image) of your own, from `enter` on: one frame, up to 11 by 11 pixels. It's drawn as the built-in icons are, a smaller one centred on the row's height, and reading `screen.nav` back gives the same Image.

The hints hide after 5 seconds with nothing pressed, and the press that brings them back does nothing else. Holding A goes home, and its hint is drawn for you, unless the screen takes A's hold with `A_hold`.

- `A` (string|Image|nil): A's icon.
- `A_hold` (string|Image|nil): Takes A's hold for the screen: holding A is then [screen.long_pressed("A")](https://docs.chrono944.com/callbacks/long_pressed), not home, and this icon is drawn after A's. The screen must keep another way to leave, such as a press that runs `screen.switch_to` with the menu's ID. The store's review looks for one, and holds a screen it finds none in for the store's owner. A screen that stops always lets holding A go home. Like home, it runs from hidden hints, which come up as it's held.
- `B` (string|Image|nil): B's icon.
- `C` (string|Image|nil): C's icon.
- `B_hold` (string|Image|nil): The icon drawn after a slash in B's hint. It gives B the clock's own hold, with its bar and timing (see screen.long_pressed): `{ B = "ok", B_hold = "cancel" }` taps ok and holds cancel, and a hold with no tap icon shows a dash before the slash.
- `C_hold` (string|Image|nil): The same for C.
- `pinned` (boolean|nil): True keeps the hints up for as long as the screen shows, for hints that say what the screen is doing now, such as play or pause. Then every press is the screen's.
- `keep_y` (table|nil): `{ first, last }`: a range of y, from 0 to 51, of the screen's own drawing to put back over the hint row. The hint row blacks out a margin round each icon, down to the panel's bottom; this range is drawn again after it, what you lit added to what it drew, so a line along the bottom stays whole under the icons: a song bar at y = 51 is `{ 51, 51 }`. `last` can't be less than `first`.

```lua
screen.nav = { A = "up_arrow", B = "ok", C = "down_arrow" }

function screen.draw() end
```

```lua
-- B's icon is tick.png from the screen's folder, or "ok" without one.
function screen.enter()
  screen.nav = { B = bundle.image("tick.png") or "ok" }
end

function screen.draw() end
```

### Request

What `net.request` takes: where a request goes, and what it says.

- `url` (string): Required. `"https://"`, one of the sites manifest.json's `net` lists, then any path and query, such as `"https://api.weather.gov/points/39.74,-104.99"`; or `"{name}"`, an address secret the owner typed on the phone, then any path and query. A path and query are printable ASCII, with no spaces, braces or `#`: a url has no fragment.
- `method` (string): `"GET"` (if left out), `"POST"`, `"PUT"`, `"PATCH"` or `"DELETE"`.
- `headers` (table): Header names and their text, such as `{ Accept = "application/json" }`. The phone never sends Cookie, Cookie2, Host, Content-Length, Transfer-Encoding, Connection, Keep-Alive, Upgrade, TE, Trailer, Expect, or a name starting Proxy- or Sec-, however it's capitalized, so any of them is an error. `"{name}"` in a value, where name is the key of a secret the screen declares, is filled in by the phone where that secret's `to` allows. Any other braces are sent as written.
- `body` (string): What the request sends, as text. A secret's `"{name}"` in it is filled in as in headers, and any other braces are sent as written, such as GraphQL's `'{"query":"{viewer{login}}"}'`. None for a `"GET"`.
- `json` (any): A value to send as JSON instead of `body`, written as `json.encode` writes it, with a Content-Type of `application/json` unless `headers` gives one.
- `timeout` (integer): How long the phone waits for the site, in ms: 1000 to 10,000, 10,000 if left out. It counts from this call: time a request spends waiting behind others for the phone comes out of it.
- `max_answer` (integer): The most of the answer's body to read, in bytes: up to 32,768, 4096 if left out. A longer body is cut there.

### Screen

The ready-made `screen` table, which main.lua fills in and returns nothing.

main.lua sets the screen's name and hints on it, and defines the functions the clock calls, as `function screen.draw()`.

The top level that fills it in runs more than once, so it only says what the screen is: drawing and reading files belong in the functions ([How a screen runs](https://docs.chrono944.com/guide/how-a-screen-runs)). A `menu_name` or `nav` the clock can't take is an error like any other.

- `menu_name` (string|nil): The menu's name: 1 to 15 characters of plain text (letters, digits, spaces and the usual punctuation), shown in capitals. Without it, the menu shows the manifest's `title` in capitals, cut to 15 characters, or ADD-ON if that leaves nothing. Two screens may have the same name.
- `nav` (Nav|nil): The hint row's icons and holds. With none there's no hint row, and the screen gets every tap, as no press is needed to wake the hints; holding A still goes home.
- `summary` (string|nil): The line the phone app shows under the screen's name: up to 31 characters of plain text. It can depend on the settings. A summary that's wrong never stops the screen: it just means no line, and the reason goes in the screen's log.
- `preview` (table): The phone app's moving picture of the screen, there from the start. Until it has a `draw` there's no preview, and the phone app shows an empty window. A preview that's wrong never stops the screen either.
- `preview.length_ms` (integer): How long one loop is, in ms: more than 0, at most 20,000. 5000 if left out.
- `preview.fps` (integer): Frames a second, from 1 to 20. 20 if left out.
- `preview.still_ms` (integer): The moment of the loop shown while the rest loads, and with the phone set to reduce motion, in ms. Less than `length_ms`; 0 if left out.
- `preview.draw` (function): Draws one moment of the loop.
- `enter` (function|nil): Runs as the screen starts.
- `resumed` (function|nil): Runs as the screen shows again, going on from where it was left.
- `update` (function|nil): Runs once a frame, before `draw`.
- `draw` (function): Draws the screen, once a frame. Required.
- `exit` (function|nil): Runs as the screen is left.
- `pressed` (function|nil): Runs for a tap of A, B or C, given the button.
- `long_pressed` (function|nil): Runs when a hold's bar fills, given the button.
- `settings_changed` (function|nil): Runs when the owner has changed one of its settings.
- `response` (function|nil): Runs with the answer to a web request, given its ID and the Answer.
- `fill_choices` (function|nil): Runs when the phone opens a filled choice, to offer its options. A screen that declares one needs it.

### Setting

One entry of the list `settings.declare` takes: a setting, a page or a section.

Titles, help and units only ever show on the phone, so they can use any character but a zero byte; one like ° or é takes more than one byte. A text or choice setting's value is what the panel can draw: letters, digits, spaces and the usual symbols.

A distance is one of the screen's counters, named by its `key`: declaring it makes the counter, which starts at 0 and counts from then on, before the screen is ever opened. It needs `"distance"` in manifest.json's `uses`. It reads as the counter's whole meters, as `distance.read` does, so it moves as the car does. `settings_changed` runs for it only when the owner sets or resets it. The phone shows it in the owner's units, and the first one declared is the screen's line on the app's Home when it has no `summary`.

A sign-in reads as `true` once the owner has signed in on the phone, and `false` until then or once the sign-in ends. In a request's headers or body, `"{key}"` is its key, filled in by the phone as a key secret's is, such as `Authorization = "Bearer {key}"`. The phone renews the key when the site gave it the means to; the screen and the clock never see it.

- `key` (string): How the setting is read, as `settings.<key>`: a Lua name of up to 23 characters, not a keyword or `declare`. Required, and a page's too, which must differ from the keys of the pages beside it. A section has none.
- `type` (string): Required: `"bool"`, `"number"`, `"choice"`, `"text"`, `"slider"`, `"pick"`, `"screen"`, `"time"`, `"date"`, `"secret"`, `"sign_in"`, `"list"`, `"distance"`, `"page"` or `"section"`.
- `title` (string): What the phone calls it, up to 32 bytes. Required, but for a section, whose title is its heading: a section with none has no words over it.
- `default` (boolean|number|string): The value with nothing saved. Required for a setting, but for a secret, a sign-in, a list, a distance or a filled choice, which have none, and for a screen, whose value is a screen's ID ([Opening another screen](https://docs.chrono944.com/guide/how-a-screen-runs)), and whose default is the menu's, `7d858bd9-4844-4ec6-b14e-f00f52619464`. It can be worked out in code. A pick's is one of its values; a time's is `"HH:MM"` and a date's `"YYYY-MM-DD"`.
- `help` (string): A line under the title on the phone, up to 100 bytes.
- `info` (string): Any setting's or section's: the name of a Markdown file in the screen's bundle, such as `"help/units.md"`, that the phone shows when the owner taps the (i) beside it. Up to 4096 bytes of UTF-8 text: paragraphs, `**bold**`, `*italic*`, lists of lines starting `- ` and links as `[words](https://...)`, which open in the phone's browser with their site shown. Anything else shows as written. A name that doesn't end in `.md`, a file the bundle doesn't have, one that's bigger, or a link to anything but an `https://` address is an error. The Packer warns of any `.md` file that breaks these rules.
- `min` (number|string): A number's or a slider's lowest, required for both. A date's earliest, `"2000-01-01"` if left out.
- `max` (number|string): A number's or a slider's highest, required for both. A date's latest, `"2099-12-31"` if left out. Text's longest, 1 to 31 characters, 31 if left out. A list's most items, 1 to 16, 16 if left out: a screen's lists hold 16 items between them.
- `step` (number): What one press of - or + moves a number by, or one notch a slider: 1 if left out. Its decimals are the number's: a step of 0.05 keeps two. With decimals, a number has at most 7 digits.
- `units` (string): Shown after a number or a slider, up to 8 bytes, such as `"rpm"` or `"°C"`.
- `options` (table): A choice's or a pick's 2 to 16 options, but for a filled choice, which has none: the screen offers them. A choice's each have a `value`, plain text of up to 23 characters, which is what's read, and a `title`, which the phone shows. A pick's each have a number `value`, a `title`, and maybe a `summary`, what its row shows while it's picked (up to 32 bytes), and a `note`, a grey line under it (up to 100 bytes). A pick's values may have up to 7 decimals and 7 digits in all, and no two may be the same.
- `filled` (boolean): A choice's: `true` for a filled choice, whose options the screen offers when the owner opens it on the phone (`screen.fill_choices`), so they can come from a web request. It has no `options` and no `default`: it reads `""` until the owner picks one, then that option's value. A screen declares at most 4, and any field of its lists may be one too.
- `max_from` (string): A slider's: the key of a slider declared before it. This one then reads no higher than that one, and the phone stops it there, but what the owner set is kept: raise the other again and it's back.
- `shown_while` (string): Any setting's, page's or section's: the key of a `bool` declared before it. The phone shows this one only while that switch is on. It reads the same either way.
- `settings` (table): A page's or a section's, required: what's on it, a list like the one `settings.declare` takes, of one entry at least.
- `icon` (string): A page's: the name of the phone app's icon for its row, such as `"gauge"`, `"sun"` or `"moon"`: letters, digits and underscores, up to 23 characters. One the phone app doesn't have shows as a plain one, so a name an older app doesn't know is safe.
- `summary` (string): A page's: the key of a setting on it, or on a page inside it, whose value its row shows. A filled choice's row shows the title of the option picked; a list has no value to show, so naming one is an error.
- `address` (boolean): A secret's: `true` for an address the owner types, such as a server at home, which only a request's `url` may start with, as `"{key}/path"`. The clock never learns it. `"{key}"` in a request's headers or body is an error.
- `to` (table): A secret's that isn't an address: where a request may carry it, in its headers or body as `"{key}"`. Up to 8 entries, each a site in manifest.json's `net` or the key of an address secret declared before it. A request that would take it anywhere else is an error. Braces around a word that isn't a secret's key, such as GraphQL's `{viewer{login}}`, are sent as written. Either kind of secret reads as `true` once the owner has filled it in on the phone, and `false` until then: what the owner typed stays on the phone. A sign-in's `to` is required, and says the same for its key.
- `authorize_url` (string): A sign-in's, required: the site's page where the owner signs in, which the phone opens in its browser. `"https://"` and a site in manifest.json's `net`, or `"{key}"` of an address secret declared before it, then any path and query, up to 192 characters, such as `"{home}/auth/authorize"`. The phone adds OAuth 2.0's own parameters, with PKCE, and the site sends the owner back to `https://get.chrono944.com/auth/<id>`, `<id>` being the screen's own from manifest.json: give the site that as the screen's redirect address. So its query can't set `response_type`, `client_id`, `redirect_uri`, `state`, `code_challenge` or `code_challenge_method`.
- `token_url` (string): A sign-in's, required: where the phone trades what the site sent back for the key, and later renews it, written as `authorize_url` is. One that starts with an address secret starts with the same one as `authorize_url`, so what the site sends back goes only to it.
- `client_id` (string): A sign-in's, required: what the site calls the screen, up to 128 characters of printable ASCII with no spaces. A site that also wants a client secret can't be signed in to: the secret would ship with every copy of the screen.
- `scopes` (table): A sign-in's: what it asks the site to let it do, up to 16, each up to 64 characters with no spaces, such as `{ "read" }`. Left out, the site decides.
- `fields` (table): A list's, required: what each of its items has, 1 to 8 settings like the ones `settings.declare` takes, each with its own `key`, `title` and `default`. Any type but `"screen"`, `"secret"`, `"sign_in"`, `"list"` and `"distance"`, with no `shown_while` or `max_from`. Their keys are the list's own, so another setting may have the same. The owner adds, reorders and removes items on the phone, and sets each item's fields on a page of its own.
- `noun` (string): A list's: what the phone calls one item, such as `"button"`, up to 32 bytes. Its page then says "Add button" and "Remove button".
- `edit` (string): A distance's, required: what the owner may do to its counter on the phone. `"set"` lets them type a distance, `"reset"` only take it back to 0, and `"none"` only see it. The screen can set and reset the counter whichever it is.
- `ask` (boolean): A distance's with `edit = "set"`: `true` for the phone to ask where the counter starts as the add-on is added, such as what the car's odometer reads now. It asks for one with the key `odometer` as the car's mileage, and for any other by its `title`.
