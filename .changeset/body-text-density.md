---
"@elmeragroup/fuse": minor
"@elmeragroup/fuse-effect": minor
---

**Breaking:** a `Text` or `Span` at `sm`, `default` or `lg` now follows document density,
in every theme. The default size is 14/20 at dense
density and 16/24 at comfortable, and `size="sm"` is 12/16 and 14/20. Dense is the `:root` default,
so a document that sets no `data-density` sees default Text shrink from 16px to 14px and `sm` from
14px to 12px. `size="lg"` is 16/24 dense and 18/28 comfortable.

A `Text` with `size="xs"` keeps its 12px font size. Its default line height changes from
19.5px to 16px at both densities. Set `leading="relaxed"` to keep the previous line height.
`xl` and `2xl` keep the relaxed line height. A `Span` takes the same font sizes and keeps its snug line height.

The `--paragraph-leading-sm`, `--paragraph-leading-base` and `--paragraph-leading-lg` theme roles
are removed, and with them the branded 16/22 paragraph style. Body type is now six density
metrics in `fuse.css`, `--body-text`, `--body-leading`, `--body-sm-text`, `--body-sm-leading`, `--body-lg-text` and `--body-lg-leading`,
which no theme sets. To keep 16px body text, name the document comfortable through `documentAttributes({ theme, density })`. A
host that set the paragraph roles should drop them; a `leading` prop or a `className` leading still
replaces the line height. The Figma sync drops the three variables from `Fuse tokens`, adds the six
metrics to `Fuse density`, and binds `Text/sm`, `Text/base` and `Text/lg` to them.
