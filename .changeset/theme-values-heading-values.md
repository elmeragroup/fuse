---
"@elmeragroup/fuse": minor
---

Add `headingValues({ theme, density })` to `@elmeragroup/fuse/theme-values`. It returns the font
size, line height and font weight of the default `Heading` at levels 1 to 6, keyed by level, as
`styles.css` and `themes.css` draw it in the light scheme at the 16px root. A dense document takes
the dense heading type in every theme, and a comfortable document takes the theme's heading roles,
so an email renderer can follow the type scale at either density. It checks its input as
`documentAttributes` does.
