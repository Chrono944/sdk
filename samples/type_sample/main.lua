-- The approved design's type pictures, as an add-on draws them: from 12 to 19 px the clock draws
-- Terminus Bold at its own size, with lowercase and a clear M and W. B turns the page:
--   1. the design's type specimen, 18 px over two lines in 12 px (both lines run off the right
--      edge, as the design's do);
--   2. two lines at 16 px, the size the hold sample says what it heard in.
-- No nav, so no hints: the whole panel is the picture, and slice 2's QA clip holds the clock's to
-- the design's own (tools/app_screen_golden/app_font_frames.txt, specimen and sweep_16).

local page = 1

screen.menu_name = "TYPE SAMPLE"
screen.summary = "Terminus Bold from 12 to 19 px"

function screen.pressed(button)
  if button == "B" then page = page % 2 + 1 end
end

function screen.draw()
  if page == 1 then
    gfx.text(3, 0, "Aa Gg Mm Ww", 18)
    gfx.text(3, 22, "Engine connected", 12)
    gfx.text(3, 36, "Shift at 6200 rpm", 12)
  else
    gfx.text(2, 1, "Aa Gg Mm Ww", 16)
    gfx.text(2, 26, "0O 1lI 9:44%", 16)
  end
end
