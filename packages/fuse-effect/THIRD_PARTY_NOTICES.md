# Third-party notices

This package's own code is MIT. The following vendored artwork keeps its source license and is
**not** relicensed as MIT with the surrounding code.

## Phosphor Icons — Copyright (c) 2020 Phosphor Icons

The curated icons in `@elmeragroup/fuse-effect/icons`, and the indicators the components draw,
such as the Accordion's `CaretDown` and the close button's `X`, draw Phosphor's path data, in the
regular, bold and fill weights, from `core/icons/phosphor/`.

Maintained source: https://github.com/phosphor-icons/core

Licensed under the MIT License. The complete license text ships at `licenses/phosphor-MIT.txt`.

### Modifications

None to the path data. The `<svg>` wrapper adds Fuse's naming attributes.

## Twemoji — Copyright 2019 Twitter, Inc and other contributors

The five faces in `@elmeragroup/fuse-effect/emoji` are Twemoji artwork for the following code
points:

- U+1F641 Slightly Frowning Face
- U+1F642 Slightly Smiling Face
- U+1F610 Neutral Face
- U+1F62D Loudly Crying Face
- U+1F973 Partying Face

Maintained source: https://github.com/jdecked/twemoji

Licensed under Creative Commons Attribution 4.0 International
(https://creativecommons.org/licenses/by/4.0/). The complete `LICENSE-GRAPHICS` text ships at
`licenses/twemoji-CC-BY-4.0.txt`.

### Modifications

The graphics are drawn from core's data in an `<svg>` with Fuse's naming attributes (`aria-hidden`
and `focusable` by default, or `role="img"` and `aria-label` with a label) and `data-slot="emoji"`.
SVG path data unchanged.

## Country flags

The flag SVGs in `core/flags/` keep the MIT license that `core/flags/LICENSE` holds, as
`core/flags/PROVENANCE.md` records.
