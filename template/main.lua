-- A screen to start from: a number that counts up, and a button to reset it.
-- The docs at docs.chrono944.com have everything else a screen can do.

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
  gfx.text(64, 4, "SECONDS", 10, "center")
  gfx.text(64, 16, tostring(count), 24, "center")
end
