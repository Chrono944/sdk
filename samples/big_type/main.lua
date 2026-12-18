-- The letters VT323 used to fill in from 20 px up, as an add-on draws them: M, W, m, w, # and &,
-- with the gaps between their strokes kept open (slice 3). B turns the page:
--   1. 20 px over 24 px;
--   2. 28 px.
-- Each a size where the plain scaled font filled some of them in: at 20 px M, W, m and w were blocks; from
-- 32 px most draw open on their own.
-- Its name is as long as a name may be, 15 letters, so the menu shrinks it to fit. No nav, so no
-- hints: the whole panel is the picture, and slice 3's QA clip holds the clock's to the App's pictures of
-- those glyphs (tools/font_baker/scaled_glyphs.txt).

local page = 1

screen.menu_name = "BIG TYPE SAMPLE"
screen.summary = "M, W, m, w, # and & from 20 px up"

function screen.pressed(button)
  if button == "B" then page = page % 2 + 1 end
end

function screen.draw()
  if page == 1 then
    gfx.text(2, 1, "Mm Ww #&", 20)
    gfx.text(2, 25, "MWmw#&", 24)
  else
    gfx.text(2, 11, "MWmw#&", 28)
  end
end
