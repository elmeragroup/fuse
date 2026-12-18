# @elmeragroup/fuse

## 1.0.0

### Major Changes

- dc400ed: Initial release of Fuse, the Elmera Group React component library.

  **Layout and content**

  - `Heading`, `Text`, `Span`, `Link` and `Code` set type, and `Code` highlights JavaScript and JSX.
  - `Card`, `Frame`, `Item`, `DescriptionList`, `Separator`, `AspectRatio`, `ScrollArea`, `Empty` and `Show` lay out content. A card splits into `Card.Section` parts, and a `Frame` has panels that collapse.
  - `Accordion` and `Collapsible` animate the height of their panels, `Carousel` scrolls its slides with native scroll snapping, `Timeline` draws a sequence of events, and `Attachment` shows a file or an image with its upload state.
  - `Alert`, `Badge`, `Loader`, `Meter`, `Skeleton` and `SkeletonReveal` report status, and `Avatar` shows a person as an image or initials. `Alert` and `Badge` have a variant for each status, and `SkeletonReveal` draws a loading skeleton from the real content.

  **Actions**

  - `Button` has label sizes and icon sizes, an `isPending` state that keeps focus, and an `onIntent` callback for prefetching. `ConfirmButton` arms on the first press and confirms on the second.
  - `ButtonGroup`, `ToggleGroup`, `Toolbar` and `ActionBar` group actions, and `Toggle` is one button that stays pressed until it is pressed again. `Toolbar` is one Tab stop with arrow-key movement, and `ActionBar` floats over a selection with a live count.

  **Navigation**

  - `Tabs`, `Breadcrumb`, `Pagination` and `NavigationMenu` move between views. `NavigationMenu` is a site navigation bar with one shared popup and submenus.
  - `Sidebar` is the application sidebar. It collapses to an icon rail or off the canvas, opens as a sheet on a phone and toggles with ⌘B or Ctrl+B.

  **Forms**

  - `Field` wires a label, a description and an error to any control, and `Form` sends errors to its fields by name. A failed native constraint shows Fuse's message in the `LocaleProvider` locale, and all controls share one disabled look and one invalid look.
  - `Input`, `Textarea`, `InputGroup`, `TextField`, `TextareaField`, `SearchField` and `NumberField` enter text and numbers. Text entry shows at 16px or larger on a coarse pointer and in iOS WebKit, so iOS Safari does not zoom into a field.
  - `PhoneNumberField` pairs a country picker with a number input and lists the countries by name in the active locale.
  - `Select`, `Combobox` and `Autocomplete` pick from a list, and `SelectField`, `ComboboxField` and `AutocompleteField` are their labeled forms. The value of an `Autocomplete` is the text in its input.
  - `Checkbox`, `CheckboxGroup`, `CheckboxCard`, `RadioGroup`, `Switch` and `Slider` select values, and `CheckboxItem`, `RadioItem` and `SelectionItem` draw an option as a card row. Each control keeps a target of at least 24px by 24px.
  - `FileUpload` takes files from the picker, a drop and a paste, and a native form posts the `files` its parent passes. `FileTrigger` is its button form.

  **Dates**

  - `Calendar` and `RangeCalendar` select a day or a range of days as `Temporal.PlainDate` values. The opt-in `@elmeragroup/fuse/temporal-polyfill` entry installs `Temporal` only where the engine lacks it.
  - `DateField` and the `DateInput` parts are a segmented input for a date, a date and time, or a zoned date and time, as Temporal values.
  - `DatePicker` and `DateRangePicker`, with `DatePickerField` and `DateRangePickerField` as their labeled forms, add a calendar popup with presets and time inputs that edit the time.

  **Overlays**

  - `Dialog`, `AlertDialog` and `Sheet` are the modal overlays, and a top or bottom `Sheet` rests at snap points.
  - `Popover`, `PopoverInfoButton`, `Tooltip` and `DropdownMenu` are anchored popups. Under `dir="rtl"` and `DirectionProvider`, `Popover`, `Tooltip` and `DropdownMenu` place logical sides right to left, and the popups reverse from where they are when toggled in the middle of a transition.
  - `Toast` shows notifications from `Toast.useToastManager()` or from a manager made with `Toast.createToastManager()`. `Toast.Viewport` paints above an open dialog or sheet.
  - `Command` is a command palette with pages, `Kbd` and `KbdGroup` draw key caps, and the opt-in `@elmeragroup/fuse/command-virtual` entry renders long lists through `CommandVirtual.List`.
  - `Tour` runs product tours from `defineTour`, with `Tour.Popup`, `Tour.Beacon`, `Tour.Ring` and `Tour.Spotlight` parts, checklist steps and storage adapters.

  **Data**

  - `Table` and `VerticalTable` draw tables, and a table wider than its container scrolls sideways from the keyboard. `ListDetail` shows a list beside the detail of its open item, as a pane or as a sheet over the list.
  - The opt-in `@elmeragroup/fuse/data-table` entry has `DataTable` for the optional peer `@tanstack/react-table`. It sorts, pages and selects rows, and formats number, currency and date cells in the active locale and the configured time zone.
  - The opt-in `@elmeragroup/fuse/data-table-filter` entry has `DataTableFilter`, a one-line bar of filter chips with an add menu and an editor for each kind of field.

  **Charts**

  - The opt-in `@elmeragroup/fuse/chart` entry, with its `@elmeragroup/fuse/chart.css` sheet, has `Chart` for bars, lines and areas, and `PieChart`, `RadialChart`, `RadarChart`, `ClockChart`, `GaugeChart`, `ScatterChart`, `LiveLineChart`, `Sparkline` and `SparklineHover`.
  - `Chart.Root` draws its series over a band axis or a time axis, and `xScale="linear"` gives lines and areas an axis of unevenly spaced numbers. A series takes a threshold color, and panels stack plots.
  - Charts have tooltip, legend and data table parts. `GaugeChart` and `Sparkline` take no tab stop, and the other charts step from point to point by keyboard. Charts color from one validated palette, `--chart-1` to `--chart-8`, and work inside shadow roots and in print.

  **Theming and density**

  - Fuse has 24 themes over the seven brands `fkas`, `tkas`, `guen`, `fkab`, `fkse`, `elma` and `ngfi`. Each of the twelve brand and segment pairs has a `neutral` and a `branded` identity, and each theme has a light and a dark scheme. `ThemeProvider` themes the document and `ThemeScope` themes a subtree.
  - The color scheme is `light`, `dark` or `system`, the values of `COLOR_SCHEMES`. `ColorSchemeScript` sets it before first paint, `useColorScheme` reads and sets it, and `ForceColorScheme` forces it while mounted.
  - Role tokens such as `--border`, `--card`, `--dialog`, `--panel` and `--brand-ink` color every component. `@elmeragroup/fuse/themes.css` holds them beside two brand palettes and a neutral ramp. Themes set no fonts, so the app sets its own.
  - Corners come from the `--radius`, `--radius-button`, `--radius-field` and `--radius-step` roles, and inner parts round concentrically with their surface.
  - Controls come in the two `DENSITIES`, dense and comfortable. A document names its density through `documentAttributes`, and the smallest controls keep their 24px target at both.
  - The `@elmeragroup/fuse/theme-values` entry returns a theme's role tokens, density metrics and default button as plain values, for email and PDF renderers, with no React.

  **Accessibility**

  - The default focus ring is neutral and 2px wide, and muted text holds 4.5:1 on the page, card and modal surfaces. Forced-colors mode shows focus, selection and state in system colors, and an explicit `aria-label` wins over a default name. Reduced motion removes movement and layout transitions and keeps fades and color transitions.

  **Localization**

  - `LocaleProvider` gives the components their labels and messages in English, Norwegian Bokmål, Swedish and Finnish, and a `timeZone` for dates. A label prop overrides the dictionary, and `DirectionProvider` sets up a right-to-left app.

  **Styles**

  - Fuse ships Tailwind source, `@elmeragroup/fuse/css`, and a standalone `@elmeragroup/fuse/styles.css` that needs neither Tailwind nor its preflight. A class in `className` replaces a conflicting component class, and the browser floor is Chrome 111, Safari 16.4 and Firefox 128.

  **Assets**

  - `@elmeragroup/fuse/icons` has Phosphor icons and the brand logos, such as `BrandLogo`, in `full` and `mark` variants. Illustrations, flags and emoji come from `@elmeragroup/fuse/illustrations`, `@elmeragroup/fuse/flags` and `Emoji`.

  **Package**

  - Components ship through typed subpath entries, and related components share one: `CheckboxGroup` comes from `@elmeragroup/fuse/checkbox`. The root entry exports the permanent components and the theme APIs. Props carry their documentation in JSDoc, server components can render Fuse, and components work inside shadow roots and same-origin iframes.
  - Fuse peers React and React DOM, with Tailwind CSS, `@tanstack/react-table` and `@tanstack/react-virtual` as optional peers. Its dependencies include Base UI, `libphonenumber-js`, `sugar-high`, `tailwind-merge` and `tailwind-variants`. Its declarations name the global `Temporal` types, so a consumer type-checks with TypeScript 6.0 or later and an `esnext` lib.

### Minor Changes

- b31795b: **Breaking:** a `Text` or `Span` at `sm`, `default` or `lg` now follows document density,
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

- 60f81c7: `Button`, `ConfirmButton` and `FileTrigger` take a `wrap` prop, and their Effect versions a `wrap`
  option. With it, a long label wraps and the button grows taller. Square `icon*` buttons never wrap.

  Without `wrap`, a Button wraps as a direct child of a Dialog or AlertDialog footer, `Sheet.Footer`
  or `Item.Actions`, and as Toast's action. Effect Dialog has no footer yet (#1556). In
  `Item.Actions`, and in the Dialog footer from `sm` up where it lays its Buttons in a row, a Button
  shrinks to share the row. It shrinks only when every other element child is a button or a link. A
  wrapping Button is no wider than its container. `whitespace-nowrap` keeps one line, and a label
  wider than the container runs past the Button's edges; `truncate` clips it. A `min-h-*` class sets
  the minimum height, and an unprefixed `h-*` or `size-*` class a fixed height. A prefixed height
  below the size's, such as `sm:h-8`, needs `min-h-0` under the same prefix. Fuse sets a wrapping
  Button's white space, minimum height, text alignment, overflow wrap, maximum width and icon margins
  with no specificity and sets no height, so under the standalone sheet a host's `button` rule can
  change them or fix its height.

- b31795b: **Breaking:** the default type of each `Heading` follows document density. At a 16px root,
  dense h1 to h6 use 24/32, 20/28, 18/24, 16/24, 14/20 and 14/20 at weight 500 in every theme.
  Comfortable headings use 32/40, 28/36, 24/32, 20/28, 18/24 and 16/24 at weight 500 in neutral
  themes and 700 in branded themes. A document without `data-density` gets dense headings.

  Levels 4 to 6 now have the same theme roles as levels 1 to 3. Hosts that customize
  `--heading-<level>-size`, `--heading-<level>-leading` or `--heading-<level>-weight` can keep those
  overrides for comfortable headings. Set the corresponding `--dense-heading-<level>-*` properties
  for dense headings. For example, use `--dense-heading-2-size: 1.125rem` and
  `--dense-heading-2-leading: 1.5rem` to keep a dense h2 at 18/24. To change a single heading, pass
  `size` or `font` without changing its level.

  The center value of a Pie, Gauge or Clock chart now caps at the comfortable h4 size, 20px in every
  theme, where it read h2's 18px neutral and 20px branded.

- ba730af: A `Link` with a direct `svg` child marked `data-icon="inline-end"` or `data-icon="inline-start"` now
  wraps its text like any link, so a long one stays inside its paragraph. The icon stays on the line of
  the word beside it. A `truncate` link cuts only its text, so its icon stays whole beside the ellipsis.
  The icon draws a square `--link-icon-size` wide, and `--link-icon-size` defaults to `1em`.

  **Breaking:** the icon is out of the flow, and the link keeps the icon's room in `::after`, or
  `::before` for a start icon. A stretched link that covers its card with `after:` sets `static` and
  stretches the other pseudo-element, such as `static before:absolute before:inset-0` beside an end
  icon. That holds for a link with one icon that does not truncate. A truncated link's icon moves to
  the card's edge. On a link with icons on both sides, the icon whose pseudo-element stretches loses
  its room and draws outside the link. An `inline-flex`, `flex` or `grid` link draws its icon over its
  text, so drop that class. A `size-*` class on the icon larger than `--link-icon-size` takes the
  `0.25em` gap, then overflows its room and draws the icon low, so size the icon with
  `--link-icon-size` on the link, such as `[--link-icon-size:1.25em]`. The link is positioned, so it
  can paint over a sticky header that comes before it in the document and has no `z-index`, and the
  header needs one.

  Put the icon against its word with no space, because a space there can leave the icon alone on a
  line. Keep it the link's last visible child, or its first, because visible text after an end icon
  runs under it. The icon centers in a line of the link's own line height, so a taller line, such as
  one with a tall inline box, lifts it above its word. Right to left, in a scroll container that is
  not positioned, the icon does not scroll or clip with its text, so give the container `relative`.
  The padding on a `truncate` link's icon side belongs to the icon, and an important Tailwind padding
  utility or a host's unlayered padding rule there must leave room for the icon and its `0.25em` gap.
  A truncated link's icon stays whole when the link's line is at least as tall as the icon.
  `overflow-wrap: anywhere`, `overflow-wrap: break-word` or `word-break: break-all` on the link or an
  ancestor can move the icon off its word's line or past the container. To break a long URL or word,
  set `overflow-wrap: normal` and `word-break: normal` on the link and put a `<wbr>` element between
  its pieces, such as after each `/` inside it. Keep no `<wbr>` between the icon and the piece beside
  it, after the last piece for an end icon or before the first for a start icon, because a break there
  moves the icon off its word.

- 6f88b0a: Add `headingValues({ theme, density })` to `@elmeragroup/fuse/theme-values`. It returns the font
  size, line height and font weight of the default `Heading` at levels 1 to 6, keyed by level, as
  `styles.css` and `themes.css` draw it in the light scheme at the 16px root. A dense document takes
  the dense heading type in every theme, and a comfortable document takes the theme's heading roles,
  so an email renderer can follow the type scale at either density. It checks its input as
  `documentAttributes` does.

### Patch Changes

- 2e38abd: An `Accordion` trigger label with a long unbroken word, such as a file name, wraps inside its item, and the caret stays at the end of the row. Prose with an unbroken word in an open panel wraps instead of being cut off. A custom `indicator` is at most half the trigger's width and wraps inside it, and one that cannot wrap, such as a fixed-width image, keeps its width while the label wraps in the room left beside it. In the `infodropdown` variant a wrapped label no longer runs under the caret, and a custom indicator sits at the end of its trigger's row, so a wrapped label stops before it and a wrapped indicator makes its row taller instead of covering the row above. In a right-to-left page the caret and a custom indicator sit at the row's end and the panel's indent at its start.
- 2155e67: A long URL or email address now wraps inside a `Popover`, a `PopoverInfoButton` and a `Tooltip`.
  A `Popover` at its default width narrows to fit a phone at 200% text. In React, a `Popover`,
  `Tooltip` or date picker popup without a set width no longer ends past the viewport's right edge
  when its content fits the viewport. In React, content wider than the room that cannot narrow, such
  as a table, now runs past an auto-width `Popover` or a `PopoverInfoButton` instead of widening it,
  as in Effect UI. Hold it in an element with `overflow-x-auto`. A `Tooltip` whose text mixes
  inline elements, such as a `<kbd>` or `<strong>`, can now split a short word, so hold such text in
  one `<span>`.
- dce8942: In narrow `Attachment` rows, actions now wrap below the file name and error message when space runs
  out. In attachment groups, long names and descriptions truncate so each horizontal row fits the group.
- cf54f7e: When `AutocompleteField` has no `label`, `aria-label` and `aria-labelledby` now give its input an accessible name.
- 46b90ca: In an `Avatar.Group`, initials no longer go under the next avatar. Each avatar overlaps its neighbor by 4px instead of 8px. The group sets initials on one line at 12px, scaled from the avatar's 14px text, and centers the initials of every avatar but the last in the part that stays visible, mirrored in a right-to-left row. A single avatar is unchanged.
- 4fab5ae: A `Breadcrumb` in a flex row or a `1fr` or `auto` grid track keeps a word that fits on one line, and a
  sibling that can shrink gives up its room first. A word wider than the list still breaks inside
  an element child of `Breadcrumb.Item`, or inside an item of text alone. Where the row or track is
  narrower than the trail's longest word, add `min-w-0` to the root to let that word break across
  lines instead of running past the row.
- 9261d71: A `Breadcrumb` segment too long for a line, such as a file name or a long compound word, now
  breaks inside the trail instead of running past it.
- 1868617: `ButtonGroup.Text`, and `ButtonGroupText` in `@elmeragroup/fuse-effect`, stay on one line in a
  horizontal group, like a one-line Button, so a group wider than its container no longer grows
  several lines tall. Keep the text short, because a long text beside a field takes the field's
  room. Add `whitespace-normal` to let it wrap. In a vertical group the text still wraps.
- 3ded4cc: A word wider than a vertical `Card`, such as a URL or an ID, now breaks inside `Card.Header`, `Card.Content`, `Card.Footer`, `Card.Section` and `Card.SectionButton`. A component nested in the content, the footer or a section, such as an `Item`, keeps its words whole unless one is wider than its line. In a `min-content` grid track, an unbroken word in a nested element, such as a `p`, can still widen the card. As a grid or flex item, a card can now shrink below its content's width, so add `min-w-min` to a card that holds content of a fixed width, such as a canvas in `Card.Content`. `Card.Action` stays inside the card beside a long title, and moves to its own row after the text when the header's content width is under `16rem`. A `Card.Action` with the `hidden` attribute takes no column in the header, and one inside another element of the header keeps its place there. One that a class hides still makes the header two columns, so the part after the title moves into the action's column. Below `16rem` each header part then takes its own row. `Card.Footer` wraps its items onto more rows when they do not fit on one. A `Card.SectionMedia` takes at most 40% of the section unless its content has a wider minimum width. An image or a video in it narrows, and keeps its aspect ratio when it has a `width` attribute. A `Card.SectionMedia` with the `hidden` attribute takes no column. One that a class hides leaves the whole row to the content when the content is one element, the section's last child. One with `hidden="until-found"` keeps the gap after it.
- d8f9f8a: A carousel with no slides disables Previous and Next once it has measured its viewport, whatever its page. Next used to stay enabled, and each press asked for a page past the last one, through `onIndexChange` in React and `RequestedIndex` in Effect. Previous stayed enabled on a page past the first. In React this also holds while a Suspense boundary in the viewport that showed its slides suspends again. The server's HTML shows Next enabled.
- 2c3daf7: An area's `gradient` look now fades from each end of the value axis to clear at the zero line. `gradient-reverse` is strongest on the zero line and clear at each end. A negative `gradient` area used to be strongest at 0 and clear at the axis minimum. It is now strongest at the axis minimum and clear at 0. In a chart whose value axis also goes below 0, a positive `gradient` area now clears at 0 instead of at the plot's bottom. In a chart whose value axis does not go below 0, an area looks as before.
- 7592335: In bar, line, area and scatter charts, on an axis with `tick="dot"` too, an x tick label wider than its axis now ends in an ellipsis inside the axis instead of running past the chart. On LiveLineChart's time axis such a label ends in an ellipsis at the axis's width. Under horizontal bars the category column takes at most 40% of the chart, and longer category labels end in an ellipsis, so the bars and the value axis keep the rest. Outside LiveLineChart, a chart tooltip is never wider than the viewport less 8 px on each side, so it no longer runs off screen or scrolls the page sideways. Its labels wrap at spaces inside it, and a row too wide for the tooltip moves its value under its series name. Every chart table's header cells wrap at spaces, so a phone shows the first values without scrolling sideways. In Fuse for React, a `Chart.TableColumn` header that must stay on one line takes `whitespace-nowrap!` in `className`. The table and tooltip still print every label in full.
- 93490fa: A pie's outside labels no longer run over the dial, the legend, each other's leaders or past the chart when many small slices sit together, and leaders no longer cross. Labels on one side stay within the dial's height and the room above and below it. When labels do not fit, those of the smallest slices hide first, and a label taller than the room beside the dial hides, as does one that cannot stay within the chart's width. Crowded labels hide without fading, including while the slices sweep in, and their values stay in the tooltip, legend and table. A label whose box would reach into the dial moves out along its row until it clears the dial. When a label moves far from its slice's angle, or another label's leader would pass through it, it sits in a column past the rim, and its leader follows the rim round to it. A label near 12 or 6 o'clock that moves to the column asks for more room beside the dial than before, so a pie whose small slices bunch there can draw a smaller dial.
- b48215d: Pie, radar and clock charts keep their outside labels inside the chart. A gauge's outside ruler makes room for long numbers. The gutter beside the dial grows to fit the widest pie label, radar spoke label or outside ruler number. It takes at most 28% of the chart's width on each side. A pie or radar label that is still too wide wraps, breaking a word only when it cannot fit. A pie label keeps its value and share on one line. The gutter above and below a radar grows by a line for each line a wrapped label takes. While a pie's or radar's outside labels need more room than the default gutter, a legend or legend toggle group placed at the start or end moves under the dial. A toggle group at the top or bottom then wraps its toggles onto more rows instead of widening the chart. A clock's value label stays inside a chart without a side legend. Where the label is wider than the space beside the dial, it slides in over the dial and may cover its marker. A gauge ruler's number hides whole in a chart too narrow to hold it beside the dial, rather than lose its sign or its first digits. A gauge's dial narrows for its ruler only in a chart wide enough to show a number that asks for more room. The ruler then keeps the room its widest number asks for, even where that number hides. A ruler number in a font wider than the gauge's estimate can still run past the chart's edge, as before this change. A pie's labels also no longer all show for one frame before its first slice draws.
- 20cc32b: Scatter and radar charts now step their value domains no finer than their format prints. A scatter chart's x domain steps no finer than Root's `xFormat` and its y domain no finer than `valueFormat`. Without Root's `max`, a radar's radius steps no finer than its first series' `format`. A narrow extent widens by whole steps of the format, so a scatter y extent of 0.2 to 0.9 at whole kWh now spans −1 to 2, and a radar from 0.2 to 0.8 at whole kWh keeps one ring, at 1. Under `max`, a radar's rings keep the steps that fit its radius.

  Each axis now shows only the ticks its format prints without rounding: `ScatterChart.XAxis`, `ScatterChart.YAxis` and `RadarChart.RadiusAxis` in React, and `scatter.xAxis`, `scatter.yAxis` and `radar.radiusAxis` in Effect UI. A scatter x axis that prints whole degrees over a Root that prints tenths now shows 1, 2, 3, 4, 5, 6 and 7 instead of 1, 2, 2, 3, 3 and on. A radar with a `max` of 0.5 and whole-number values labeled its rings 0, 0, 0, 0, 0 and 1, and now shows no ring value. A format coarser than the default can leave a narrow axis with one label or none, and so can a radar `max` whose rings fall between the values the format prints.

- 839d4d0: The pill of `Chart.SlotLabel` in React and `chart.slotLabel` in Effect UI no longer scrolls the page sideways. On a narrow bar, line or area chart, or at a large text size, the pill could reach past the chart and scroll the page. The pill now stays within the plot and the value axis beside it. A label that fits the plot shows whole, in the same place as before. A wider label starts at the plot's left edge and shows whole where a value axis right of the plot leaves room. That axis is a `Chart.YAxis` with `side="end"` in React, a `chart.yAxis({ side: "end" })` in Effect UI, or a start-side value axis in a right-to-left chart. A label wider than that room is cut at the room's right edge. Below Chrome 120 a label wider than the plot is always cut at the plot's right edge.
- 81595f5: Bar, line, area, clock and live line charts now space value ticks to match the series format's fraction digits. A live line chart with a single price of −0.5 øre/kWh now shows neighboring ticks at −0.6 and −0.4 instead of repeating −0.5.
- 84feefb: A vertical cartesian chart whose open tooltip rests over its marks, as under the default `anchor`, no longer throws when its plot shows at no width or height. That happens under a `scaleX(0)` transform on a collapsing pane. It also happens when the drawn plot lags a layout that shrank, as in the 1 × 1 viewport a full-page screenshot can pass through. While the plot has no size, the popup waits above it, as under `anchor="top"`. It returns to its place at the tooltip's next measure, such as a step, a scroll or a resize.
- 116886a: A `CheckboxCard` stays inside a narrow column, such as a vertical `CheckboxGroup`. A title or description word wider than the card breaks inside it, and tags wrap onto more lines. `rightContent` moves below the label when it does not fit beside the label's longest word.
- a6c7605: A Combobox chip with a long text label, such as an email address, no longer grows past the chips
  box and takes its remove button with it. The chip stops at the chips box's width, its label ends in
  an ellipsis, and the remove button stays at the chip's end. A chip whose label is markup renders it
  as passed, so give its text the `truncate` class, on an element directly in the chip or inside a
  flex wrapper at the chip's start.

  More text labels now name the chip's remove button. In `@elmeragroup/fuse`, a label of several
  text parts, such as `{first} {last}`, names it "Remove Ada Lovelace", where it used the item's value
  or `itemToStringLabel`. In `@elmeragroup/fuse-effect`, a `chipRow` label of strings replaces the
  item's label in the name. A text label now sits in its own `combobox-chip-label` span, so
  `getByText` on it returns that span, not the chip. A test that queries the old name, or looks for
  the remove button inside the element `getByText` returns, needs updating.

  A chip no longer centers its content. A chip given a width starts its content at its start, and a
  text label fills the width, so the remove button stays at the chip's end. To center the content,
  add `text-center` to a chip with a text label, or `justify-center` to one with markup.

- e6414e4: When `ComboboxField` has no `label`, `aria-label` and `aria-labelledby` now give its input an accessible name.
- b06dff1: A `Command` key hint too wide for the footer now moves its label to a line under its key caps,
  where the label wraps across the footer's width. Before, the label wrapped beside the caps, in the
  width they left, which at 200% text was a narrow column.
- 7498c86: An option chip in `DataTableFilter` now keeps its "+N" count of further values whole after its labels. The labels truncate instead, so a chip with 200 values never reads as one with 2. A number or date chip shows its whole summary, both bounds of a range included, and the strip scrolls sideways to reach it. An option, text or boolean value segment still caps at 14rem, its padding and icons included. A long field name truncates, so the operator starts in view in a narrow bar and the strip scrolls to the value and Remove. The field's icon and name cap at half the bar or 12rem, whichever is wider, padding included. The chip's accessible name keeps the whole name. In Fuse for React, a width class on a number or date `DataTableFilter.Value` takes `!`, such as `max-w-40!`.
- 6725d96: The rows of the `DataTableFilter` add menu, its value submenus and the value popover's option list now show a long label whole. A field row, a value row and a quick-search row wrap their label onto more lines instead of cutting it short, so values that differ only at their end, such as "kostnadssted 4010" and "kostnadssted 4020", can be told apart. A quick-search row keeps the field's name and "›" before the value. The menu keeps its width. A row's check, icon, count, dot, caret and switch stay whole on the label's first line. A row on one line looks as it did before when each of these parts is no taller than a line of text, as the documented 16px icons are. A taller part, such as a 24px icon, centers on the label's first line too, so it now sits nearer the row's top than its middle.
- 59882cc: In a `DataTable` row, a number or currency cell that is its table cell's direct child now ends the cell's content on its column's end edge, so a column's amounts line up. A sort button's label now starts on its column's text at both densities, with its focus ring inside the cell. The sort button now rounds as a compact toolbar button instead of with Button's corner. That is the theme's radius in a neutral theme and `rounded-md` capped at 10px in a branded one. The pager's page status now takes the label type of the "Rows per page" label beside it, 14px dense and 16px comfortable at a 16px root.
- 2ec19c1: `DataTable` now formats page numbers, page counts, and rows-per-page choices in the table's locale. For example, an English pager reads "Page 1,284 of 12,840" and offers "1,000" rows per page.
- aa01e0f: A sized `DataTable` column now grows with the root font size. The numbers in `size`, `minSize`, `maxSize` and `columnSizing` are px at a 16px root, and the table renders them in rem, so at any other root every sized column and saved width scales with it. At 200% text a column with a `size` of 96 renders 192px wide, and its header no longer cuts to "T…". At a 16px root every column keeps its width. A resize saves widths at a 16px root, so a 50px drag at a 32px root adds 25 to the saved width. The resize handle's step and its `aria-valuenow` and `aria-valuetext` are px at a 16px root too, so at a 32px root an arrow key moves a column 20px and a 96 column announces 96 pixels. An app that saves a width it measured on the page divides it by the root font size over 16 first. Write a length drawn from React's `getSize()` or `getStart()`, or Effect's `ColumnView.size`, in rem, divided by 16, such as `6rem` for 96, so it lines up with the columns.
- b94ea9c: In a responsive `DescriptionList`, long terms now wrap within their column without overlapping the details.
- 3729418: In `Dialog` and `AlertDialog`, long action labels no longer push other text outside the popup. `AlertDialog` and React's `Dialog.Footer` wrap actions onto new lines when they don't fit.
- b6b3faf: On narrow screens, long labels now wrap inside `DropdownMenu` popups and submenus without pushing
  shortcuts or checkmarks off screen.
- 42423c1: Tall `DropdownMenu` submenus now scroll so you can reach the last item without scrolling the page.
- 6787455: An `Empty`'s title and description stay inside it. A word wider than the Empty, such as a search term or a URL, breaks inside it and stays centered, where it used to run past both edges and lose its start off-screen.
- 35612e5: Long radio labels wrap inside their row, and a `Field.Set` stays inside its container instead of growing to fit its widest child. Radios, checkboxes and switches sit on the first line of a wrapped label. In a horizontal field, a one-line label and its checkbox, switch or radio now sit at the top of a row that a taller part, such as a button, makes taller. An error or description placed directly in `Field.Root` takes a full line below the label and the control, and the label and the control may then take a line each. A text control sized with a width class, such as `className="w-10"`, keeps that width beside such a message. One sized with a breakpoint class, an inline style or the app's own CSS grows to fill the line unless a `max-width` caps it.
- c0989a0: A `FileUpload.Description` inside a `FileUpload.Dropzone` now moves below the trigger when the
  zone is too narrow for both, and a file name with no spaces breaks inside the zone's border.

  A Description directly in the Dropzone now grows only up to its text's width, so one given `flex-1`
  or `grow` to push the trigger to the zone's end also needs `max-w-none`. A Description inside an
  element of the consumer's own can now move below the trigger; give that element
  `min-w-0 grow basis-40 max-w-max` to keep it beside the trigger while it fits.

- faf55f9: A word wider than its part, such as an ID or a URL, now breaks inside `Frame.Panel`, `Frame.Title`, `Frame.Description` and `Frame.Footer` in every layout. A component nested in a panel or the footer, such as an `Item`, keeps its words whole unless one is wider than its line. In a `min-content` grid track, an unbroken word in a nested element, such as a `p`, can still widen the Frame. As a grid or flex item, a Frame, or a `Frame.Panel` outside one, can now shrink below its content's width, so add `min-w-min` to the one that holds content of a fixed width, such as a canvas or a chart.
- b805d2c: A gauge's inside ruler hides labels that would overlap each other or the center value, or run past either side of the figure. Every tick mark stays visible.
- f39d324: A file `Input` or `InputGroup.Input` now draws its file button at the input's own text size and
  line height: 18px instead of 14px for a default-size input at comfortable density, at least 16px
  on a phone or tablet, and the size of a `text-*` class on the input.
- 344950a: `InputGroup` keeps the input readable in narrow fields and at larger text sizes. Buttons and
  keyboard shortcuts move to another row when needed. Long inline prefixes and suffixes end in
  an ellipsis, and button labels stay inside the group.
- 33b3853: An `Item` keeps more long words inside the row. A word wider than the row, such as an email address or a URL, breaks inside `Item.Content`, a second `Item.Content`, a title of text alone, and an `Item.Header` of text alone, instead of running past the row's border. `Item.Content` must be a direct child of `Item.Root` for this, so a long word behind a `display: contents` wrapper still runs past the row. When the longest word of `Item.Content` does not fit beside the media, the column still moves below the media. A long word beside an element in `Item.Title` or `Item.Header`, such as an email address beside a Badge, still runs past a narrow row. A title of text alone now lays out as a block, so a block `::before` on it sits above its text; draw a decoration that must sit beside the text as an element child. `Alert.Title` and `Alert.Description` follow the same rules. In a `1fr` grid track or a flex row, an `Alert` is still at least as wide as its longest word, so a long word can widen the track past its grid or make the row overflow. Add `min-w-0` to the `Alert` there to let it shrink, and a title of text alone then breaks the word inside it.
- d79227d: A segmented `ToggleGroup`, with `spacing` `0`, and a horizontal `ButtonGroup` round and border their
  outer ends right to left. Their first item, the rightmost, rounds its right corners, and their
  last item rounds its left corners and keeps its left border. Each child rounds by its own text
  direction, so left to right nothing changes except for a child with its own right-to-left `dir`,
  which now rounds as it would in a right-to-left group.
- 32a7573: A `Kbd` key name such as "Page Down" stays on one line in a narrow column instead of wrapping out
  of its cap. A cap wider than its line now overflows the line rather than wrapping inside the cap.
- 1fd33d5: A `Link` with an icon and its own `dir`, such as an English link in Arabic text, no longer draws
  its icon over the text beside it. In text that mixes directions, give the link its label's own
  direction with `dir` on the link itself, such as `dir="ltr"` for an English label in Arabic text or
  `dir="rtl"` for an Arabic label in an English paragraph, and keep the paragraph's own `dir`.
  `dir="auto"` takes the direction from the label. A `dir` on an element between the link and its
  paragraph, such as a `span`, does not help.

  A link with an icon and its own `dir` is an `inline-block`. It moves to the next line as one box
  when it does not fit, and its text wraps inside it, so punctuation right after it can wrap onto a
  line of its own. The box resets the paragraph's `text-indent` and stays within the paragraph's
  width. A display class on the link, such as `inline`, wins over the `inline-block` and brings the
  overlap back.

- facc317: `LiveLineChart` keeps a plot of 96 px, or half of a narrower chart, when large text or a long value leaves too little room for the badge beside it. The badge then covers the plot from its right end, up to the plot's full width. It wraps at a space in the value but never inside its number, and it paints over the line, the area and the live dot in any part order. When the window stands still, as it does while the chart is paused or under reduced motion, a time axis with no room for a label at its interval shows one label at a finer interval if one fits.
- 2e18554: `LiveLineChart`'s badge column and value axis column keep the widest label's width when a render
  passes the same format with its options in another order.
- 3987a76: Long words and email addresses now wrap inside `Combobox`, `Autocomplete`, `Command`, `Select`,
  `DropdownMenu` and `DataTableFilter` rows, clear of checkmarks. A keyboard shortcut that does not
  fit beside its label moves to a line of its own.
- 70f1b33: `Meter` now shows warning icons and values in a color that contrasts with the page. In narrow
  meters, long labels and custom values wrap within the bar's width, and the icon stays beside
  short percentages.
- 131ef1f: A `NavigationMenu` bar whose items fit no longer clips what they draw past their own boxes. A badge
  that a trigger or link positions above or below itself, within the bar's width, shows whole again
  and takes clicks at its top. Once its list mounts, the bar clips only while it has a sideways scroll
  range; before that, as in the server's HTML, it clips. The list carries `data-fits` while its items
  fit. A consumer's `overflow-*` class on the list wins whether the bar fits or not.
- f3b42ad: The list of a horizontal `NavigationMenu` that opens a popup is a bar, which now scrolls sideways in
  its own box from its start edge when it is wider than its container. Its first items used to sit
  out of reach past the container's start. An `inline` Root's list does not scroll.

  The bar scrolls its active link into view at load and when another link turns active. It also
  scrolls a trigger or link into view as it takes focus. When the bar or one of its items resizes, as
  when the bar first shows, it shows the item it last scrolled to again, until the user scrolls the
  bar. It never scrolls the page.

  A link directly in a `NavigationMenu.Item` of the bar keeps one line, as a trigger does. A link at
  the triggers' height elsewhere grows taller when its label wraps, where the label used to spill out
  of its box. In React Fuse that is a link in an `inline` Root's horizontal list, and in fuse-effect a
  link drawn with `box: "bar"` in `NavigationMenuInline` or in a vertical menu.

  A consumer sees these changes:

  - The Root shrinks with its container. A wrapper around it in a flex row needs `min-w-0` for the
    bar to scroll.
  - A bar that fits is 4px wider, and its items sit 2px in from its edges, to leave room for the
    focus ring.
  - The bar centers its items while they fit. Leave `justify-*` off its List, since a bar that
    overflows would push its first items past the start edge. Give the first `NavigationMenu.Item`
    `ms-0` to start-align a bar that fits, or the last `NavigationMenu.Item` `me-0` to end-align it.
  - Where the scrollbar takes room, as on Windows or with a mouse on macOS, a bar that overflows is
    taller by the scrollbar's height.

- 53a3d4c: When space is tight, `NumberField` truncates the unit on one line and reduces padding to leave
  room for the input and both stepper buttons.
- c3241c5: The `NumberField` docs now explain that the field clamps typed numbers to JavaScript's safe
  integer range by default. Use `TextField` for account or card numbers to preserve every digit.
- be7adbf: Pagination links now widen to fit long page numbers such as 1,284 and 99999, so adjacent numbers stay separate.
- ce9c302: A Select option with a long label, such as an email address, now wraps inside its row instead of
  running under the check mark and past the popup's edge. A long selected value or placeholder ends in
  an ellipsis in the trigger, and the trigger no longer grows wider than its block container. In a
  flex row beside other controls, add `min-w-0` to the trigger, or to a SelectField's `className`, so
  a long value ends in an ellipsis instead of pushing the row wider.
- 04d78ad: Horizontal selection cards now wrap onto new rows. Long titles and subsection text stay inside
  each card. `SelectionItem.Actions` moves below the title and description when space runs short,
  so values such as `142 %` stay on one line.
- 235a910: The `Separator` docs say how to draw a horizontal line on each side of a label in a flex row, such as "or continue with": add `data-horizontal:flex-1` to each line. A host on the prebuilt `styles.css` whose own Tailwind build does not import the package's CSS entry adds `data-[orientation=horizontal]:flex-1!` instead. The two lines then share the room the label leaves. Without it, each line takes the full width of the row and squeezes the label.
- 2503a52: A `Sheet` taller than the screen now scrolls, so its title, body and last action stay reachable at any text size. In `ListDetail`, a long detail scrolls inside its pane and inside the sheet it opens in.
- 4c837a0: A `Sheet` panel that takes focus when the keyboard opens it, including `Sidebar`'s phone sheet and `ListDetail`'s phone detail, draws Fuse's focus ring inside its edge in place of the browser's blue outline.
- 296f94c: A `Sidebar` menu row no longer draws its `MenuBadge` or `MenuAction` over its label, and a
  `GroupLabel` no longer runs under its `GroupAction`. A menu row with a `MenuBadge` reserves the
  badge's own width, measured once the badge is in the page, so the label truncates before the count.
  A label that ended within the badge's width of the row's end now truncates. Until the page measures
  the badge, as in the server's HTML, the row reserves the badge's 3rem cap, so a label that fits
  beside the measured badge but not beside the cap truncates until the badge is measured. A badge is
  at most 3rem wide. A wider badge clips at its sides, and a wider count of text alone ends in an
  ellipsis. Render the `MenuBadge` directly inside the `MenuItem`, because the row reserves no room
  for a badge inside a wrapper. To give the badge a fixed room instead, such as one wider than 3rem,
  set `--menu-badge-room` on the `MenuItem`. In a row with both a `MenuAction` and a `MenuBadge`, the
  badge sits before the action instead of under it. A long `GroupLabel` of text alone, or of text in a
  `span`, truncates to one line and stops before its `GroupAction`, also when the action sits inside a
  wrapper, such as a dropdown menu's trigger. Put text beside an icon or a chevron in a `span`, which
  truncates. The badge, the menu action, the group action and the end padding use logical sides, so
  they mirror in a right-to-left document.

  The mobile `Sidebar` Sheet is now 18rem wide, its `--sidebar-width`, instead of filling a phone.
  Below 640px it leaves at least 3rem of the viewport to tap. In the collapsed icon rail, a
  `size="lg"` row whose first child is an `svg` icon centers that icon and hides its label, as the
  other sizes do. A `showOnHover` `MenuAction` stays visible on a device whose primary pointer cannot
  hover, such as a touch screen.

- 4b908b5: The `Slider` value text, which React draws with `showValue` and Effect in its `value` part, no
  longer breaks inside a number. Each formatted value is a `<span>` of its own inside the `<output>`,
  and each span but the last ends with the en dash, so a range wraps only between its values.

  A value too wide to sit beside the label moves onto its own line, and a slider still shrinks inside
  a narrow flex row or grid track. A query by the value's whole text, such as Testing Library's
  `getByText("20 – 80")`, no longer finds the `<output>`; read the `<output>`'s `textContent` instead.

- 7cdce46: A `Switch` track now grows with the root font size, and with a Tailwind-source host's `--spacing`,
  as its thumb does, so at a 200% root font size the thumb stays inside the track. At a 16px root
  font size the switch keeps its 32px by 18.4px track, or 24px by 14px at `sm`.
- 7df5690: On wide tables, the `DataTable` empty message is centered in the visible width, and wraps within it, before you scroll sideways.
- 2d2d189: A horizontal `Tabs` list wider than its container now scrolls sideways in its own box. It used to
  run past the container and make the page scroll sideways, as five one-word tabs did in a 320px
  pane. A list that fits keeps its width. The list shows the browser's scrollbar, the pointer path
  to a hidden tab without a sideways wheel. A scrollbar that takes room, as on Windows or with a
  mouse on macOS, adds its height to the list while the list overflows, and the tabs keep theirs.

  The list scrolls where the Root is narrower than its tabs. Stretched across a block, a flex column
  or a `minmax(0, 1fr)` grid track, the Root is as wide as its container, so the list scrolls there.
  As a flex row's item, or a grid item in a `1fr` track, the Root is still at least as wide as its
  tabs and runs past a narrower container. Give it `min-w-0` there so the list scrolls, and give a
  flex row's item or grid item that wraps the Root, such as a `Card`, `min-w-0` too. A Root that does
  not stretch, under `items-start` or `justify-items-start`, is as wide as its tabs. Give it `w-full`
  there.

  The list scrolls the selected tab into view at load and when another tab is selected, and a tab into
  view as it takes focus. When the list or a tab resizes, it scrolls the tab it last scrolled to back
  into view, until the user scrolls the list. It never scrolls the page.

  A vertical list is at most the larger of 128px and half the root's width, and its labels wrap. A
  word longer than the list breaks anywhere. The panel beside it used to shrink to a sliver next to a
  long label, about 70px of a 320px pane.

  A consumer sees these changes:

  - A horizontal list no longer centers its tabs along its width. Its tabs fill it, so a list as
    wide as its tabs looks the same. Leave `justify-*` off a list that can overflow, since a centered
    list that overflows would push its first tabs past the start edge.
  - A horizontal tab no longer stretches with its list. It is at least as tall as before, and a
    taller `h-*` class on the tab sets its height and the list grows with it. A taller list keeps the
    tabs' height, centers a default list's tabs vertically and sets a `line` list's tabs on its
    bottom edge, so the underline stays there. A list that a flex row stretches takes the row's
    height in the same way, where it used to keep `--control-h-md`.
  - Size a horizontal list's track with a `min-h-*` class, not `h-*`, so the list can grow to fit a
    scrollbar that takes room. A fixed height can leave it too little, and the scrollbar then clips
    the tabs.
  - A horizontal list clips what a tab draws past the list's padding, such as a badge pinned above
    the tab.
  - A horizontal `line` list's box is 2px taller, for the underline of its active tab, under a
    negative margin of 2px, so the list takes the same room in the layout. With no scrollbar that
    takes room, the underline ends 1px above a `border-b` drawn on the list, where it used to cross
    the border by 0.5px.

- 7bc4b8f: A URL, path, email or long compound in a `Heading` or `Text` breaks inside the word when it is wider than its box, instead of running past the box. Text whose words fit wraps as before. A `wrap-*` utility or an unlayered `overflow-wrap` declaration on the `Heading` or `Text` replaces this. A class in `@layer components` does not, because Fuse's utilities come in a later layer.

  This applies to a `Heading` or `Text` rendered as `h1` to `h6`, `p`, `div` or `li`. A `Span`, and a `Heading` or `Text` rendered as another element, such as `span`, `strong` or `a`, set no wrap of their own and inherit `overflow-wrap` from the text around them. Inside a `Text`, a word that does not fit breaks. Inside a part that breaks anywhere, such as a RadioGroup option, `Field.Label`, a Dialog title or a DropdownMenu label, it breaks anywhere, so the part still shrinks below the word. A `Timeline.Title` breaks anywhere, as `Timeline.Content` does.

  A block `Heading` or `Text` still holds its longest word in its minimum width, so a parent that sizes to its content does not shrink below that word. Inside such a part, such as `Timeline.Content` or the `Card.Content` of a horizontal Card, set `wrap-anywhere` on the `Heading` or `Text` to let the part shrink. A flex or grid item takes its content's minimum width too, so give an item that must shrink `min-w-0`, and the word breaks at the item's width.

  A `Span` with `truncate` now truncates in running text. It becomes an inline block no wider than its paragraph, so a long one moves to its own line and ends in an ellipsis there. In Chrome and from Safari 17 it clips across only, so accents above the line and a `Link`'s underline below it stay in view at a tight line height. Safari 16 clips it in both directions, so there a tight line height cuts off the accents and the underline. The line can break before the `Span`, so keep brackets and quotes inside it. A `Span` that is a `Link`'s direct child takes the `Link`'s underline, so put a `strong` or other emphasis inside the `Span`, not between the `Link` and the `Span`. When the `Span` and the text around it share a font size, the `Span`'s text sits half the difference between the two line heights below the words beside it: 1px in 16px body text and 5px under a loose line height. A `Span` in a flex row or with `display: block` truncates as before, and a flex item still shrinks.

  `Text`'s `truncate` needs a box of limited width that holds the text inline, such as the default `p`, a flex or grid item or a table cell. A `Text` that is itself a flex or grid container clips its text without an ellipsis. A `Text` rendered as a `span` in running text does not clip, so use `Span` there.

- 3868b22: `TextareaField` now formats the count and limit in the nearest `LocaleProvider`'s locale and uses
  tabular digits to keep the counter steady while typing. It still counts UTF-16 code units, just
  like the browser's `maxlength`.
- ad46912: A `Textarea`, `TextareaField` or `InputGroup.Textarea` whose value or placeholder holds a long
  unbreakable run, such as a URL or a 60-digit ID, no longer widens its field past a grid or flex form. The text
  still grows the textarea's height.
- 5e735cd: A vertical `Timeline` with an Opposite keeps room for the Content at large text. At 200% text in a 320px list the Content keeps at least 40% of each Item, where it shrank to 40px or less, and long text wraps inside the Opposite, which is 1rem to 7rem wide. A list 320px or wider at 100% text keeps the 7rem Opposite. A list in a parent that sizes to its content, such as an `inline-block` or `w-fit` one, keeps the width it had. In such a list a date such as "12 March 2024" stays on one line beside a one-word Title such as "Delivered", and wraps beside one as short as "Paid". A parent that holds the list narrower than its content, such as a `min-content` one or an `auto` grid track beside wrapping text, narrows the Opposite first, down to 1rem, and the date wraps onto more lines.
- 8de8750: Long words in toast titles and descriptions now wrap, and the action's full focus ring stays visible.
  From the `sm` breakpoint the toast grows wider with the text size, up to the room between the screen's margins.
- 8d88bf3: A horizontal `ToggleGroup` with `spacing` above `0` now wraps its items onto more rows when they do
  not fit. Add `flex-nowrap` to the group to keep one row, such as in a strip that scrolls sideways,
  and `shrink-0` to keep its width beside a shrinking sibling in a flex row. A segmented group, with
  `spacing` `0`, keeps one row, and a vertical group keeps one column, even with a `flex-wrap` class.
- 87a2962: A horizontal `Toolbar` and an `ActionBar` wrap their items onto more rows, inside the bar's border,
  when the items do not fit on one row. A horizontal bar is as wide as its items and no wider than its
  container, and an `ActionBar` grows upward. A vertical `Toolbar` keeps its items in one column.

  A toolbar input grows into the row's free space from a floor of 11 digits of its text, and it moves
  to the next row before it narrows below the floor. The floor sets the input's size along the row, so
  a `w-*` class on the input no longer sizes it in a horizontal bar. Set `--toolbar-input-floor` on the
  input to change the floor, and `max-w-*` to cap it, such as `max-w-16 [--toolbar-input-floor:4rem]`
  for a zoom field. A labeled field placed in the bar, such as a `NumberField` or a `SelectField`,
  starts from the width of its content and grows into the row's free space, and it moves to the next
  row when it does not fit beside the other items. Its content width replaces a `w-*` class on the
  field, so in a bar with free room the field grows past it, and `max-w-*` caps it.

  A bar in a flex row beside an item that can shrink, such as a truncated title, now shrinks beside it
  and wraps its items. Give the bar `shrink-0` to keep it on one row. A bar placed with
  `absolute left-1/2 -translate-x-1/2` has only half its container to fit into, so give it `w-max` to
  keep one row while it fits. A plain `max-w-*` on the bar replaces its cap. To keep a bar on one row
  and let an `overflow-x-auto` wrapper scroll it, give it `w-max max-w-none`.

- fccb998: A tour with one step no longer shows "1 of 1" and a lone dot: `Tour.Progress` and Effect's
  `progress` part draw nothing in any run of one step, as their documentation says, not only in a
  run started with `mode: "step"`. The header keeps the close button at its end when no progress
  precedes it, so a one-step tour and a step-mode run show it in the same corner as a longer tour.
- 49bae98: On small screens, Tour popups scroll, wrap long words, dots and buttons, and keep centered steps in the middle.
  Each step opens at its top, as does a tour restarted while its popup fades out. The popup scrolls to keep the keyboard-focused button in view.
- a49eb63: `VerticalTable` with `text="default"` now wraps long words, email addresses and URLs inside their cells instead of running into the next cell.
- 658595f: Long words in `Sheet`, `ListDetail`, `Dialog` and `AlertDialog` titles now wrap inside the panel.
  Titles leave room for a close button only when it sits in their own panel's top-right corner.
