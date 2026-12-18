-- Text is UTF-8, drawn in the clock's ASCII letters (the docs, "gfx"): decorated letters show as the
-- plain ones they decorate, accents are dropped, and anything else is one "?" per character. Each
-- line here is centred by gfx.text's "center", which counts the characters drawn, never the bytes:
--   full-width letters, as a song title can arrive - "chimerical";
--   bubble letters and full-width ones - "bubble gum";
--   script letters, then Cyrillic, which the clock can't draw - "Marina ????".
-- No nav, so no hints: the whole panel is the picture, and the international text QA clip holds the
-- clock's to the same lines drawn plain.

screen.menu_name = "FANCY TEXT"
screen.summary = "Decorated letters drawn plain"

function screen.draw()
  gfx.text(64, 0, "ｃｈｉｍｅｒｉｃａｌ", 18, "center")
  gfx.text(64, 22, "ⓑⓤⓑⓑⓛⓔ ｇｕｍ", 12, "center")
  gfx.text(64, 38, "𝓜𝓪𝓻𝓲𝓷𝓪 Кино", 10, "center")
end
