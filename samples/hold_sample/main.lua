-- Taps and holds on B and C, each counted, and the last one said. A button with a hold in nav
-- taps when it's let go before its bar shows; held, the bar fills over its hint, and when it's
-- full that's screen.long_pressed. Letting go while the bar shows does nothing.
-- Holding A goes home: this screen leaves A's hold to the clock.
--
-- Each one is printed too, which the clock's log shows: bb1's QA clip reads it there.

local last = "TAP OR HOLD"
local counts = { tap_b = 0, hold_b = 0, tap_c = 0, hold_c = 0 }

local function heard(what, count)
  counts[count] = counts[count] + 1
  last = what
  print(what)
end

screen.menu_name = "HOLD SAMPLE"
screen.nav = { B = "ok", B_hold = "cancel", C = "down_arrow", C_hold = "fast_arrow" }
screen.summary = "Tap or hold B and C"

function screen.pressed(button)
  if button == "B" then heard("TAPPED B", "tap_b") end
  if button == "C" then heard("TAPPED C", "tap_c") end
end

function screen.long_pressed(button)
  if button == "B" then heard("HELD B", "hold_b") end
  if button == "C" then heard("HELD C", "hold_c") end
end

-- In the top 33 rows: the hint row and its hold bar are below them.

function screen.draw()
  gfx.text(64, 2, last, 16, "center")
  gfx.text(64, 22, string.format("B %d/%d   C %d/%d", counts.tap_b, counts.hold_b, counts.tap_c, counts.hold_c), 10, "center")
end

function screen.exit() print("LEFT") end
