# @elmeragroup/fuse-effect

## 0.1.0

### Minor Changes

- 2e8d7cf: `@elmeragroup/fuse-effect/color-scheme` follows the color scheme after first paint. `layer(options)`
  keeps the root's `data-theme` in step with system changes, other tabs' changes and the app's own
  choice for as long as the mount it is provided around. It takes the first-paint script's options
  plus `disableTransitionOnChange`, `nonce` and the window to follow, and runs the state machine React
  Fuse's `ThemeProvider` runs. `onChange(handler)` sends a component the current preference and
  resolved scheme, then every later change in the order the runtime published them. `set(value)` is a
  command that stores a new preference.
- 2e660a6: `@elmeragroup/fuse-effect/data-table-filter` exports core's filter model under React Fuse's names:
  the types `FilterValue`, `IsoDate`, `FilterKind`, `FilterOperator`, `OperatorTarget` and
  `DatePresetKey`, and `OPERATORS`. `DataTableFilter.FilterEntry` is also a type, one item of
  `State["filters"]`, so a host can name the values its state, intents and slots carry.
  `parseColumnFilters` parses applied filters from untrusted input, such as a URL, against the map
  `fields` returns.
- af6cd60: Initial release of Fuse for Effect UI, `@elmeragroup/fuse-effect`. It draws Fuse's components on the
  kit of `effect/ui`, with Fuse's recipes, themes, densities and strings and no React. It peers
  `effect` within one minor, `~4.2.0`, and works from Tailwind source or from its standalone
  stylesheet.

### Patch Changes

- f97bdd4: Keep chart tooltips anchored, pointer picks responsive and focused options in place inside shadow roots.
- fb678a0: Holding Enter in a form input now arms the form's default `ConfirmButton` only once. Release
  Enter and press it again to confirm and submit.
- 07f6ff5: A `DataTableFilter` chip's Operator now stays open when applying a draft shortens the chip
  on a scrolled strip. Removing a filter also works when an earlier empty chip disappears
  during the press. The draft still applies on blur.
- 5d6ab53: A bar series added to a running chart now draws its bars on the first paint. Previously, the
  series could appear empty for one frame.
- fa3491d: Chart plots wait for browser measurement before they take pointer focus or offer keyboard
  instructions. The chart's name and summary remain available while the plot loads.
- 82d44d5: A chart's current option enters the tab order once the browser measures and draws the plot, as in
  React Fuse. Before, the server HTML wrote it with `tabindex="0"`, so Tab could land on a plot whose
  keys did nothing until the client adopted the page and measured it. This covers the cartesian, pie,
  radial, radar, clock, scatter and live line charts.
- 5028e31: A mouse click on a field in the `DataTableFilter` menu opens its value submenu even when the
  pointer already rests on the field. Previously the submenu could stay closed until the pointer
  left the row and came back.
- 5067260: Keep overlay parts current when a surrounding scope changes whether overlays can open or a toast's locale changes.
- 5e1248d: Start the highest-priority eligible tour when multiple auto-start delays have elapsed, even when the browser delivers a timer late.
- d079134: In Chromium, before the client runs, Tab no longer stops on the scroll container of a chart's
  collapsed data table. The server's HTML now writes `tabindex="-1"` on that container, as React
  Fuse does. Showing the table still moves focus to it and keeps it in the Tab order.
- c214d81: Slide anchored popups in from their trigger in nested left-to-right and right-to-left content.
- 30cffee: Order carousel slides, field descriptions and date picker inputs by their positions across shadow roots and slots.
- efac314: A top or bottom `Sheet` now fits its content to the visible part of the panel at a partial snap
  point. Tab keeps the focused action in view as the body scrolls between the header and footer.
- 63f3bd6: A scrolling `Tabs.List` now reveals the active tab relative to the list on mount and during
  keyboard navigation. The list supplies its own positioning, so it no longer needs `relative`.
