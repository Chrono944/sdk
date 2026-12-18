-- One setting of each kind a screen can declare, each value drawn as the screen reads
-- it, and a count of the changes it has heard while showing, with the last one's key.
-- The phone's page for this screen is drawn from the declaration alone.

settings.declare {
  { key = "label", type = "text", title = "Label", default = "BOOST", max = 10,
    help = "Shown across the top." },
  { key = "warn_at", type = "number", title = "Warn at", default = 1.2,
    min = 0.5, max = 2.5, step = 0.05, units = "bar",
    help = "The reading flashes above this." },
  { key = "flash", type = "bool", title = "Flash the panel", default = true },
  { key = "pressure", type = "choice", title = "Pressure in", default = "psi",
    options = {
      { value = "psi", title = "psi" },
      { value = "bar", title = "bar" },
      { value = "kpa", title = "kPa" },
    } },
}

local heard = 0
local last = "-"

screen.menu_name = "SETTINGS SAMPLE"

function screen.settings_changed(key)
  heard = heard + 1
  last = key
end

function screen.draw()
  gfx.text(0, 0, settings.label, "fixed")
  gfx.text(0, 17, string.format("WARN %.2f BAR", settings.warn_at), 9)
  gfx.text(0, 27, "FLASH " .. (settings.flash and "ON" or "OFF") .. "  " .. string.upper(settings.pressure), 9)
  gfx.text(0, 37, "HEARD " .. heard .. " " .. string.upper(last), 9)
end
