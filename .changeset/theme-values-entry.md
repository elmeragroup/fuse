---
"@elmeragroup/fuse": minor
---

Add the `@elmeragroup/fuse/theme-values` entry for renderers that cannot read CSS custom
properties, such as email and PDF services. `themeValues(theme)` returns every role token of a
theme in the light scheme, `densityValues(density)` returns every density metric, and
`buttonValues({ theme, density })` returns the default Button at its default size: height, inline
padding with the label floor applied, border width, corner radius, type and colors. A color is
`{ hex: "#RRGGBB", alpha }`, and a length is px at the 16px root. The entry imports no React and no
other package, so it runs in plain Node. Each function checks its input as `documentAttributes`
does. The root barrel does not export it.
