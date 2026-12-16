---
"@elmeragroup/fuse-effect": minor
---

Initial release of Fuse for Effect UI, `@elmeragroup/fuse-effect`. It draws Fuse's components on the
kit of `effect/ui`, with Fuse's recipes, themes, densities and strings and no React. It peers
`effect` within one minor, `~4.2.1`, and works from Tailwind source or from its standalone
stylesheet.

**Components**

- Components ship through subpath entries, such as `@elmeragroup/fuse-effect/button`, and related components share one: `CheckboxGroup` comes from `@elmeragroup/fuse-effect/checkbox`. The root entry exports them all, except the subpath-only entries of the icons, illustrations, emoji, flags, `DataTable`, `DataTableFilter`, the charts, the color scheme and the `Temporal` installer.
- Every component entry of React Fuse except `Show` has an entry of the same name here, such as `@elmeragroup/fuse-effect/sidebar`, `@elmeragroup/fuse-effect/text-field` and `@elmeragroup/fuse-effect/file-upload`. The package adds `@elmeragroup/fuse-effect/time-field` with `TimeField`, and has no entry of plain theme values for email renderers. `LocaleProvider` and the color scheme have entries of their own.
- Where the kit has a module, the Fuse component wraps it. `Button` and `Switch` wrap kit view functions, `Collapsible`, `Sheet` and `Slider` wrap headless components, and `makeTabs` and `makeSelect` wrap Schema factories, with `Tabs` and `Select` as their string defaults.
- Where the kit has no module, as for `ConfirmButton`, `Carousel`, `Tour`, `DataTable` and the charts, Fuse builds the component in the kit's style. The consumer's model holds the value and the open state, and events arrive as messages.

**Forms**

- The root of `Form` writes `novalidate`, and the consumer validates in `update`. A required `Checkbox` or `Switch` blocks native submission of a plain form while unchecked, and a required `RadioGroup` blocks it while no option is selected.

**Dates**

- `Calendar`, `DateField`, `DatePicker` and `DateRangePicker` take the kit's `DateTime` values where React Fuse takes Temporal values, and `TimeField` enters a time of day. `@elmeragroup/fuse-effect/temporal-polyfill` installs `Temporal` only where the host lacks it.

**Overlays**

- The parts of `Dialog`, `AlertDialog`, `Sheet`, `Popover`, `Tooltip`, `DropdownMenu` and `Toast` stay current when a surrounding scope changes. `Tour` starts the eligible tour with the highest `priority`.

**Data**

- `@elmeragroup/fuse-effect/data-table` and `@elmeragroup/fuse-effect/data-table-filter` have `DataTable` and `DataTableFilter` over TanStack Table's core. The consumer's model holds the `State` of each.

**Charts**

- `@elmeragroup/fuse-effect/chart`, with `@elmeragroup/fuse-effect/chart.css`, has `Chart`, `PieChart`, `RadialChart`, `RadarChart`, `ClockChart`, `GaugeChart`, `ScatterChart`, `LiveLineChart` and `Sparkline`.
- `Chart` draws its marks and takes a tab stop once the browser has measured its plot. `xScale="linear"` is an axis for lines and areas, and charts work inside shadow roots.

**Theming**

- Themes, densities and tokens are React Fuse's. `documentAttributes` and `parseThemeSlug`, from `@elmeragroup/fuse-effect/theme`, name a document's theme and density, and `@elmeragroup/fuse-effect/themes.css` holds the tokens.
- `@elmeragroup/fuse-effect/color-scheme` follows the color scheme after first paint, with one `layer` per document. `colorSchemeScriptSource`, from `@elmeragroup/fuse-effect/theme`, returns the script that sets the scheme before first paint.

**Localization**

- `LocaleProvider` shares a locale and a `timeZone` with the components in its view, and without a provider they use `en-US`. Components read the CSS `direction` in the browser.

**Styles**

- `@elmeragroup/fuse-effect/css` is the Tailwind source and `@elmeragroup/fuse-effect/styles.css` the prebuilt sheet, which needs no preflight. The browser floor is Chrome 114, Safari 17 and Firefox 128, and components work inside shadow roots and slots.
