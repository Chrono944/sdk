---@meta chrono944
-- Chrono944 screen API: definitions for an editor, made from the firmware. https://docs.chrono944.com

---The sums behind fades, slides and scrolling text.
---
---They work on the numbers given and read no clock: keep time with `dt` or `time.uptime()` and pass it in.
---@class chrono944.anim
anim = {}

---How far a line too wide for its box is scrolled, `ms` into its scroll.
---
---Lines beside each other scroll together, starting and finishing at once: give each line its own overflow, and all of them the longest. The scroll is still for 2000 ms, goes across at about 20 pixels a second (taking 1000 ms at least), is still for 1500 ms, and goes round again. Draw the line at its box's left minus the result, inside a `gfx.clip` of the box.
---@param overflow number How many pixels too wide this line is. 0 or less never moves.
---@param longest number How many pixels too wide the widest of the lines is.
---@param ms number How long the lines have been scrolling, in milliseconds.
---@return integer # How many pixels to move the line left, from 0 to `overflow`.
function anim.marquee(overflow, longest, ms) end

---How far `ms` is through `duration`, from 0 to 1: a fade's level.
---
---`1 - anim.ramp(ms, duration)` fades out instead.
---@param ms number The time since the fade began, in milliseconds.
---@param duration number How long the fade takes, in milliseconds. 0 or less gives 1 at once.
---@return number # 0 at the start, rising evenly to 1 at `duration` and staying there.
function anim.ramp(ms, duration) end

---Where a slide from one line of text to the next is, `ms` into it.
---
---The old text slides away and fades for 200 ms, then the new one slides in and fades up for 200 ms. From 400 ms on, it's at rest: 0, 1, true.
---@param ms number The time since the change, in milliseconds.
---@param way? string `"next"`: out to the left and in from the right. `"back"`: the other way round.
---@return integer # How far to move the text sideways, in pixels.
---@return number # How much of it shows, from 0 to 1, for `gfx.dither`.
---@return boolean # True for the new text arriving, false for the old one leaving.
function anim.swipe(ms, way) end

---Reads the screen's own files: text, pictures, fonts and data.
---
---A screen reads only the files in its own bundle, the folder the Packer packed. Every file is checked against the checksum the bundle carries for it each time it's read, so a damaged file is never used.
---
---Reading is slow on the clock ([Limits](https://docs.chrono944.com/guide/limits)), so read in `enter` and keep what you read.
---@class chrono944.bundle
bundle = {}

---Loads a font from the bundle, for the text calls.
---
---Put BDF fonts in the screen's folder: the Packer converts each to the clock's own font, stored as big.bdf.c94f for big.bdf, and `bundle.font("big.bdf")` loads it by the name you gave it. A font is up to 40 pixels tall, and draws the printable ASCII characters, from the space to `~` ([Bundles](https://docs.chrono944.com/guide/bundles)).
---
---Give the Font where `gfx.text`, `gfx.text_width` or `gfx.marquee` take a size, and it draws the text in its own letters.
---
---Reading is slow on the clock ([Limits](https://docs.chrono944.com/guide/limits)), so load a font once, in `enter` or the first time it's drawn, and keep it.
---
---Note: A file of that name the Packer didn't convert, such as a font added to the bundle some other way, is an error: pack the screen again.
---@param path string The font's path as you named it, such as `"big.bdf"` or `"fonts/big.bdf"`: the bundle holds big.bdf as big.bdf.c94f, and that name works too.
---@return Font|nil # The font, or nil if the bundle has no such file.
function bundle.font(path) end

---Loads a picture from the bundle, for `gfx.image`.
---
---Put PNG, GIF and BMP files in the screen's folder: the Packer converts each to the clock's own one-colour picture, stored as logo.png.c94i for logo.png, and `bundle.image("logo.png")` loads it by the name you gave it. A picture is up to 256 pixels a side and 16 KB once converted, and an animation up to 256 frames ([Bundles](https://docs.chrono944.com/guide/bundles)).
---
---Reading is slow on the clock ([Limits](https://docs.chrono944.com/guide/limits)), so load a picture once, in `enter` or the first time it's drawn, and keep it.
---
---Note: A file of that name the Packer didn't convert, such as a picture added to the bundle some other way, is an error: pack the screen again.
---@param path string The picture's path as you named it, such as `"logo.png"` or `"art/car.gif"`: the bundle holds logo.png as logo.png.c94i, and that name works too.
---@return Image|nil # The picture, or nil if the bundle has no such file.
function bundle.image(path) end

---Loads a data file from the bundle: the value its JSON holds, a table for an object or a list.
---
---Put `.json` files in the screen's folder, any but `manifest.json`: the Packer converts each to the Lua that makes the same table, under the same name, so `bundle.json("gears.json")` loads gears.json. In the table an object's keys are its fields and a list's items are numbered from 1. A JSON `null` is nil, so a list with one keeps its length but for a null at its end. Numbers are the clock's own ([Bundles](https://docs.chrono944.com/guide/bundles)). Lists and objects go up to 16 deep.
---
---It works at the top level too, so data can set the screen's name or settings. Each call reads the file again and makes a new table, and reading is slow on the clock ([Limits](https://docs.chrono944.com/guide/limits)): call it once, at the top level or in `enter`, and keep the table.
---
---Note: The data can't reach the screen's globals: it only gives back the file's value. A file the Packer didn't convert, or one with a mistake in it, is an error naming the file.
---@param path string The file's path in the bundle, such as `"gears.json"` or `"data/cars.json"`.
---@return any # What the file holds, or nil if the bundle has no such file.
function bundle.json(path) end

---Reads one of the bundle's files whole, as a string.
---
---Reading is slow on the clock ([Limits](https://docs.chrono944.com/guide/limits)), so read in `enter` and keep what you read.
---
---Note: A file that isn't the bytes its checksum says, damaged on its way to the clock or in its storage, is an error rather than read.
---@param name string The file's path in the bundle, such as `"notes.txt"` or `"data/table.txt"`.
---@return string|nil # The file's contents, or nil if the bundle has no such file.
function bundle.read(name) end

---The three buttons, A, B and C, read as they are now.
---
---A tap is the screen's when the button is let go, and comes as `screen.pressed`. B or C has a hold only when the screen's hints give it one, and holding A goes home unless the screen takes A's hold with `A_hold`. [Buttons](https://docs.chrono944.com/guide/buttons) has the rules.
---@class chrono944.buttons
buttons = {}

---Whether the button is down now, so a screen can time a hold of its own.
---
---Only in a press the screen gets: not one that's bringing the hints back. Taps and the clock's own holds come as [screen.pressed](https://docs.chrono944.com/callbacks/pressed) and [screen.long_pressed](https://docs.chrono944.com/callbacks/long_pressed).
---@param button string `"A"`, `"B"` or `"C"`.
---@return boolean # True while it's down.
function buttons.is_down(button) end

---The screen's own distance counters, counted by the owner's phone.
---
---Needs `"distance"` in manifest.json's `uses`. The phone works out how far the car goes from its own location, only while it's with the clock and the key is on, and tells the clock the distance alone: a screen never gets where the car is, its route or its speed. The numbers move in steps, a few times each minute. As the owner adds the screen, the phone app says it counts distance and asks for the phone's location; without it the screen isn't added. A screen that also makes web requests may wait for a person to review it before it's published.
---
---A counter is a name and a distance, such as an odometer and a trip, and every counter counts the same drives. They keep counting while other screens show, and are kept through the key being turned off, restarts and new versions of the screen. No other screen can see them, and they go when the owner removes the screen. A counter starts to count once the screen sets or resets it, or, from the moment the screen is added, when it's declared as a `"distance"` setting (see Setting), which the owner also sees in the phone app.
---
---What a screen sets is seen at once by `distance.read`. The clock writes counters to flash at most every 30 seconds while they change, and as the screen closes and the clock sleeps, so a power cut can lose that much of what the screen itself set. The phone sends its total for the drive again, so the distance driven isn't lost with it.
---
---Distance from a phone's location is close to what the car's own odometer counts, and not the same. Don't call it the car's recorded mileage.
---@class chrono944.distance
distance = {}

---Whether distance is being counted for this screen now, or why not.
---
---The first of these that's so:
---
---`"key_off"`: the key is off.
---
---`"no_phone"`: no phone is with the clock, or one has only just connected.
---
---`"update_app"`: the phone's app is too old to count distance.
---
---`"paused"`: the phone can't use its location now, or the owner hasn't let this screen count.
---
---`"counting"`: the phone is counting.
---
---It doesn't need `"distance"` in `uses`.
---
---Note: In a preview it's `"counting"`.
---@return string # `"key_off"`, `"no_phone"`, `"update_app"`, `"paused"` or `"counting"`.
function distance.counting() end

---How far this drive has come, or nil with no drive open.
---
---A drive opens when the phone starts counting. It ends once the phone has been away, or the key off, for 2 minutes: one back sooner goes on with the same drive. It's what this screen has counted, so a screen added part way through a drive has less of it than the drive is long. It's nil too while the owner hasn't let this screen count, whatever others do.
---
---Note: In a preview it reads 68,400 meters.
---@return integer|nil # Meters this drive, or nil.
---@return integer|nil # The same in tenths of the owner's unit, cut as `distance.read` cuts them, or nil.
function distance.drive() end

---How far one of the screen's counters has come.
---
---A counter that has never been set, reset or declared as a setting reads `0, 0`, and reading one doesn't make it. A change made earlier in the same call is seen at once. `settings.<key>` gives the same meters for a counter that's a `"distance"` setting.
---
---Note: In a preview a counter reads 68,400 meters, or 198,684,300 if it's a setting the owner may set, always in miles.
---@param name string Its name: a letter or `_`, then letters, digits and `_`, up to 23 characters, and not a word Lua keeps for itself.
---@return integer # Meters, at most 2,147,483,647, where it stops.
---@return integer # The same in tenths of the owner's unit, a mile or a kilometer as `system.units` says. Cut, never rounded, so `tenths // 10` never shows a mile that hasn't been driven yet.
function distance.read(name) end

---Takes one of the screen's counters back to 0, which counts on from there.
---
---It's `distance.set(name, 0)`: a reset trip goes on counting. A name that isn't a counter yet becomes one.
---
---Note: Not in `draw`: change a counter in `update` or where a button is handled.
---@param name string Its name, as `distance.read` takes it.
function distance.reset(name) end

---Sets one of the screen's counters, which counts on from there.
---
---A new name makes a new counter. A screen has up to 8, its `"distance"` settings among them, and keeps each for good: a counter is only given back when the owner removes the screen. So keep a counter's name from one version of the screen to the next.
---
---Note: Not in `draw`: change a counter in `update` or where a button is handled.
---@param name string Its name, as `distance.read` takes it.
---@param meters integer Where to count on from: 0 to 2,147,483,647 meters.
function distance.set(name, meters) end

---The screen's own list of past drives: when each started, and how far it was.
---
---Needs `"drives"` in manifest.json's `uses`, with or without `"distance"`. Drives are counted by the owner's phone as `distance` says, and the owner is asked for the phone's location the same way. The list starts with the first drive after the screen is added, and keeps the last 1000: a new one then replaces the oldest. It's kept through restarts and new versions of the screen, and goes when the owner removes the screen.
---
---The phone keeps the route of each drive and shows it to the owner on a map. A route never leaves the phone, and a screen can't ask for one. The owner can delete a drive in the phone app, which takes it off this list and leaves the counters as they are.
---@class chrono944.drives
drives = {}

---How many past drives are kept.
---
---Note: In a preview it's 5.
---@return integer # 0 to 1000. The drive open now isn't one until it ends.
function drives.count() end

---Some of the past drives, newest first.
---
---The drives move up a place when one ends, and when the owner deletes one in the phone app.
---
---Note: In a preview they're 5 made-up drives.
---@param first integer Where to start: 1 is the newest.
---@param count? integer|nil How many, 1 to 16: 16 if left out.
---@return Drive[] # A new list each time: fewer than asked past the oldest, and an empty one after it.
function drives.read(first, count) end

---Live readings from the car's engine computer.
---
---Needs `"ecu"` in manifest.json's `uses`, which also keeps the engine computer connected while the screen shows. Each reading is a field: the latest value, or nil when there's no reading or the latest is more than 3 seconds old. Show nil as something other than zero: it means no reading, not a reading of 0.
---
---Reading is all a screen can do: nothing here sends anything to the engine computer.
---@class chrono944.ecu
ecu = {}

---Ignition advance, in degrees before top dead centre.
---@type integer|nil
ecu.advance_deg = 0

---Air-fuel ratio, to a tenth, such as 14.7.
---@type number|nil
ecu.afr = 0

---Whether the engine computer is adding extra fuel just after a start.
---@type boolean|nil
ecu.after_start = false

---Barometric pressure, in kPa.
---@type integer|nil
ecu.baro_kpa = 0

---Battery voltage, to a tenth of a volt.
---@type number|nil
ecu.battery_v = 0

---Boost control valve duty, in percent.
---@type integer|nil
ecu.boost_duty_pct = 0

---The manifold pressure boost control aims for, in kPa.
---@type integer|nil
ecu.boost_target_kpa = 0

---Whether an engine computer is connected and has sent a reading.
---
---While it's connected its readings can still be nil, when the latest is more than 3 seconds old: show those as out of date.
---@type boolean
ecu.connected = false

---Coolant temperature, in °C.
---@type integer|nil
ecu.coolant_c = 0

---Whether the engine is cranking on the starter.
---@type boolean|nil
ecu.cranking = false

---Fuel pressure, in psi.
---@type integer|nil
ecu.fuel_psi = 0

---The gear, as the engine computer reports it.
---@type integer|nil
ecu.gear = 0

---Intake air temperature, in °C.
---@type integer|nil
ecu.iat_c = 0

---Ignition timing taken out for knock, in degrees.
---@type integer|nil
ecu.knock_deg = 0

---Manifold pressure, in kPa absolute (not boost).
---@type integer|nil
ecu.map_kpa = 0

---Oil pressure, in psi.
---@type integer|nil
ecu.oil_psi = 0

---Injector pulse width, in microseconds.
---@type integer|nil
ecu.pulse_width_us = 0

---Engine speed, in revolutions a minute.
---@type integer|nil
ecu.rpm = 0

---Whether the engine is running.
---@type boolean|nil
ecu.running = false

---Road speed, in km/h.
---@type integer|nil
ecu.speed_kph = 0

---How many times the engine computer has lost crank sync, 0 to 255.
---@type integer|nil
ecu.sync_loss = 0

---Throttle position, in percent: 0 closed, 100 wide open.
---@type integer|nil
ecu.tps = 0

---Volumetric efficiency from the fuel table, in percent.
---@type integer|nil
ecu.ve_pct = 0

---Whether the engine computer is adding extra fuel while the engine warms up.
---@type boolean|nil
ecu.warmup = false

---Draws on the clock's panel: shapes, text, images and effects.
---
---The panel is 128 by 52 pixels, one bit each, with (0, 0) at the top left; `gfx.width` and `gfx.height` hold those two numbers. It starts each frame blank. Anything drawn off it is cut off, and a coordinate with a fraction is rounded down.
---
---What has to be read belongs in y = 0 to 32: the hints cover y = 37 to 51 while they show ([Buttons](https://docs.chrono944.com/guide/buttons)).
---
---A text size is a height in pixels from 7 to 40, 12 if left out, or a face of letters all one width: `"fixed"` (Terminus Bold 16), `"fixed14"` or `"fixed20"`. `gfx.text` and `gfx.text_width` also take the clock face's own seven-segment digits, `"seg32"` and `"seg48"`, for numbers that look like the clock's: their digits are 25 and 37 pixels high, starting 4 and 6 pixels below the y given. [Designing a screen](https://docs.chrono944.com/guide/designing) says which to use. Check where text lands in the [Playground](https://docs.chrono944.com/playground): it draws every size as the clock does.
---
---Or give a Font where a size goes: `bundle.font` loads one of the screen's own, and every text call draws in its letters ([Bundles](https://docs.chrono944.com/guide/bundles)).
---
---Text is UTF-8, drawn in the clock's ASCII letters: accents are dropped ("Björk" shows Bjork), decorated letters show plain, and anything else shows as "?". With the owner's language pack on (in the phone app), accented letters, Greek, Cyrillic, everyday Chinese, Japanese and Korean, and a few symbols draw as themselves; Chinese, Japanese and Korean characters, and ★ ☆ ♡, take two letters' width. From size 20 up, and in a Font, accents are always dropped. A Font draws a character it hasn't as its own "?".
---
---So measure text with `gfx.text_width`, and lay out text that follows other text from the x `gfx.text` returns: one character can be several bytes, and some draw as more than one letter ("Ⅷ" draws VIII) or as one letter twice as wide.
---
---What `gfx.dither`, `gfx.clip` and `gfx.mark` set lasts until the call ends and is undone then, so each `draw` starts solid, with no clip and nothing marked.
---@class chrono944.gfx
gfx = {}

---Unlights the whole panel, or one rectangle of it.
---
---The panel starts each frame blank, so this is for cutting a hole in what's already drawn, or for starting again after `gfx.mark`. Inside a `gfx.clip`, only what's inside the clip is cleared.
---@param x? number The x of its left edge. Leave out all four to clear the whole panel.
---@param y? number The y of its top edge.
---@param w? number The width in pixels.
---@param h? number The height in pixels.
function gfx.clear(x, y, w, h) end

---Keeps everything drawn after it inside one rectangle.
---
---It lasts until `gfx.clip()` with no arguments, or the end of the call. A new clip replaces the one before.
---@param x? number The x of its left edge. Leave out all four to stop clipping.
---@param y? number The y of its top edge.
---@param w? number The width in pixels.
---@param h? number The height in pixels.
function gfx.clip(x, y, w, h) end

---Fades from what `gfx.mark` kept to what's drawn now, `level` of the way.
---
---This fades one whole picture into another, such as one word into the next, which `gfx.dither` can't: a dither only adds or takes away what's drawn after it. Draw the old picture, mark it, clear and draw the new one, then dissolve. Outside the rectangle, if one is given, the panel stays as it's drawn now.
---
---Note: Needs a `gfx.mark()` earlier in the same call: without one it's an error.
---@param level number How far from the marked picture to the new one, from 0 to 1.
---@param x? number The x of the part to blend's left edge. Leave out all four for the whole panel.
---@param y? number The y of its top edge.
---@param w? number The width in pixels.
---@param h? number The height in pixels.
function gfx.dissolve(level, x, y, w, h) end

---Shows whatever's drawn after it only part of the way, for fading it in or out.
---
---It uses the dither the clock's own screen changes use, and works on shapes, text, images and clears alike. It lasts until another `gfx.dither` or the end of the call. A dither only adds or takes away what's drawn after it; to fade one picture into another, use `gfx.mark` and `gfx.dissolve`.
---@param level? number How much shows, from 0 (nothing) to 1 (all of it: solid again).
function gfx.dither(level) end

---Lights a whole rectangle.
---@param x number The x of its left edge.
---@param y number The y of its top edge.
---@param w number The width in pixels.
---@param h number The height in pixels.
function gfx.fill(x, y, w, h) end

---The panel's height in pixels: 52.
---@type integer
gfx.height = 0

---Draws a picture from the bundle with its top left corner at x, y.
---
---Its light pixels are lit; its dark ones leave what's already drawn under them. A `gfx.clip` holds it and a `gfx.dither` fades it, as they do everything drawn.
---
---An animation draws the frame asked for: to play one, choose the frame by the time, from its `frame_ms`. To draw one part of a picture, such as one sprite of a sheet, give that part's rectangle in the picture: the part is drawn with its own top left corner at x, y, and anything of it past the picture's edges draws nothing.
---@param image Image The picture `bundle.image` returned.
---@param x number The x of its left edge.
---@param y number The y of its top edge.
---@param frame? integer Which frame to draw, from 1 to `image.frames`. Any other is an error.
---@param sx? number The x of the part's left edge in the picture, from 0 at the picture's left. Give all four of sx, sy, sw and sh to draw a part, or none of them to draw all of it.
---@param sy? number The y of the part's top edge in the picture, from 0 at its top.
---@param sw? number The part's width in pixels.
---@param sh? number The part's height in pixels.
function gfx.image(image, x, y, frame, sx, sy, sw, sh) end

---Draws a 1-pixel line from one point to another, both ends included.
---@param x0 number The first point's x.
---@param y0 number The first point's y.
---@param x1 number The second point's x.
---@param y1 number The second point's y.
function gfx.line(x0, y0, x1, y1) end

---Draws many lines in one call, much faster than `gfx.line` in a loop.
---
---For drawings made of hundreds of lines, such as a wireframe or a dial's ticks.
---
---Note: Up to 1024 lines a call. More, or a list whose length isn't a multiple of 4, is an error.
---@param points table A flat list of numbers, four for each line: `{ x0, y0, x1, y1, x0, y0, x1, y1, ... }`.
function gfx.lines(points) end

---Keeps the panel as it is now, for `gfx.dissolve` to fade from.
---
---What it keeps lasts until the next `gfx.mark` or the end of the call.
function gfx.mark() end

---Draws text in a box, scrolling it when it's too wide to fit.
---
---Text that fits stands still, at the box's left or in its middle. Text that doesn't is cut off at the box's sides and scrolls: still for 2000 ms, across at about 20 pixels a second, still for 1500 ms, and round again.
---
---Note: To scroll two lines together, use `anim.marquee` with `gfx.clip` instead.
---@param x number The x of the box's left edge.
---@param y number The y of the text's top.
---@param w number The box's width in pixels.
---@param text string UTF-8 text.
---@param size? integer|string|Font As for `gfx.text`, a Font included, but not `"seg32"` or `"seg48"`.
---@param ms? number How long the text has been showing, in milliseconds: where it is in its scroll.
---@param align? string `"center"` to centre text that fits. Anything else is an error.
---@return boolean # Whether the text is too wide for the box, and so scrolls.
function gfx.marquee(x, y, w, text, size, ms, align) end

---Lights one pixel.
---@param x number x, from 0 at the left.
---@param y number y, from 0 at the top.
function gfx.pixel(x, y) end

---Draws a rectangle's 1-pixel outline.
---@param x number The x of its left edge.
---@param y number The y of its top edge.
---@param w number The width in pixels.
---@param h number The height in pixels.
function gfx.rect(x, y, w, h) end

---Draws the clock's own spinner, the turning ring of dots its update notice shows.
---
---The ring is 11 pixels across, its head going round once every 720 ms. It keeps its own time from the clock's uptime, so call it every frame you want it shown and it turns, with nothing to keep track of.
---
---Note: In a preview it turns with the preview's moment, so each frame draws the same every time.
---@param x number The x of its centre.
---@param y number The y of its centre.
function gfx.spinner(x, y) end

---Draws text with its top edge at y, and its left edge, middle or right edge at x.
---
---Warning: From size 20 up, accented letters lose their accents, even with the language pack on. If you can't know the text in advance, like a name the owner typed, use a size under 20 or a `"fixed"` face: every letter keeps its accents.
---@param x number Where the text starts, or its middle, or where it ends, as `align` says.
---@param y number The y of its top edge.
---@param text string UTF-8 text. A number is drawn as its digits.
---@param size? integer|string|Font A height from 7 to 40 pixels, a face: `"fixed"`, `"fixed14"` or `"fixed20"` (see gfx), the clock face's digits, `"seg32"` or `"seg48"`, which draw digits, `:`, `-` and spaces, or a Font of the screen's own from `bundle.font`.
---@param align? string `"left"`, `"center"` or `"right"`. Centred, its middle is at x: `gfx.text(64, y, text, size, "center")` centres it on the panel. Right-aligned, its last character's cell ends just before x, gap after the letter included: at `gfx.width` the text sits against the panel's right edge, a pixel or so in. In a Font, its last character's advance ends at x.
---@return integer # The x just past the text, where text drawn next can start.
function gfx.text(x, y, text, size, align) end

---Measures how wide text would draw, without drawing it.
---
---Use it to centre text, right-align it or check that it fits, never `#text` times a letter's width: one character can be several bytes, and some draw as more than one letter. The x `gfx.text` returns can be more: a pixel, for the gap after the last letter, and for the `seg32`/`seg48` faces, the rest of the last character's cell. In a Font it's how far its characters move the pen on, each by its advance, the same as `gfx.text` returns.
---@param text string UTF-8 text. A number is measured as its digits.
---@param size? integer|string|Font As for `gfx.text`.
---@return integer # The width in pixels.
function gfx.text_width(text, size) end

---The panel's width in pixels: 128.
---@type integer
gfx.width = 0

---JSON text to Lua values and back.
---
---For reading what a web request answers, and for writing what it sends. Strict JSON both ways: text that isn't JSON doesn't decode, and a value JSON can't spell doesn't encode. Works anywhere, in a preview too.
---@class chrono944.json
json = {}

---The value JSON text spells, as Lua: for reading a web answer's `body`.
---
---Objects become tables keyed by their names, lists become tables numbered from 1, `null` becomes nil and `true` and `false` booleans. A number is an integer when it's whole and fits one, and a float otherwise. Lists and objects go 16 deep at most.
---
---Text that isn't JSON gives nil and the reason, such as `"unexpected character at byte 12"`.
---
---Note: A `null` in a list leaves its place empty, so `#` may not count past it.
---@param text string The JSON, such as a web answer's `body`.
---@return any|nil # The value, or nil when the text isn't JSON (or is `null`).
---@return string|nil # Why it isn't JSON, or nil when it is.
function json.decode(text) end

---The JSON text for a Lua value: for a request's body, or to keep a table as text.
---
---A table numbered 1 to n with nothing else in it is written as a list; any other table, an empty one included, as an object, whose keys must all be text. nil is `null`. Lists and objects go 16 deep at most.
---
---A function, a table inside itself, a number that isn't finite or text that isn't UTF-8 is an error.
---@param value any The value: nil, a boolean, a number, text or a table of these.
---@return string # Its JSON, with no spaces.
function json.encode(value) end

---Lines for finding out what a screen is doing.
---
---`log.warn` and `print` both write them. The [Playground](https://docs.chrono944.com/playground) shows them as they come. On the clock, the phone app's Developer mode shows the newest 4000 bytes of them on the screen's log, under why it last stopped, with a button to copy them, the screen showing or not. A line the same as the one just before it, while the screen shows, counts up rather than taking another. They're saved as the screen closes or stops, so everything printed since it opened is lost if the clock restarts while it shows: the log says why it stopped. Lua's own `warn` isn't there: use `log.warn`.
---@class chrono944.log
log = {}

---Writes a line marked as a warning, kept with the screen's other lines.
---@param text string The line. A number is written as its digits. Longer than 199 bytes, it's cut.
function log.warn(text) end

---What the driver's phone is playing, and the presses that control it.
---
---Needs `"media"` in manifest.json's `uses`. While the screen shows, the clock follows what the phone plays; leaving stops it.
---
---In a preview, `media.read` and `media.text` give a made-up song: playing, 81 seconds into 214.
---@class chrono944.media
media = {}

---Skips to the next song once this call is over.
---
---A press the phone's player can't take does nothing (see `can` in MediaState). If a call asks for more than one press, the last one counts.
function media.next() end

---Goes back a song once this call is over.
---
---A press the phone's player can't take does nothing (see `can` in MediaState). If a call asks for more than one press, the last one counts.
function media.prev() end

---What the phone is playing now: the status, the song, how far in, and what each press would do.
---
---It's a new table each time, so keep what you want to compare later, such as `song`.
---
---Note: In a preview it's a made-up song: playing, 81 seconds into 214.
---@return MediaState # What shows now.
function media.read() end

---The title and artist laid out for the panel, and how they're moving.
---
---The title has `...` after it when it was cut short. Spaces round both lines are gone, and tabs and other control characters are spaces. During a change of song the lines are the song leaving, then the one arriving, and `offset` and `level` say where they are in the slide.
---
---Note: In a preview it's the made-up song `media.read` gives, with the scroll time the preview's moment.
---@return string|nil # The first line: the title, or the artist when there's no title. Nil with neither.
---@return string|nil # The second line: the artist under a title, or nil.
---@return integer # How long the lines have been scrolling, in milliseconds, for `anim.marquee`.
---@return integer # How far to move them sideways during a change of song, in pixels; 0 at rest.
---@return number # How much of them shows, from 0 to 1, for `gfx.dither` or `gfx.dissolve`; 1 at rest.
function media.text() end

---Plays or pauses once this call is over.
---
---A press the phone's player can't take does nothing (see `can` in MediaState). If a call asks for more than one press, the last one counts.
function media.toggle() end

---Web requests, made for the screen by the owner's phone.
---
---The clock has no network of its own. A request goes to the phone app, which makes it and sends the answer back to `screen.response`. A screen can only reach the sites manifest.json's `net` lists, by https, and addresses the owner typed into its secret settings: https, or http to one on the owner's home network. When the owner adds the screen, the phone app shows those sites and asks whether it may use the network; the owner can change that at any time, and the phone app keeps a list of every request each screen made.
---
---Passwords, keys and addresses are secret settings (see Setting): the owner types them on the phone, which fills them into a request where it says `"{name}"`, and only where that secret's `to` allows. The clock and the screen never see them.
---
---A sign-in setting (see Setting) is for a site that has the owner sign in with OAuth 2.0 instead: the phone opens the site's own page in its browser, keeps the key the site gives it, renews it, and fills it in where the request says `"{name}"`, only where the sign-in's `to` allows, as it does a key secret.
---@class chrono944.net
net = {}

---Whether the phone can make requests now.
---
---`"ready"`, `"no_phone"` (no phone is with the clock) or `"update_app"` (the phone's app is too old to make them).
---
---It doesn't need `"net"` in `uses`, so a screen can say what's missing before anything is asked.
---@return string # `"ready"`, `"no_phone"` or `"update_app"`.
function net.phone() end

---Asks the phone to make a web request, and returns at once.
---
---The answer comes later, to `screen.response`.
---
---Needs `"net"` in manifest.json's `uses`, and the site in its `net`. A screen has up to 4 requests waiting at a time, so it makes at most 4 at once. After a quiet spell it may make 5 in all, the rest as answers come back, then one more every 1000 ms.
---
---A request that can't be made now gives nil and why: `"no_phone"` (no phone is with the clock), `"update_app"` (the phone's app is too old to make requests), `"not_allowed"` (the owner hasn't let this screen use the network), `"busy"` (too many at once, or the clock is installing an update: try again later) or `"too_big"` (its url, method, headers and body, as the phone gets them, come to more than 1024 bytes). A mistake in it, such as a site that isn't listed, is an error.
---
---In a header's value or the body, `{name}` is a secret only where name is the key of a secret the screen declares: a key secret's `to` must allow where the request goes, and an address secret there is an error. Braces around anything else, such as `{viewer}` in a GraphQL query, are sent as written.
---
---Note: Not in `exit`, where a request is an error: the screen may never run again to have its answer. Ask in `resumed` instead.
---@param t Request The request.
---@return integer|nil # The request's ID, which its answer comes with, or nil.
---@return string|nil # Why it wasn't made, or nil.
function net.request(t) end

---What a screen keeps for itself, from one time it opens to the next: a best lap, a count, a list.
---
---Set a field of `saved` as you would a table's, and it's still there the next time the screen opens, after the key has been off and the clock has restarted. Each screen has its own. Removing the screen from the clock removes them; an update of it keeps them.
---@class chrono944.saved
---@field [string] boolean|number|string|table|nil A value the screen keeps for itself, there again the next time it opens.
saved = {}

---The screen itself, and a way to open another.
---
---It's the ready-made table main.lua fills in ([Screen](https://docs.chrono944.com/types/Screen)).
---
---What a call asks happens once the call that asked is over, never inside it, and only on the screen that's showing.
---@class chrono944.screen : Screen
screen = {}

---Whether the hint row is up now.
---
---False once the hints have hidden, or on a screen with none; always true while they're pinned.
---@type boolean
screen.nav_showing = false

---Offers the options of the filled choice `key`, which the owner then picks from on the phone.
---
---It works only in `screen.fill_choices` and the `screen.response` calls after it, for the key it was given. The phone lists the options in the order given, under their groups, and can search them. The one picked is what `settings.<key>` reads from then on - for a list's field, that item's - and the phone shows its title. An empty list says there's nothing to pick. Offering ends the copy of the screen it runs in.
---
---At most 500 options, in 64 KB as the phone receives them. A title, detail or group that's too long is cut, and a line break in one is a space.
---
---Note: It works in no other call, `exit` among them: the phone asks for options apart from the screen showing.
---@param key string The filled choice's key, as `screen.fill_choices` was given it.
---@param options table A list of tables, each with a `value`: plain text of 1 to 127 characters, no two the same, which is what's read. And maybe a `title`, what the phone shows (the value if left out), up to 48 bytes; a `detail`, a grey line beside it, up to 48 bytes; and a `group`, the heading it's listed under, up to 32 bytes.
function screen.offer(key, options) end

---Switches to another screen once this call is over, with the fade the menu uses.
---
---An ID no screen on the clock has, or a switch the clock can't make then (a notice is showing, or a switch is already on its way), does nothing, and the screen carries on. If a call asks more than once, the last one counts.
---@param id string The screen's ID: an add-on's, or a built-in screen's ([How a screen runs](https://docs.chrono944.com/guide/how-a-screen-runs) lists them). Anything else opens nothing.
---@param page? string Only `"time"`, with Settings' ID: opens Settings at its time editor, which comes back to this screen when it's left. Any other page is an error.
function screen.switch_to(id, page) end

---What the owner can change about a screen, on its page in the phone app.
---
---Declare them once at the top of main.lua with `settings.declare`, then read each as `settings.<key>`. A screen can't change its settings: only the owner can, from the phone app.
---
---A setting the owner changes reads its new value from the next frame. A screen that works something out from one redoes it in `settings_changed`.
---@class chrono944.settings
---@field [string] boolean|number|string|table A declared setting's value, as the owner set it on the phone.
settings = {}

---Declares the screen's settings: what the owner can change on its page in the phone app.
---
---Call it once, at the top of main.lua, before reading any setting. Each entry is a table (see Setting): its `key`, which is how it's read, its `type`, its `title` on the phone, its `default`, and what else its type needs. [Settings](https://docs.chrono944.com/guide/settings) has every type, how each reads, and pages and sections.
---
---A declaration has at most 16 settings, and 16 pages and sections besides, in 4088 bytes as the clock keeps it. A mistake in it is an error that names the setting.
---@param list table The settings, pages and sections, in the order the phone shows them.
function settings.declare(list) end

---The clock itself: its firmware, its owner's units, the car's supply and its night dimming.
---@class chrono944.system
system = {}

---A number that goes up each time this API gains something.
---
---The Packer packs a screen for the newest, and a clock won't add a screen newer than its firmware, so a screen never needs to check it.
---@return integer # The number.
function system.api() end

---Whether the clock is dimmed for night now.
---
---With DIMMER on and the car's lights on, Chrono944 fades its panel to NIGHT from about an hour before sunset until about an hour after sunrise, and dims it at any hour with no location or time set. With NIGHT as bright as LEVEL, it's never dimmed.
---@type boolean
system.dimmed = false

---The clock's firmware version, as text.
---@return string # The version, such as `"1.0.14-beta"`.
function system.firmware() end

---The owner's temperatures, as Chrono944's settings say: `"fahrenheit"` or `"celsius"`.
---@type string
system.temperature = ""

---The owner's units, as Chrono944's settings say: `"imperial"` or `"metric"`.
---@type string
system.units = ""

---The car's voltage on the clock's ignition line, in volts to a tenth, such as `13.8`.
---
---It's a guide, good to a few tenths, not a meter. It's nil with the key off, which the clock can stay awake after.
---@type number|nil
system.voltage = 0

---The time since the clock started, and the time of day.
---
---Both are the time the current call began, and don't move during it. So a script can't wait for time to pass inside a call: the wait would never end, and the call would be stopped after 500 ms. Keep count with `dt` in `update` instead.
---@class chrono944.time
time = {}

---The date, or nil if the clock has never been told it.
---
---Note: In a preview it always says 2026-01-01, so a screen can draw its preview the same every time.
---@return integer|nil # The year, or nil (and nothing else) if the clock has never been told the date.
---@return integer # The month, 1 to 12.
---@return integer # The day of the month, 1 to 31.
---@return integer # The day of the week, 1 for Monday to 7 for Sunday.
function time.date() end

---The time of day, or nil if the clock has never been told the time.
---
---Show the hour as the owner chose: 3:41 on a 12-hour clock, with no AM or PM, and 15:41 on a 24-hour one.
---
---Note: In a preview it always says 9:44 on a 12-hour clock, with the seconds of the preview's moment (`t // 1000 % 60`), so a clock face can draw its preview the same every time.
---@return integer|nil # The hour, 0 to 23, or nil (and nothing else) if the clock has never been told the time.
---@return integer # The minute, 0 to 59.
---@return integer # The second, 0 to 59.
---@return boolean # Whether the owner chose a 12-hour clock in Settings (12/24 HOUR).
function time.localtime() end

---Milliseconds since the clock started.
---
---It counts from 0 again after about 24 days without a restart.
---@return integer # Milliseconds, as the call began.
function time.uptime() end

---The screen's own named timers, counting up or down.
---
---They keep counting while other screens show, through the key being turned off, and through restarts: the time the clock was off is counted from its clock, so one that has never been told the time carries on from where it was. Each screen has its own, by name, and no other screen can see them. A new version of an add-on starts with none. A change is seen at once by `timer.read`. The clock writes them to flash at most every 10 seconds while they change, and at once as the screen closes, the clock sleeps or its time is changed, so a power cut, a crash or a restart the phone asks for can lose up to the last 10 seconds' changes. A power cut that also loses the clock's time can set a running timer back further: to when it was last written, which is soon after it last changed, or as the clock last slept.
---@class chrono944.timer
timer = {}

---Whether a timer is running, its time, and whether a countdown has reached 0.
---
---One never started reads `false, 0, false`. A countdown reads the time left, and once that's 0 it's done and no longer running.
---@param name string Its name.
---@return boolean # Whether it's running.
---@return integer # Its time in ms: counted, or for a countdown, left. At most 2,147,483,647, about 24.8 days, where it stops counting (still reading as running until it's stopped).
---@return boolean # Whether a countdown has reached 0.
function timer.read(name) end

---Takes a timer back to never started.
---
---It's stopped, at 0, and no longer one of the screen's 8.
---@param name string Its name.
function timer.reset(name) end

---Starts a timer, or carries a stopped one on.
---
---A new name makes a new timer, at 0. A screen has up to 8: `timer.reset` frees one. Starting one that's running changes nothing, unless `down_ms` gives it a new length. A countdown that has reached 0 starts again only after `timer.reset`, or with a longer `down_ms`.
---@param name string Its name: text of 1 to 15 bytes, any characters but `\0`.
---@param options? table|nil `{ down_ms = N }` makes it count down from N ms, 1 to 2,147,483,647, keeping what it has counted: a countdown given a longer length has that much more left, and one given a length it has already counted to is done at once.
function timer.start(name, options) end

---Stops a timer, keeping what it has counted. Stopping one that isn't running changes nothing.
---@param name string Its name.
function timer.stop(name) end

---Writes its arguments as one line, kept with the screen's other lines (see `log`).
---
---Each is turned into text as `tostring` would, with a tab between them. A line longer than 199 bytes is cut.
---@param ... any What to write.
function print(...) end

---Runs a Lua file from the bundle, once, and returns what it returned.
---
---A dot stands for a folder: `require("lib.maths")` runs `lib/maths.lua`. A second `require` of the same name returns the same value without running the file again. Only the bundle's own files can be required: there's nowhere else to look.
---
---Note: A file that isn't there is an error, and so is one required again while it's still loading, in a circle of requires. Like `bundle.read`, it's slow on the clock: require at the top level or in `enter`.
---@param name string The module's name, without `.lua`, up to 40 characters.
---@return any # What the file returned, or true if it returned nothing.
function require(name) end

---What `screen.response` is given: the site's answer to a request, or why there's none.
---@class Answer
---@field ok boolean Whether the site answered, whatever its status: a 404 is an answer too.
---@field status integer|nil The HTTP status, such as 200, when `ok`.
---@field body string|nil The body as text when `ok`: as much of it as `max_answer` allows.
---@field cut boolean Whether the body was longer than that, and was cut.
---@field ms integer How long it took, in milliseconds.
---@field error string|nil Why there's no answer, when not `ok`: `"network"` (the phone couldn't reach the site), `"refused"` (the phone wouldn't make it: a secret the owner hasn't filled in, or a site the add-on doesn't list; or the owner turned the add-on's network off while it waited), `"no_phone"` (the phone left first) or `"no_answer"` (none came back in time: the request's timeout and 5000 ms more, or too little of its timeout was left by the time the phone could take it).

---One of the past drives `drives.read` gives.
---@class Drive
---@field year integer|nil The local date it started, in full: 2027. These five are nil when the clock didn't know the time.
---@field month integer|nil 1 to 12.
---@field day integer|nil 1 to 31.
---@field hour integer|nil The local time it started, 0 to 23.
---@field minute integer|nil 0 to 59.
---@field meters integer How far it was, in meters.
---@field tenths integer The same in tenths of the owner's unit, cut as `distance.read` cuts them.

---A font `bundle.font` loaded, for the text calls.
---
---Give it where `gfx.text`, `gfx.text_width` and `gfx.marquee` take a size. Its fields are read, never set.
---@class Font
---@field height integer Its height in pixels: every character's cell is this tall, from the y the text is drawn at.
---@field baseline integer How many pixels below the top of the cell its letters stand on, with the tails of letters such as g and j below it. To line up text in two fonts by their letters, draw each at the same y minus its own baseline.

---A picture `bundle.image` loaded, ready for `gfx.image`. Its fields are read, never set.
---@class Image
---@field width integer Its width in pixels.
---@field height integer Its height in pixels.
---@field frames integer How many frames it has: 1 for a still picture, more for an animation.
---@field frame_ms table How long each frame shows, in ms, as a list from frame 1: the times the GIF gave its frames, and `{ 0 }` for a still picture. A new list each time it's read, so read it once and keep it.

---What `media.read` returns: what the phone is playing now.
---@class MediaState
---@field status string `"connect"` (no phone), `"connecting"`, `"check_app"` (the phone's app isn't sharing what it plays), `"nothing"` (nothing playing) or `"showing"`.
---@field status_text string Words for the status, such as `"CONNECT PHONE"`; `""` while a song shows.
---@field title string The song's title as the phone sent it, in UTF-8; `""` for none.
---@field artist string The artist as the phone sent it, in UTF-8; `""` for none.
---@field title_cut boolean Whether the title was cut short, by the phone or because it's longer than the clock keeps.
---@field song integer A number that changes with each new song, and not when the same song starts again.
---@field direction string|nil `"next"` or `"back"` for the last change of song, when the clock could tell; nil otherwise.
---@field playing boolean Whether it's playing, as the play and pause icons should show it. A press shows at once, before the phone answers, and a change the phone takes back within 500 ms never shows.
---@field duration number|nil The song's length in seconds, or nil when no song shows or the phone hasn't said.
---@field position number|nil How far into the song it is, in seconds, or nil when no song shows or the phone hasn't said.
---@field bar_px integer|nil How many pixels of a song bar 126 pixels long are lit, or nil for no bar.
---@field wait_px integer|nil The same for the bar while it's `"connecting"`: how much of the wait has passed, full when it gives up and says `"check_app"`. Nil otherwise.
---@field can table `{ prev =, toggle =, next = }`: whether each press would do anything now.

---The hint row's icons and holds: what `screen.nav` is set to, as the screen loads or as it runs.
---
---Each icon is named by a string: `none`, `up_arrow`, `down_arrow`, `left_arrow`, `right_arrow`, `fast_arrow`, `cancel`, `ok`, `back_chevron`, `wait`, `play`, `pause`, `edit`, `replay`, `timer`, `clock`, `prev` and `next`. A button left out has no icon.
---
---An icon can also be an [Image](https://docs.chrono944.com/types/Image) of your own, from `enter` on: one frame, up to 11 by 11 pixels. It's drawn as the built-in icons are, a smaller one centred on the row's height, and reading `screen.nav` back gives the same Image.
---
---The hints hide after 5 seconds with nothing pressed, and the press that brings them back does nothing else. Holding A goes home, and its hint is drawn for you, unless the screen takes A's hold with `A_hold`.
---@class Nav
---@field A string|Image|nil A's icon.
---@field A_hold string|Image|nil Takes A's hold for the screen: holding A is then [screen.long_pressed("A")](https://docs.chrono944.com/callbacks/long_pressed), not home, and this icon is drawn after A's. The screen must keep another way to leave, such as a press that runs `screen.switch_to` with the menu's ID. The store's review looks for one, and holds a screen it finds none in for the store's owner. A screen that stops always lets holding A go home. Like home, it runs from hidden hints, which come up as it's held.
---@field B string|Image|nil B's icon.
---@field C string|Image|nil C's icon.
---@field B_hold string|Image|nil The icon drawn after a slash in B's hint. It gives B the clock's own hold, with its bar and timing (see screen.long_pressed): `{ B = "ok", B_hold = "cancel" }` taps ok and holds cancel, and a hold with no tap icon shows a dash before the slash.
---@field C_hold string|Image|nil The same for C.
---@field pinned boolean|nil True keeps the hints up for as long as the screen shows, for hints that say what the screen is doing now, such as play or pause. Then every press is the screen's.
---@field keep_y table|nil `{ first, last }`: a range of y, from 0 to 51, of the screen's own drawing to put back over the hint row. The hint row blacks out a margin round each icon, down to the panel's bottom; this range is drawn again after it, what you lit added to what it drew, so a line along the bottom stays whole under the icons: a song bar at y = 51 is `{ 51, 51 }`. `last` can't be less than `first`.

---What `net.request` takes: where a request goes, and what it says.
---@class Request
---@field url string Required. `"https://"`, one of the sites manifest.json's `net` lists, then any path and query, such as `"https://api.weather.gov/points/39.74,-104.99"`; or `"{name}"`, an address secret the owner typed on the phone, then any path and query. A path and query are printable ASCII, with no spaces, braces or `#`: a url has no fragment.
---@field method string `"GET"` (if left out), `"POST"`, `"PUT"`, `"PATCH"` or `"DELETE"`.
---@field headers table Header names and their text, such as `{ Accept = "application/json" }`. The phone never sends Cookie, Cookie2, Host, Content-Length, Transfer-Encoding, Connection, Keep-Alive, Upgrade, TE, Trailer, Expect, or a name starting Proxy- or Sec-, however it's capitalized, so any of them is an error. `"{name}"` in a value, where name is the key of a secret the screen declares, is filled in by the phone where that secret's `to` allows. Any other braces are sent as written.
---@field body string What the request sends, as text. A secret's `"{name}"` in it is filled in as in headers, and any other braces are sent as written, such as GraphQL's `'{"query":"{viewer{login}}"}'`. None for a `"GET"`.
---@field json any A value to send as JSON instead of `body`, written as `json.encode` writes it, with a Content-Type of `application/json` unless `headers` gives one.
---@field timeout integer How long the phone waits for the site, in ms: 1000 to 10,000, 10,000 if left out. It counts from this call: time a request spends waiting behind others for the phone comes out of it.
---@field max_answer integer The most of the answer's body to read, in bytes: up to 32,768, 4096 if left out. A longer body is cut there.

---The ready-made `screen` table, which main.lua fills in and returns nothing.
---
---main.lua sets the screen's name and hints on it, and defines the functions the clock calls, as `function screen.draw()`.
---
---The top level that fills it in runs more than once, so it only says what the screen is: drawing and reading files belong in the functions ([How a screen runs](https://docs.chrono944.com/guide/how-a-screen-runs)). A `menu_name` or `nav` the clock can't take is an error like any other.
---@class Screen
---@field menu_name string|nil The menu's name: 1 to 15 characters of plain text (letters, digits, spaces and the usual punctuation), shown in capitals. Without it, the menu shows the manifest's `title` in capitals, cut to 15 characters, or ADD-ON if that leaves nothing. Two screens may have the same name.
---@field nav Nav|nil The hint row's icons and holds. With none there's no hint row, and the screen gets every tap, as no press is needed to wake the hints; holding A still goes home.
---@field summary string|nil The line the phone app shows under the screen's name: up to 31 characters of plain text. It can depend on the settings. A summary that's wrong never stops the screen: it just means no line, and the reason goes in the screen's log.
---@field preview Screen.preview The phone app's moving picture of the screen, there from the start. Until it has a `draw` there's no preview, and the phone app shows an empty window. A preview that's wrong never stops the screen either.
---@field enter fun()|nil Runs as the screen starts.
---@field resumed fun()|nil Runs as the screen shows again, going on from where it was left.
---@field update fun(dt: integer)|nil Runs once a frame, before `draw`.
---@field draw fun() Draws the screen, once a frame. Required.
---@field exit fun()|nil Runs as the screen is left.
---@field pressed fun(button: string)|nil Runs for a tap of A, B or C, given the button.
---@field long_pressed fun(button: string)|nil Runs when a hold's bar fills, given the button.
---@field settings_changed fun(key: string)|nil Runs when the owner has changed one of its settings.
---@field response fun(id: integer, r: Answer)|nil Runs with the answer to a web request, given its ID and the Answer.
---@field fill_choices fun(key: string)|nil Runs when the phone opens a filled choice, to offer its options. A screen that declares one needs it.

---@class Screen.preview
---@field length_ms integer How long one loop is, in ms: more than 0, at most 20,000. 5000 if left out.
---@field fps integer Frames a second, from 1 to 20. 20 if left out.
---@field still_ms integer The moment of the loop shown while the rest loads, and with the phone set to reduce motion, in ms. Less than `length_ms`; 0 if left out.
---@field draw fun(t: integer) Draws one moment of the loop.

---One entry of the list `settings.declare` takes: a setting, a page or a section.
---
---Titles, help and units only ever show on the phone, so they can use any character but a zero byte; one like ° or é takes more than one byte. A text or choice setting's value is what the panel can draw: letters, digits, spaces and the usual symbols.
---
---A distance is one of the screen's counters, named by its `key`: declaring it makes the counter, which starts at 0 and counts from then on, before the screen is ever opened. It needs `"distance"` in manifest.json's `uses`. It reads as the counter's whole meters, as `distance.read` does, so it moves as the car does. `settings_changed` runs for it only when the owner sets or resets it. The phone shows it in the owner's units, and the first one declared is the screen's line on the app's Home when it has no `summary`.
---
---A sign-in reads as `true` once the owner has signed in on the phone, and `false` until then or once the sign-in ends. In a request's headers or body, `"{key}"` is its key, filled in by the phone as a key secret's is, such as `Authorization = "Bearer {key}"`. The phone renews the key when the site gave it the means to; the screen and the clock never see it.
---@class Setting
---@field key string How the setting is read, as `settings.<key>`: a Lua name of up to 23 characters, not a keyword or `declare`. Required, and a page's too, which must differ from the keys of the pages beside it. A section has none.
---@field type string Required: `"bool"`, `"number"`, `"choice"`, `"text"`, `"slider"`, `"pick"`, `"screen"`, `"time"`, `"date"`, `"secret"`, `"sign_in"`, `"list"`, `"distance"`, `"page"` or `"section"`.
---@field title string What the phone calls it, up to 32 bytes. Required, but for a section, whose title is its heading: a section with none has no words over it.
---@field default boolean|number|string The value with nothing saved. Required for a setting, but for a secret, a sign-in, a list, a distance or a filled choice, which have none, and for a screen, whose value is a screen's ID ([Opening another screen](https://docs.chrono944.com/guide/how-a-screen-runs)), and whose default is the menu's, `7d858bd9-4844-4ec6-b14e-f00f52619464`. It can be worked out in code. A pick's is one of its values; a time's is `"HH:MM"` and a date's `"YYYY-MM-DD"`.
---@field help string A line under the title on the phone, up to 100 bytes.
---@field info string Any setting's or section's: the name of a Markdown file in the screen's bundle, such as `"help/units.md"`, that the phone shows when the owner taps the (i) beside it. Up to 4096 bytes of UTF-8 text: paragraphs, `**bold**`, `*italic*`, lists of lines starting `- ` and links as `[words](https://...)`, which open in the phone's browser with their site shown. Anything else shows as written. A name that doesn't end in `.md`, a file the bundle doesn't have, one that's bigger, or a link to anything but an `https://` address is an error. The Packer warns of any `.md` file that breaks these rules.
---@field min number|string A number's or a slider's lowest, required for both. A date's earliest, `"2000-01-01"` if left out.
---@field max number|string A number's or a slider's highest, required for both. A date's latest, `"2099-12-31"` if left out. Text's longest, 1 to 31 characters, 31 if left out. A list's most items, 1 to 16, 16 if left out: a screen's lists hold 16 items between them.
---@field step number What one press of - or + moves a number by, or one notch a slider: 1 if left out. Its decimals are the number's: a step of 0.05 keeps two. With decimals, a number has at most 7 digits.
---@field units string Shown after a number or a slider, up to 8 bytes, such as `"rpm"` or `"°C"`.
---@field options table A choice's or a pick's 2 to 16 options, but for a filled choice, which has none: the screen offers them. A choice's each have a `value`, plain text of up to 23 characters, which is what's read, and a `title`, which the phone shows. A pick's each have a number `value`, a `title`, and maybe a `summary`, what its row shows while it's picked (up to 32 bytes), and a `note`, a grey line under it (up to 100 bytes). A pick's values may have up to 7 decimals and 7 digits in all, and no two may be the same.
---@field filled boolean A choice's: `true` for a filled choice, whose options the screen offers when the owner opens it on the phone (`screen.fill_choices`), so they can come from a web request. It has no `options` and no `default`: it reads `""` until the owner picks one, then that option's value. A screen declares at most 4, and any field of its lists may be one too.
---@field max_from string A slider's: the key of a slider declared before it. This one then reads no higher than that one, and the phone stops it there, but what the owner set is kept: raise the other again and it's back.
---@field shown_while string Any setting's, page's or section's: the key of a `bool` declared before it. The phone shows this one only while that switch is on. It reads the same either way.
---@field settings table A page's or a section's, required: what's on it, a list like the one `settings.declare` takes, of one entry at least.
---@field icon string A page's: the name of the phone app's icon for its row, such as `"gauge"`, `"sun"` or `"moon"`: letters, digits and underscores, up to 23 characters. One the phone app doesn't have shows as a plain one, so a name an older app doesn't know is safe.
---@field summary string A page's: the key of a setting on it, or on a page inside it, whose value its row shows. A filled choice's row shows the title of the option picked; a list has no value to show, so naming one is an error.
---@field address boolean A secret's: `true` for an address the owner types, such as a server at home, which only a request's `url` may start with, as `"{key}/path"`. The clock never learns it. `"{key}"` in a request's headers or body is an error.
---@field to table A secret's that isn't an address: where a request may carry it, in its headers or body as `"{key}"`. Up to 8 entries, each a site in manifest.json's `net` or the key of an address secret declared before it. A request that would take it anywhere else is an error. Braces around a word that isn't a secret's key, such as GraphQL's `{viewer{login}}`, are sent as written. Either kind of secret reads as `true` once the owner has filled it in on the phone, and `false` until then: what the owner typed stays on the phone. A sign-in's `to` is required, and says the same for its key.
---@field authorize_url string A sign-in's, required: the site's page where the owner signs in, which the phone opens in its browser. `"https://"` and a site in manifest.json's `net`, or `"{key}"` of an address secret declared before it, then any path and query, up to 192 characters, such as `"{home}/auth/authorize"`. The phone adds OAuth 2.0's own parameters, with PKCE, and the site sends the owner back to `https://get.chrono944.com/auth/<id>`, `<id>` being the screen's own from manifest.json: give the site that as the screen's redirect address. So its query can't set `response_type`, `client_id`, `redirect_uri`, `state`, `code_challenge` or `code_challenge_method`.
---@field token_url string A sign-in's, required: where the phone trades what the site sent back for the key, and later renews it, written as `authorize_url` is. One that starts with an address secret starts with the same one as `authorize_url`, so what the site sends back goes only to it.
---@field client_id string A sign-in's, required: what the site calls the screen, up to 128 characters of printable ASCII with no spaces. A site that also wants a client secret can't be signed in to: the secret would ship with every copy of the screen.
---@field scopes table A sign-in's: what it asks the site to let it do, up to 16, each up to 64 characters with no spaces, such as `{ "read" }`. Left out, the site decides.
---@field fields table A list's, required: what each of its items has, 1 to 8 settings like the ones `settings.declare` takes, each with its own `key`, `title` and `default`. Any type but `"screen"`, `"secret"`, `"sign_in"`, `"list"` and `"distance"`, with no `shown_while` or `max_from`. Their keys are the list's own, so another setting may have the same. The owner adds, reorders and removes items on the phone, and sets each item's fields on a page of its own.
---@field noun string A list's: what the phone calls one item, such as `"button"`, up to 32 bytes. Its page then says "Add button" and "Remove button".
---@field edit string A distance's, required: what the owner may do to its counter on the phone. `"set"` lets them type a distance, `"reset"` only take it back to 0, and `"none"` only see it. The screen can set and reset the counter whichever it is.
---@field ask boolean A distance's with `edit = "set"`: `true` for the phone to ask where the counter starts as the add-on is added, such as what the car's odometer reads now. It asks for one with the key `odometer` as the car's mileage, and for any other by its `title`.
