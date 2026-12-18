-- DEMO: a wireframe cube turning over a warp-speed starfield, and the frame rate.
-- It's here to show how smoothly the panel can move, not any real data. Once the
-- firmware's own DEMO screen, it's an example add-on now: pack it and put it on a clock
-- like any other. Its preview, the phone's moving picture of it, is the same cube and
-- stars drawn from the moment alone (the docs, "Previews").

local CORNERS = {
  { -1, -1, -1 }, { 1, -1, -1 }, { -1, 1, -1 }, { 1, 1, -1 },
  { -1, -1, 1 },  { 1, -1, 1 },  { -1, 1, 1 },  { 1, 1, 1 },
}
local EDGES = {
  { 1, 2 }, { 1, 3 }, { 1, 5 }, { 2, 4 }, { 2, 6 }, { 3, 4 },
  { 3, 7 }, { 4, 8 }, { 5, 6 }, { 5, 7 }, { 6, 8 }, { 7, 8 },
}

local CUBE_SCALE, CUBE_DIST, CUBE_FOCAL = 15.0, 70.0, 110.0
local DEG_PER_S_X, DEG_PER_S_Y = 52.0, 34.0
local CENTER_X, CENTER_Y = 64, 22
local Z_NEAR, Z_FAR, STAR_FOCAL = 8.0, 110.0, 130.0
local WORLD_X, WORLD_Y = 6.0, 3.5
local SPEED_MIN, SPEED_MAX = 45.0, 85.0
local STAR_COUNT = 26

local sin, cos, floor, random, pi = math.sin, math.cos, math.floor, math.random, math.pi
local fmt = string.format

local angle_x, angle_y
local stars = {}
local corner_x, corner_y = {}, {}

-- gfx.lines takes them all in one go, which is much cheaper than a call per line. The
-- table is kept between frames, so drawing makes no garbage.
local segments = {}

local fps_text, frames, window_ms = "0.0", 0, 0

local function range(lo, hi)
  return lo + (hi - lo) * random()
end

local function clamp(v)
  if v < -200 then return -200 end
  if v > 328 then return 328 end
  return v
end

local function respawn(star, spread)
  local a, r = range(0.0, 2.0 * pi), range(0.55, 1.0)
  star.wx = WORLD_X * r * cos(a)
  star.wy = WORLD_Y * r * sin(a)
  star.wz = spread and range(Z_NEAR + 4.0, Z_FAR) or Z_FAR
  star.speed = range(SPEED_MIN, SPEED_MAX)
  star.valid = false
end

-- The cube's corners on the panel, turned ax degrees about x and then ay about y.
local function place_cube(ax_deg, ay_deg)
  local ax, ay = ax_deg * pi / 180.0, ay_deg * pi / 180.0
  local cx, sx, cy, sy = cos(ax), sin(ax), cos(ay), sin(ay)
  for i = 1, 8 do
    local c = CORNERS[i]
    local x, y, z = c[1] * CUBE_SCALE, c[2] * CUBE_SCALE, c[3] * CUBE_SCALE
    local y1 = y * cx - z * sx
    local z1 = y * sx + z * cx
    local x2 = x * cy + z1 * sy
    local z2 = -x * sy + z1 * cy
    local f = CUBE_FOCAL / (z2 + CUBE_DIST)
    corner_x[i] = clamp(CENTER_X + floor(x2 * f))
    corner_y[i] = clamp(CENTER_Y + floor(y1 * f))
  end
end

local function turn_cube(dt)
  angle_x = (angle_x + DEG_PER_S_X * dt / 1000.0) % 360.0
  angle_y = (angle_y + DEG_PER_S_Y * dt / 1000.0) % 360.0
  place_cube(angle_x, angle_y)
end

-- A star's place on the panel at depth wz.
local function project(wx, wy, wz)
  local f = STAR_FOCAL / wz
  return clamp(CENTER_X + floor(wx * f)), clamp(CENTER_Y + floor(wy * f))
end

-- The cube's edges after `n` numbers already in segments, and the list cut to them.
local function add_edges(n)
  for i = 1, 12 do
    local a, b = EDGES[i][1], EDGES[i][2]
    segments[n + 1], segments[n + 2], segments[n + 3], segments[n + 4] = corner_x[a], corner_y[a], corner_x[b], corner_y[b]
    n = n + 4
  end
  -- A star that has just respawned leaves fewer lines than last frame.
  for i = #segments, n + 1, -1 do
    segments[i] = nil
  end
end

-- The preview: a 5 s loop that runs on into itself. In that time the cube turns whole
-- quarter turns, 270 degrees about x and 180 about y (near the screen's own 52 and 34 a
-- second), and a cube turned a whole quarter looks just as it started. Each star flies in
-- 2 to 4 times, from a place a fixed formula gives it, so no frame needs another.
local LOOP_MS = 5000
local FRAME_MS = 50 -- at the preview's 20 frames a second: a streak is one frame's travel
local TURN_X, TURN_Y = 270.0, 180.0
local GOLDEN_ANGLE = 2.399963

local function draw_preview(t)
  local phase = (t % LOOP_MS) / LOOP_MS
  place_cube(TURN_X * phase, TURN_Y * phase)

  local n = 0
  for i = 1, STAR_COUNT do
    local a = i * GOLDEN_ANGLE
    local r = 0.55 + 0.45 * ((i * 0.618034) % 1.0)
    local wx, wy = WORLD_X * r * cos(a), WORLD_Y * r * sin(a)
    local flights = 2 + i % 3
    local start = i / STAR_COUNT
    -- How far along its flight it is now, and a frame ago: 0 far away, 1 at the near end.
    local now = (flights * phase + start) % 1.0
    local before = (flights * (phase - FRAME_MS / LOOP_MS) + start) % 1.0
    -- One that has just come round again starts far away, with no streak yet.
    if before <= now then
      local x0, y0 = project(wx, wy, Z_FAR - (Z_FAR - Z_NEAR) * before)
      local x1, y1 = project(wx, wy, Z_FAR - (Z_FAR - Z_NEAR) * now)
      segments[n + 1], segments[n + 2], segments[n + 3], segments[n + 4] = x0, y0, x1, y1
      n = n + 4
    end
  end
  add_edges(n)
  gfx.lines(segments)
end

local function fly_stars(dt)
  for i = 1, STAR_COUNT do
    local s = stars[i]
    s.wz = s.wz - s.speed * dt / 1000.0
    if s.wz <= Z_NEAR then
      respawn(s, false)
    else
      local f = STAR_FOCAL / s.wz
      local px = clamp(CENTER_X + floor(s.wx * f))
      local py = clamp(CENTER_Y + floor(s.wy * f))
      if s.valid then
        s.x0, s.y0 = s.x1, s.y1
      else
        s.x0, s.y0, s.valid = px, py, true
      end
      s.x1, s.y1 = px, py
    end
  end
end

screen.menu_name = "DEMO"
screen.nav = {}

function screen.enter()
  angle_x, angle_y = 0.0, 0.0
  fps_text, frames, window_ms = "0.0", 0, 0
  for i = 1, STAR_COUNT do
    stars[i] = stars[i] or {}
    respawn(stars[i], true)
  end
end

function screen.update(dt)
  turn_cube(dt)
  fly_stars(dt)
  window_ms = window_ms + dt
  if window_ms >= 1000 then
    fps_text = fmt("%.1f", frames * 1000.0 / window_ms)
    frames, window_ms = 0, 0
  end
end

function screen.draw()
  frames = frames + 1
  gfx.text(2, 2, "FPS:", 12)
  gfx.text(28, 2, fps_text, 12)

  local n = 0
  for i = 1, STAR_COUNT do
    local s = stars[i]
    if s.valid then
      segments[n + 1], segments[n + 2], segments[n + 3], segments[n + 4] = s.x0, s.y0, s.x1, s.y1
      n = n + 4
    end
  end
  add_edges(n)
  gfx.lines(segments)
end

screen.preview.length_ms = 5000
screen.preview.draw = draw_preview
