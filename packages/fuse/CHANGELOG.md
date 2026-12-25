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
  or `Item.Actions`, and as Toast's action. In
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
- e4336da: Toggle takes a `wrap` prop, as Button does. With `wrap`, a label wider than its container, such as a translated label or one at 200% text size, wraps onto more lines and the toggle grows taller from its one-line height, staying inside its container. It writes `data-wrap`. A Toggle without `wrap` keeps one line and its size. `ToggleGroup.Item` takes no `wrap`.
- c557e35: A tour that starts on its own now waits out `autoStartCooldownMs` after a one-step tip of another tour, and after a tour the user left with an outside press. The wait counts from when the step closed, also when another tab or device finished the tour. It used to ignore the tip and to count from when the last step opened, so a tour could open the moment a tip closed.

  `TourRecord` has a new optional field, `seen`: when the user last saw a step that changed no progress. The tour's `storage` is now also written, with a new `seen`, when a one-step tip shows and when a run that showed a step ends without a status. A backend that checks records against a strict schema has to accept the field.

  `mergeTourRecords` keeps the later `seen` of two records and still picks the winner by `status` and `at`. Merge each saved change with it on your backend. A backend that overwrites the stored record can now lose another device's newer progress to a tip.

### Patch Changes

- 2e38abd: An `Accordion` trigger label with a long unbroken word, such as a file name, wraps inside its item, and the caret stays at the end of the row. Prose with an unbroken word in an open panel wraps instead of being cut off. A custom `indicator` is at most half the trigger's width and wraps inside it, and one that cannot wrap, such as a fixed-width image, keeps its width while the label wraps in the room left beside it. In the `infodropdown` variant a wrapped label no longer runs under the caret, and a custom indicator sits at the end of its trigger's row, so a wrapped label stops before it and a wrapped indicator makes its row taller instead of covering the row above. In a right-to-left page the caret and a custom indicator sit at the row's end and the panel's indent at its start.
- fbfb4ba: `ActionBar.Root` now returns focus to the element it came from, such as a row checkbox, after the user moved focus within a menu, dialog or popover opened from the bar. Before, focus fell to the page when the bar left.
- a14ce27: When an action in a dialog, menu or popover rendered inside an `ActionBar` ends the selection, focus returns to the element it came from, such as a row checkbox. Before, it fell to the page. In `fuse-effect`, this fixes an action in a menu.
- f819cac: `ActionBar` returns focus after Clear only to where focus came from during the current selection. It could move focus, and scroll, to a row of an earlier selection.
- b6a4a53: `AlertDialog` no longer runs its action a second time while it closes. A double click on the action, or Enter pressed twice, could call `onAction` twice, so a payment or a delete could be sent twice. In `fuse-effect`, only a second Enter could.
- 823717d: `AlertDialog` no longer calls `onCancel` for a press on Cancel while the dialog closes. A double click on Cancel called it twice, and a press on Cancel right after an action that closed the dialog called it too.
- 2ac32c4: An Alert without a description puts its icon and its action on the first line of a title that wraps, as an Alert with a description already put its icon. They used to sit beside the middle of the title, which at 200% text left the icon between lines. A one-line title keeps its look, and the action centers on it whether its label is text, an icon and text, or an icon alone. An `items-*` class on the Alert still sets its alignment, and an Alert with a description, or with content that holds no title, keeps its layout.
- 2155e67: A long URL or email address now wraps inside a `Popover`, a `PopoverInfoButton` and a `Tooltip`.
  A `Popover` at its default width narrows to fit a phone at 200% text. In React, a `Popover`,
  `Tooltip` or date picker popup without a set width no longer ends past the viewport's right edge
  when its content fits the viewport. In React, content wider than the room that cannot narrow, such
  as a table, no longer widens an auto-width `Popover` or a `PopoverInfoButton`, as in Effect UI. A
  `Tooltip` whose text mixes inline elements, such as a `<kbd>` or `<strong>`, can now split a short
  word, so hold such text in one `<span>`.
- 52e0ea3: AspectRatio keeps its ratio when its content is taller than the frame. A tall child used to stretch the frame, such as a 200px wide 16:9 frame to 162px. Each direct child is now at most the frame's height and clips what draws past its own box, so the content no longer paints over the element after it, and a focused child that fills the frame still shows its whole focus ring. A child also clips what its descendants draw past its box, such as the ring of a Button inside a wrapper `div`, so give that child `overflow-visible` to show it. A direct `img` or `video` covers its box, cropped, so a `w-full` image taller than the frame is no longer squashed. A frame in a fixed-height flex column keeps its ratio. Text with no element around it still grows the frame, and so does a tall child in a flex column. A consumer's `max-h-*`, `overflow-*` or `object-*` class on a child replaces these defaults.
- dce8942: In narrow `Attachment` rows, actions now wrap below the file name and error message when space runs
  out. In attachment groups, long names and descriptions truncate so each horizontal row fits the group.
- cf54f7e: When `AutocompleteField` has no `label`, `aria-label` and `aria-labelledby` now give its input an accessible name.
- 46b90ca: In an `Avatar.Group`, initials no longer go under the next avatar. Each avatar overlaps its neighbor by 4px instead of 8px. The group sets initials on one line at 12px, scaled from the avatar's 14px text, and centers the initials of every avatar but the last in the part that stays visible, mirrored in a right-to-left row. A single avatar is unchanged.
- fca87fe: A Badge with an empty label now draws nothing, instead of a small empty pill. A Badge that holds only an icon or a dot still draws.
- 4fab5ae: A `Breadcrumb` in a flex row or a `1fr` or `auto` grid track keeps a word that fits on one line, and a
  sibling that can shrink gives up its room first. A word wider than the list still breaks inside
  an element child of `Breadcrumb.Item`, or inside an item of text alone. Where the row or track is
  narrower than the trail's longest word, add `min-w-0` to the root to let that word break across
  lines instead of running past the row.
- f26c66d: A `Breadcrumb` that wraps now keeps each separator on the line of the item before it, so no line starts with a separator and no separator sits alone on a line. Each item a separator follows keeps 2rem at its end, 32px at the default text size, which the separator pulls back into, and is at most the list's width less that room. The separator's width, its end margin and the list's gap together must be at most 2rem, which the default caret meets. The list now sets the end margin of such an item and the start margin of the separator, so a consumer's margin class on those sides no longer applies; space a trail with a gap class on the list. A width class on an item, such as `max-w-40`, still applies and takes the place of the list's width less that room. A trail that fits one line, or that has no separators, keeps its layout.
- 9261d71: A `Breadcrumb` segment too long for a line, such as a file name or a long compound word, now
  breaks inside the trail instead of running past it.
- 1868617: `ButtonGroup.Text`, and `ButtonGroupText` in `@elmeragroup/fuse-effect`, stay on one line in a
  horizontal group, like a one-line Button, so a group wider than its container no longer grows
  several lines tall. Keep the text short, because a long text beside a field takes the field's
  room. Add `whitespace-normal` to let it wrap. In a vertical group the text still wraps.
- ecd071b: A one-line `Button` label wider than the Button's content box now starts at the start padding and
  overflows at the end, in either direction, instead of running past both edges. A label that fits
  the content box stays centered. A label wider than the content box but narrower than the Button,
  which used to stay centered inside it, now keeps its start at the start padding and runs past the
  end edge, so give such a Button a width that fits its label. Browsers without safe alignment, below
  Chrome 115 and Safari 17.6, center the label as before.
- 8dffbd5: A `Calendar`, a `RangeCalendar` and the calendar in a `DatePicker` or `DateRangePicker` popup now fit a phone screen at large text sizes. Each day and weekday column is at most a seventh of the window, less the calendar's padding and border and the room a popup keeps from the screen's edge, so all seven columns stay on screen without scrolling sideways. Each day stays at least 24px wide. When the next-month button no longer fits beside the month heading, it moves to a line of its own. At default text sizes the calendar keeps its size and layout.

  The cap reads the window, not the calendar's parent, so it holds only for a calendar that spans the screen edge to edge, as a picker's popup does. A `Calendar` or `RangeCalendar` placed inside a page gutter at 200% text still runs past the gutter, and the page scrolls sideways.

- 51fd4f2: A controlled `Calendar` or `RangeCalendar` shows the value its parent sets with `flushSync` in `onVisibleRangeChange`. Before, the calendar changed months but showed no selection. The calendars in the date pickers do the same.
- 6cd6740: `Calendar`, `RangeCalendar` and the date pickers leave focus where the user put it. When a keyboard move to another month disabled the days or waited for them to load, the calendar took focus back once they were ready, even from a text field the user had started typing in.
- 73698c2: A calendar inside a `Suspense` boundary keeps keyboard focus when a key pages to a month that suspends. Once the month shows, focus is on the day the key moved to. Before, focus stayed on the page body. `RangeCalendar` and the calendars in the date pickers do the same.
- f95ee2b: Side-by-side cards in a flex row, or in a grid whose columns keep an automatic minimum such as `1fr`, now leave room for a one-line `Button` in `Card.Footer`. A neighboring card could cover the button and take its click. In a column with a zero minimum, such as the ones Tailwind's `grid-cols-*` utilities make, pass `wrap` to the button.
- 3ded4cc: A word wider than a vertical `Card`, such as a URL or an ID, now breaks inside `Card.Header`, `Card.Content`, `Card.Footer`, `Card.Section` and `Card.SectionButton`. A component nested in the content, the footer or a section, such as an `Item`, keeps its words whole unless one is wider than its line. In a `min-content` grid track, an unbroken word in a nested element, such as a `p`, can still widen the card. As a grid or flex item, a card can now shrink below its content's width, so add `min-w-min` to a card that holds content of a fixed width, such as a canvas in `Card.Content`. `Card.Action` stays inside the card beside a long title, and moves to its own row after the text when the header's content width is under `16rem`. A `Card.Action` with the `hidden` attribute takes no column in the header, and one inside another element of the header keeps its place there. One that a class hides still makes the header two columns, so the part after the title moves into the action's column. Below `16rem` each header part then takes its own row. `Card.Footer` wraps its items onto more rows when they do not fit on one. A `Card.SectionMedia` takes at most 40% of the section unless its content has a wider minimum width. An image or a video in it narrows, and keeps its aspect ratio when it has a `width` attribute. A `Card.SectionMedia` with the `hidden` attribute takes no column. One that a class hides leaves the whole row to the content when the content is one element, the section's last child. One with `hidden="until-found"` keeps the gap after it.
- 7a313b1: A `Carousel` keeps rotating after the app declines one automatic step. Before, an app that kept its `index` when the page change came with the reason `"autoplay"` never got another one, while the rotation control still offered to stop it. The carousel now asks again after each delay.
- 6b423a1: A `Carousel` on a busy page stays on the slide the user asked for. Quick presses in both directions used to leave it on another slide at times, and it reported a slide the user never chose.
- 58a6458: On a Mac, a controlled `Carousel` still returns to its page after a shortcut with Command in a slide, such as Command+V in a field. It used to stay on a slide the app had refused.
- 1db4223: A Carousel's Previous button, indicators and Next button stay on one row when the row is too narrow for every dot, such as ten slides in a 320px pane. The indicators used to move to a row of their own, which put Previous, the dots and Next on three rows. They now take the room between the buttons and wrap their dots onto more rows there. A Carousel whose dots fit keeps its centered row.
- d8f9f8a: A carousel with no slides disables Previous and Next once it has measured its viewport, whatever its page. Next used to stay enabled, and each press asked for a page past the last one, through `onIndexChange` in React and `RequestedIndex` in Effect. Previous stayed enabled on a page past the first. In React this also holds while a Suspense boundary in the viewport that showed its slides suspends again. The server's HTML shows Next enabled.
- f2881a9: Tab no longer reaches a `Carousel` slide that has scrolled out of view after the button that had focus in it was removed, such as an Add button that becomes "Added". Before, the next Tab could land in that slide and scroll the carousel back to it.
- 083b8d0: A `Carousel` that the user stopped, or that keyboard focus stopped, stays stopped when an `Activity` or a Suspense boundary hides it and shows it again. Before, its rotation started again by itself. Rotation that the user started with the control also keeps running.
- 2c3daf7: An area's `gradient` look now fades from each end of the value axis to clear at the zero line. `gradient-reverse` is strongest on the zero line and clear at each end. A negative `gradient` area used to be strongest at 0 and clear at the axis minimum. It is now strongest at the axis minimum and clear at 0. In a chart whose value axis also goes below 0, a positive `gradient` area now clears at 0 instead of at the plot's bottom. In a chart whose value axis does not go below 0, an area looks as before.
- 69ab48f: A bar, line or area chart keeps the series under a resting pointer when the order of `config` changes. A second click in place used to select another series instead of clearing the selection.
- e291047: A chart lets go of its pinned tooltip when its data empties, such as while the next period loads. In React, the pin used to stay with no tooltip to show it, so no hover opened one after the data came back. The polar charts of `fuse-effect` used to open the old tooltip again over the new data. A pie whose values are all 0 kept its tooltip open over the empty chart, in both packages, and still showed it once the values came back. Values that are all null now also let go of the tooltip in radial, radar and clock charts. A default item still comes back with its data in the polar charts.
- 9cdcb45: A chart draws its active dot and a clock's hand again after `<Activity>` or Suspense hid the chart. They used to stay away when the reader came back to the reading it had left, while the tooltip opened.
- 85a461b: A chart stops highlighting a series when the legend toggle the user hovers or focuses leaves the page, such as when a press on it drills down to other series or new data drops its category. The other series used to stay dimmed after the pointer had moved away. In React, the highlight also follows its series when `config` changes order.
- 7592335: In bar, line, area and scatter charts, on an axis with `tick="dot"` too, an x tick label wider than its axis now ends in an ellipsis inside the axis instead of running past the chart. On LiveLineChart's time axis such a label ends in an ellipsis at the axis's width. Under horizontal bars the category column takes at most 40% of the chart, and longer category labels end in an ellipsis, so the bars and the value axis keep the rest. Outside LiveLineChart, a chart tooltip is never wider than the viewport less 8 px on each side, so it no longer runs off screen or scrolls the page sideways. Its labels wrap at spaces inside it, and a row too wide for the tooltip moves its value under its series name. Every chart table's header cells wrap at spaces, so a phone shows the first values without scrolling sideways. In Fuse for React, a `Chart.TableColumn` header that must stay on one line takes `whitespace-nowrap!` in `className`. The table and tooltip still print every label in full.
- 93490fa: A pie's outside labels no longer run over the dial, the legend, each other's leaders or past the chart when many small slices sit together, and leaders no longer cross. Labels on one side stay within the dial's height and the room above and below it. When labels do not fit, those of the smallest slices hide first, and a label taller than the room beside the dial hides, as does one that cannot stay within the chart's width. Crowded labels hide without fading, including while the slices sweep in, and their values stay in the tooltip, legend and table. A label whose box would reach into the dial moves out along its row until it clears the dial. When a label moves far from its slice's angle, or another label's leader would pass through it, it sits in a column past the rim, and its leader follows the rim round to it. A label near 12 or 6 o'clock that moves to the column asks for more room beside the dial than before, so a pie whose small slices bunch there can draw a smaller dial.
- a11e96b: Pressing a chart point whose tooltip was dismissed opens it for good. The point's tooltip could stay closed under the pointer after the pin was released, as when Tab moved focus off the chart.
- b48215d: Pie, radar and clock charts keep their outside labels inside the chart. A gauge's outside ruler makes room for long numbers. The gutter beside the dial grows to fit the widest pie label, radar spoke label or outside ruler number. It takes at most 28% of the chart's width on each side. A pie or radar label that is still too wide wraps, breaking a word only when it cannot fit. A pie label keeps its value and share on one line. The gutter above and below a radar grows by a line for each line a wrapped label takes. While a pie's or radar's outside labels need more room than the default gutter, a legend or legend toggle group placed at the start or end moves under the dial. A toggle group at the top or bottom then wraps its toggles onto more rows instead of widening the chart. A clock's value label stays inside a chart without a side legend. Where the label is wider than the space beside the dial, it slides in over the dial and may cover its marker. A gauge ruler's number hides whole in a chart too narrow to hold it beside the dial, rather than lose its sign or its first digits. A gauge's dial narrows for its ruler only in a chart wide enough to show a number that asks for more room. The ruler then keeps the room its widest number asks for, even where that number hides. A ruler number in a font wider than the gauge's estimate can still run past the chart's edge, as before this change. A pie's labels also no longer all show for one frame before its first slice draws.
- 20cc32b: Scatter and radar charts now step their value domains no finer than their format prints. A scatter chart's x domain steps no finer than Root's `xFormat` and its y domain no finer than `valueFormat`. Without Root's `max`, a radar's radius steps no finer than its first series' `format`. A narrow extent widens by whole steps of the format, so a scatter y extent of 0.2 to 0.9 at whole kWh now spans −1 to 2, and a radar from 0.2 to 0.8 at whole kWh keeps one ring, at 1. Under `max`, a radar's rings keep the steps that fit its radius.

  Each axis now shows only the ticks its format prints without rounding: `ScatterChart.XAxis`, `ScatterChart.YAxis` and `RadarChart.RadiusAxis` in React, and `scatter.xAxis`, `scatter.yAxis` and `radar.radiusAxis` in Effect UI. A scatter x axis that prints whole degrees over a Root that prints tenths now shows 1, 2, 3, 4, 5, 6 and 7 instead of 1, 2, 2, 3, 3 and on. A radar with a `max` of 0.5 and whole-number values labeled its rings 0, 0, 0, 0, 0 and 1, and now shows no ring value. A format coarser than the default can leave a narrow axis with one label or none, and so can a radar `max` whose rings fall between the values the format prints.

- aef4017: A chart's `LegendToggleGroup` with `side="start"` or `side="end"` is now a vertical toggle group. Its toggles stack in a column beside the plot, as a side `Legend` does, and ArrowDown and ArrowUp move between them. They ran in one row before, which ArrowLeft and ArrowRight stepped. Where a pie or radar chart's outside labels move a side group under the dial, it stays a centered column there, one toggle per line, so each toggle adds a line to the chart's height. The row it replaces wrapped several toggles onto a line, so a long legend now makes the chart taller there.
- 839d4d0: The pill of `Chart.SlotLabel` in React and `chart.slotLabel` in Effect UI no longer scrolls the page sideways. On a narrow bar, line or area chart, or at a large text size, the pill could reach past the chart and scroll the page. The pill now stays within the plot and the value axis beside it. A label that fits the plot shows whole, in the same place as before. A wider label starts at the plot's left edge and shows whole where a value axis right of the plot leaves room. That axis is a `Chart.YAxis` with `side="end"` in React, a `chart.yAxis({ side: "end" })` in Effect UI, or a start-side value axis in a right-to-left chart. A label wider than that room is cut at the room's right edge. Below Chrome 120 a label wider than the plot is always cut at the plot's right edge.
- 1740447: The page buttons under a chart's table keep keyboard focus on the first and the last page. Focus used to fall to the page when a press reached either end and disabled the button. A disabled page button now stays in the tab order with `aria-disabled`, as DataTable's page buttons do.
- 81595f5: Bar, line, area, clock and live line charts now space value ticks to match the series format's fraction digits. A live line chart with a single price of −0.5 øre/kWh now shows neighboring ticks at −0.6 and −0.4 instead of repeating −0.5.
- 84feefb: A vertical cartesian chart whose open tooltip rests over its marks, as under the default `anchor`, no longer throws when its plot shows at no width or height. That happens under a `scaleX(0)` transform on a collapsing pane. It also happens when the drawn plot lags a layout that shrank, as in the 1 × 1 viewport a full-page screenshot can pass through. While the plot has no size, the popup waits above it, as under `anchor="top"`. It returns to its place at the tooltip's next measure, such as a step, a scroll or a resize.
- d7d57d3: A pinned chart tooltip stays open when you press it, so you can select and copy its text.
- bdfe879: A chart's tooltip closes when the touch that opened it turns into a page scroll or a pinch. It used to stay open over the page after the finger lifted. A pinned tooltip stays.
- c69a62f: A chart's or live line chart's YAxis whose `format` prints coarser steps than its series now widens the value domain so at least two of its ticks print. A line chart with `yBaseline="none"` over a flat −0.5 øre/kWh price and an axis in whole øre now labels −2, −1, 0 and 1 øre/kWh instead of printing no tick.
- 2c76b86: `Checkbox`, `CheckboxItem`, `CheckboxCard`, `Switch` and the radios of a `RadioGroup` with a `name` keep a choice made by clicking their label in a server-rendered page before React hydrates it, and report it to their change handler once. They used to go back to the state the server rendered.
- 116886a: A `CheckboxCard` stays inside a narrow column, such as a vertical `CheckboxGroup`. A title or description word wider than the card breaks inside it, and tags wrap onto more lines. `rightContent` moves below the label when it does not fit beside the label's longest word.
- 1f750dd: A `DataTable.ResizeHandle` no longer stays in its resizing state after an `Activity` hides the table during a drag and shows it again.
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
- 6af1eb5: A held Enter in `Command` now runs only the row its first press chose. When that press opened a page or the dialog, the key's repeats ran the first row there, once per repeat, so a command the user never chose could run. In `fuse-effect`, a consumer's `keydown` handler no longer gets the repeats of an Enter held in `Command`'s input.
- b06dff1: A `Command` key hint too wide for the footer now moves its label to a line under its key caps,
  where the label wraps across the footer's width. Before, the label wrapped beside the caps, in the
  width they left, which at 200% text was a narrow column.
- 9c10145: A single `Command.Page` whose `id` changes now starts each page with an empty search and its list at the top. Before, the text typed on one page stayed and filtered the next.
- c9b4c4c: `Command.Input` no longer takes focus back when React's `Activity` or a `Suspense` boundary shows a palette page again. The input takes focus once, when its page comes on top.
- cfae3a0: A `Command` shortcut wider than its row, such as four keys at 200% text, now wraps its keys onto
  more lines at the row's end instead of running past the row.
- d0ce10c: A virtual `Command` list stays where the user scrolled it when `items` changes to the same rows as fresh objects, as after a background refetch. A query that moves the highlight still scrolls the list to it. Other rows under the same query no longer send the list to the top.
- 7498c86: An option chip in `DataTableFilter` now keeps its "+N" count of further values whole after its labels. The labels truncate instead, so a chip with 200 values never reads as one with 2. A number or date chip shows its whole summary, both bounds of a range included, and the strip scrolls sideways to reach it. An option, text or boolean value segment still caps at 14rem, its padding and icons included. A long field name truncates, so the operator starts in view in a narrow bar and the strip scrolls to the value and Remove. The field's icon and name cap at half the bar or 12rem, whichever is wider, padding included. The chip's accessible name keeps the whole name. In Fuse for React, a width class on a number or date `DataTableFilter.Value` takes `!`, such as `max-w-40!`.
- 6725d96: The rows of the `DataTableFilter` add menu, its value submenus and the value popover's option list now show a long label whole. A field row, a value row and a quick-search row wrap their label onto more lines instead of cutting it short, so values that differ only at their end, such as "kostnadssted 4010" and "kostnadssted 4020", can be told apart. A quick-search row keeps the field's name and "›" before the value. The menu keeps its width. A row's check, icon, count, dot, caret and switch stay whole on the label's first line. A row on one line looks as it did before when each of these parts is no taller than a line of text, as the documented 16px icons are. A taller part, such as a 24px icon, centers on the label's first line too, so it now sits nearer the row's top than its middle.
- 59882cc: In a `DataTable` row, a number or currency cell that is its table cell's direct child now ends the cell's content on its column's end edge, so a column's amounts line up. A sort button's label now starts on its column's text at both densities, with its focus ring inside the cell. The sort button now rounds as a compact toolbar button instead of with Button's corner. That is the theme's radius in a neutral theme and `rounded-md` capped at 10px in a branded one. The pager's page status now takes the label type of the "Rows per page" label beside it, 14px dense and 16px comfortable at a 16px root.
- 889b3dd: `DataTable.Pagination` now shows the last page when a known total shrinks below the table's page index. It used to read "Page 6 of 2", with Last disabled and Previous going to page 5. Now it reads "Page 2 of 2", Previous goes to page 1, and Last moves the table to page 2. `formatStatus` gets the last page too. The pagination never moves the page index on its own.
- 2ec19c1: `DataTable` now formats page numbers, page counts, and rows-per-page choices in the table's locale. For example, an English pager reads "Page 1,284 of 12,840" and offers "1,000" rows per page.
- aa01e0f: A sized `DataTable` column now grows with the root font size. The numbers in `size`, `minSize`, `maxSize` and `columnSizing` are px at a 16px root, and the table renders them in rem, so at any other root every sized column and saved width scales with it. At 200% text a column with a `size` of 96 renders 192px wide, and its header no longer cuts to "T…". At a 16px root every column keeps its width. A resize saves widths at a 16px root, so a 50px drag at a 32px root adds 25 to the saved width. The resize handle's step and its `aria-valuenow` and `aria-valuetext` are px at a 16px root too, so at a 32px root an arrow key moves a column 20px and a 96 column announces 96 pixels. An app that saves a width it measured on the page divides it by the root font size over 16 first. Write a length drawn from React's `getSize()` or `getStart()`, or Effect's `ColumnView.size`, in rem, divided by 16, such as `6rem` for 96, so it lines up with the columns.
- c25e650: `selectColumn` draws no select-all checkbox in a table whose selection holds one row, set by `enableMultiRowSelection: false` or by the Effect `DataTable`'s `rowSelection.multi: false`. Pressing it selected only the page's last row. The header keeps an accessible name, a visually hidden "Selection" in the table's language. Leave `DataTable.SelectAll`, or the Effect `selectAll` part, out of such a table when you write the column yourself.
- 3dd8ee2: Typing in a server-rendered `DateField`, `DatePicker`, `DateRangePicker` or `DateInput` before React hydrates it no longer discards the page's tree and the text in its other inputs. The segments take focus from the first paint and take typing once hydrated. A digit typed before that is not kept.
- fe4fbe7: The date and time segments of `DateField`, `DatePicker`, `DateRangePicker` and `DateInput` read text that arrives in one input event, such as from dictation, as one number. An inserted "2026" became the year 0002 before. `onChange` and `onValueChange` report the final value once.
- ef2a700: `DateField`, `DatePickerField`, `DateRangePickerField` and `DateInput.Root` drop a shown error once a changed `minValue`, `maxValue`, `isDateUnavailable` or required state makes the value valid. Before, the field stayed invalid until the user edited it, even after the form had submitted.
- dc7afc1: A calendar that is disabled while a day has focus gives focus back to that day once it is enabled again, and the page keeps its scroll position. A press outside the calendar, or focus moving to something else, while it is disabled gives that up. Before, focus stayed on the page body, for example after an app disabled an open `DatePicker` while it saved the picked day. This covers `Calendar`, `RangeCalendar` and both date pickers. The `fuse-effect` docs record that its calendars do not do this.
- 8973c21: `DatePicker` and `DateRangePicker` no longer return focus to an old segment after the app ignored an open request. When the app later opens the popup with its own button, closing it no longer moves focus to the segment that asked before.
- bf98f2f: The `value` documentation of `DatePicker.Presets` says how to clear a preset key the app controls. Clear it when `details.reason` is not `"preset-press"`, or a double-click on a preset with a `dateValue` leaves it unchecked. In `DatePickerField` and `DateRangePickerField`, whose `onChange` takes no details, leave `value` out and the pane clears its own key.
- a29cb3f: `DatePicker.Presets` and `DateRangePicker.Presets` that own their value keep the checked preset when the popup closes and opens again. They used to check `defaultValue` again each time, also after a day was picked or typed. With several panes in one picker, a pressed preset now unchecks the one in another pane.
- b94ea9c: In a responsive `DescriptionList`, long terms now wrap within their column without overlapping the details.
- 3729418: In `Dialog` and `AlertDialog`, long action labels no longer push other text outside the popup. `AlertDialog` and React's `Dialog.Footer` wrap actions onto new lines when they don't fit.
- 2fb4a4d: Several components no longer react to an event as if a pending transition had already changed their props. This happened when React had started to render the transition and it was still waiting, or was dropped. `ConfirmButton` could stay armed after Escape or blur, so the next press confirmed. `SkeletonReveal` could mount its content over and over, which lost typed text, and never call `onReveal`. A form reset could empty a `PhoneNumberField` that has a `defaultValue`. `FileUpload` could keep its drop highlight, `Command` could move focus back to its input, and a chart point losing focus could take another point's name.
- b6b3faf: On narrow screens, long labels now wrap inside `DropdownMenu` popups and submenus without pushing
  shortcuts or checkmarks off screen.
- 42423c1: Tall `DropdownMenu` submenus now scroll so you can reach the last item without scrolling the page.
- 8a79e5d: An Emoji face keeps its width in a flex row. Text that wraps beside it used to squeeze a `size-8` face to about 11px. A face with no size class and no `width` or `height` attribute is now `1em` square, the size of the text around it, where it used to fill its container. A consumer's `size-*`, `w-*` or `shrink` class still wins, and a `width` or `height` attribute still sizes the face.
- 6787455: An `Empty`'s title and description stay inside it. A word wider than the Empty, such as a search term or a URL, breaks inside it and stays centered, where it used to run past both edges and lose its start off-screen.
- 35612e5: Long radio labels wrap inside their row, and a `Field.Set` stays inside its container instead of growing to fit its widest child. Radios, checkboxes and switches sit on the first line of a wrapped label. In a horizontal field, a one-line label and its checkbox, switch or radio now sit at the top of a row that a taller part, such as a button, makes taller. An error or description placed directly in `Field.Root` takes a full line below the label and the control, and the label and the control may then take a line each. A text control sized with a width class, such as `className="w-10"`, keeps that width beside such a message. One sized with a breakpoint class, an inline style or the app's own CSS grows to fill the line unless a `max-width` caps it.
- c0989a0: A `FileUpload.Description` inside a `FileUpload.Dropzone` now moves below the trigger when the
  zone is too narrow for both, and a file name with no spaces breaks inside the zone's border.

  A Description directly in the Dropzone now grows only up to its text's width, so one given `flex-1`
  or `grow` to push the trigger to the zone's end also needs `max-w-none`. A Description inside an
  element of the consumer's own can now move below the trigger; give that element
  `min-w-0 grow basis-40 max-w-max` to keep it beside the trigger while it fits.

- 41112dd: `FileUpload.Dropzone` now clears its drop highlight when a drag leaves content that became another element during the drag, such as a hint that reads `useFileUpload().state.dragging`. Before, the highlight stayed after the drag ended.
- abb9191: A `DataTableFilter` multi-option filter keeps "includes all of" and "excludes all of" when a user unticks a value and ticks it again in the same open list. The filter used to come back as "includes any of" or "excludes any of". This also holds for Select all. A filter with one value still reads "includes" or "excludes", and once the list closes, the next value makes it "any of" as before.
- 52a6eb0: `DataTableFilter`'s add menu and value popover move to another `DataTableFilter.Bar` when the bar they opened from unmounts, such as a phone bar that replaces a desktop bar on resize. They jumped to the corner of the page, and focus was lost when they closed.
- 3205abf: In forced-colors mode, a focused `DataTableFilter` chip segment's outline shows whole. It drew 2px out from the segment, and the chip strip, which scrolls, cut 1px off its top and bottom and more at the strip's ends. The outline now sits at the segment's edge, as a `NavigationMenu` bar item's does.
- c243f83: `DataTableFilter` opens a field's editor, with focus in it, when an app calls `actions.close()` and then `actions.edit()` in the same tick. The add menu stayed closed if code had opened it, and the value popover opened without focus in its editor.
- 8e20dc3: The last call wins when an app calls `DataTableFilter`'s `edit()`, `close()` and `clear()` actions, also in one tick. `edit()` for a field without a chip closes an open value popover. It used to leave both the popover and the add menu open. `edit()` for a field without a chip and then for one with a chip in the same tick opens the second editor. It used to open nothing and ignore later calls. `close()` or `clear()` right after `edit()` leaves nothing behind. It used to make a chip's Remove leave the chip in the bar, or the next press on the Trigger open the earlier field's editor.
- 3bc3cad: `DataTableFilter` closes a filter's value popover when the app removes that filter, also after the user cleared the filter in the popover and the app restored it. The popover stayed open on an empty chip. In React it also stayed open whenever the app removed a filter whose popover was open. Focus in the popover now moves to the neighboring chip, or to the Trigger when no chip is left. In Effect it was lost.
- 3d9aae4: `DataTableFilter`'s text, number and date editors keep what the user typed when the app applies the previous filter late, as an app does that filters in a transition or from the URL. The late filter used to replace the newer text or number. A filter that comes from elsewhere still replaces it.
- 0b9e3bf: `DataTableFilter`'s open value lists show options that arrive while they are open, after the rows the list opened with. A list opened before its options loaded used to say "No matching values." until it closed and opened again, while Select all already picked the new options.
- daec6be: `DataTableFilter`'s value popover stays open when the user unticks a filter's last values quickly and the app applies filters late, as an app does that filters in a transition or from the URL. It used to close once the late filters landed, and focus moved to the next chip.
- 6f30938: `DataTableFilter.Content` keeps a `width` or `height` set through `style`. The add menu used to drop it and return to its own size once the user opened a field's editor.
- 504c19d: When a `DataTableFilter.Root` holds two `DataTableFilter.Bar`s, one can now unmount without breaking the other. Before, `actions.edit` stopped opening a chip's editor and Clear lost focus. With both on screen, each Trigger now opens the menu below itself and gets focus back when the menu closes.
- e0996eb: `actions.remove` and `actions.edit` from `useDataTableFilter` now work from a callback made before the filter was applied, such as a toast's Undo. Before, `remove` and an option field's `edit` did nothing, and `edit` on a text, number or date field opened the add menu instead of the chip's editor.
- 20dc088: `DataTableFilter`'s value popover opens under the pressed chip when a second `DataTableFilter.Bar` shows the same filter. It opened under the same chip in the bar that mounted last.
- 52093be: `ForceColorScheme` now ends its force while React's `Activity` hides it, and starts it again when the boundary shows. Before, the scheme of a page that a router keeps hidden, such as Next.js with `cacheComponents`, stayed on the next page.
- faf55f9: A word wider than its part, such as an ID or a URL, now breaks inside `Frame.Panel`, `Frame.Title`, `Frame.Description` and `Frame.Footer` in every layout. A component nested in a panel or the footer, such as an `Item`, keeps its words whole unless one is wider than its line. In a `min-content` grid track, an unbroken word in a nested element, such as a `p`, can still widen the Frame. As a grid or flex item, a Frame, or a `Frame.Panel` outside one, can now shrink below its content's width, so add `min-w-min` to the one that holds content of a fixed width, such as a canvas or a chart.
- b805d2c: A gauge's inside ruler hides labels that would overlap each other or the center value, or run past either side of the figure. Every tick mark stays visible.
- 79a7934: Keep the chips of `Combobox.ChipsInput` and the open page of a `Command` when a held Backspace clears
  the text. Removing a chip or going back a page now takes a fresh press of Backspace.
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
- 485f428: An open overlay with `container={ref}` shows in the ref's element even when that element mounts after the overlay, such as a panel that shows once its data has loaded. When another element replaces it, the overlay moves there, except an open `Select`, which closes. A `Popover`, `Dialog` or `Toast.Viewport` used to stay missing until something rendered it again, and a `Dialog` still stopped the page from scrolling. This also holds when the element is server HTML that hydrates later, sits in an `Activity` that shows later, or was hidden by a Suspense boundary.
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

- d9a1ec9: A Link's marked icon now scrolls with its text right to left too, in a scroll area such as a Sheet body or Sidebar content. It used to stay where it first drew while the text scrolled away. A left-to-right link whose parent is right to left keeps its earlier placement, so give its scroll container `relative`.
- 6821e4a: `ListDetail` keeps its pane, and a draft typed in it, while an ancestor hides it with CSS, such as a closed tab that stays mounted. It used to change to the Sheet layout, which remounted the detail, and with focus in the pane it also opened the Sheet over the page. A `ListDetail` that shows again in a narrower space changes layout then.
- 709640e: `LiveLineChart` no longer opens its crosshair and tooltip by itself when readings return to an empty feed. If the pointer was on the plot when `data` became empty, the chart kept the pointer's place, even after the pointer had left. The readout now opens on the pointer's next move over the plot.
- b6662e8: A live line chart's `Table`, `Badge` and `YAxis` hydrate without an error when their code loads after the feed has moved on. React threw the server's HTML away and drew the part again, so the table's button lost the focus.
- ad69b73: `LiveLineChart`'s table and description now keep up with the feed while the plot is scrolled out of view. Before, they stopped at the last reading the plot had drawn until the plot came back. The plot still runs no animation while it is out of view.
- 9051b59: `LiveLineChart` keeps a keyboard user's place when they switch to another window and back. Before, the return moved them to the latest reading.
- facc317: `LiveLineChart` keeps a plot of 96 px, or half of a narrower chart, when large text or a long value leaves too little room for the badge beside it. The badge then covers the plot from its right end, up to the plot's full width. It wraps at a space in the value but never inside its number, and it paints over the line, the area and the live dot in any part order. When the window stands still, as it does while the chart is paused or under reduced motion, a time axis with no room for a label at its interval shows one label at a finer interval if one fits.
- 2e18554: `LiveLineChart`'s badge column and value axis column keep the widest label's width when a render
  passes the same format with its options in another order.
- 2fb5253: A `LiveLineChart` tooltip wider than its plot, such as at 200% text on a phone, moves past the plot's edges to stay 8px inside the viewport, so hovering the plot no longer makes the page scroll sideways. A tooltip that fits the plot keeps its place, and its numbers and rows keep their size.
- 0262742: A label the consumer wraps in an element inside an `Autocomplete`, `Combobox` or `Command` row,
  such as a `<span>` around an email address, now wraps inside the row instead of running past it.
  The rule reaches every direct child element without a `data-slot`, so a trailing id, count or price
  in its own element also wraps when the row is narrow. Give a part that must stay whole `shrink-0`.
  `PhoneNumberField` keeps each country's dial code on one line.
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
- 6c0f9b5: The docs of the tour's `end` event now say that a run started with `startStep`, or with `Start` and
  `mode: "step"` in Effect, always reports a `null` status, even when `dismiss` or a finished task
  ended the run and gave the tour a status.
- be7adbf: Pagination links now widen to fit long page numbers such as 1,284 and 99999, so adjacent numbers stay separate.
- b87544e: `PhoneNumberField` highlights the selected country when the app opens the country picker from an effect, such as an onboarding step that clicks its trigger. The picker could highlight another country, and Enter then picked it and cleared the number.
- f4684d8: The tooltip of a pie, radial, radar or clock chart shows once its content has loaded when a Suspense boundary around it suspends while it opens. It stayed invisible until it closed.
- 27f2dfd: A `Popover`, a `PopoverInfoButton` or a date picker popup taller than the room on its side now
  stops at that room and scrolls its content, instead of growing the page. A `max-h-*` class on a
  `Popover` or date picker popup replaces the cap; `PopoverInfoButton` takes no popup class. Such a
  popup taller than the room above and below its trigger opens beside it, unless
  `collisionAvoidance` keeps its side. Content wider than the popup that cannot narrow, such as a
  table, now scrolls the popup sideways instead of running past its edge. Hold it in an element with
  `overflow-x-auto` to scroll it alone. The popup is `relative` in both renderers, so an `absolute`
  element in it, such as an `sr-only` span, scrolls with it. The scroll cuts a child's shadow, ring
  or outline that lies past the popup's box; add `overflow-visible` to a popup that never needs to
  scroll to keep it. A part in the popup keeps its own height under the cap, and the parts of a popup
  made `flex-row` shrink as in any row. A part that scrolls on its own in a popup with a `max-h-*` class, such as one with `min-h-0 overflow-y-auto`, now keeps its full height too, so the whole popup scrolls. Give that part `shrink`, or `flex-shrink: 1` in your own CSS, to scroll it alone as before. A direction class under a breakpoint, such as `sm:flex-row`,
  keeps the parts of that row from shrinking, so such a popup takes `*:shrink` under the same
  breakpoint, such as `sm:*:shrink`, beside it. The arrow is drawn beside the popup, so the scroll never
  clips it, and carries `data-slot="popover-arrow"`. In Effect UI, a control that takes focus as the
  popup opens scrolls into view once the popup has its cap. A consumer who composes the parts draws
  `parts.arrow` beside `parts.popup` to get the cap; a popup that holds its arrow keeps its earlier
  box, with no cap and the arrow on its edge.
- cb29221: A radar or clock chart keeps the highlighted or focused series when the order of `config` changes. The highlight used to move to another series, and Enter or a second click could select that series instead of clearing the selection.
- 175746f: `RangeCalendar` and `DateRangePicker` report a chosen range once when the change handler moves focus out of the calendar, such as to the next field. They used to report the same range again with the reason `"focus-out"`.
- 3b82e98: `RangeCalendar` and the calendar in `DateRangePicker` keep the day the keyboard moved to when a month changes under a resting mouse pointer. In Safari, paging by keyboard moved the open range's end to the day under the pointer, and leaving the calendar then reported that end. The Effect calendars showed the wrong end until the next key, in Chrome as well. The range follows the pointer again once it moves. A handler that called `preventBaseUIHandler()` in a day's `onPointerEnter` to stop the hover must now call it in `onPointerMove`.
- 18aee34: `DateRangePicker` with a time `granularity` and `shouldCloseOnSelect={false}` reports a half-picked range when the user leaves for a button or field outside. The range takes midnight for an end without a typed time. Before, the inputs showed that range and the form submitted it, but `onValueChange` never ran.
- 0782792: A form reset now reaches fields that React's `Activity` or a Suspense fallback hides. Until now, a reset of a hidden wizard step left the old text in `SearchField`, `NumberField`, `PhoneNumberField`, `Slider` and the date inputs, and the form submitted it. `Checkbox` and `Switch` could stay checked on screen but be missing from the submission.
- f06f5f8: A vertical ScrollArea no longer scrolls sideways. A child wider than the area, such as a wide image or a long unbroken word, used to let a trackpad or a sideways wheel scroll it with no scrollbar to show it. The viewport now clips that child, and the area stays at its start when focus lands on a control past its edge, which used to scroll it sideways with no way back. A viewport composed without a horizontal scrollbar still clips the child, but focus can still move it sideways. A viewport scrolls sideways only beside a horizontal scrollbar, such as a `ScrollArea.Bar`, as in a horizontal area, a two-axis composition or an Attachment group.
- e69f547: `Sheet.Body` and the `ListDetail` pane in the split layout are now Tab stops while their content
  overflows, so a keyboard user can reach them and scroll them with Page Down and the arrow keys, in
  WebKit as well as Chromium. So is the sheet panel's column while it scrolls at a small snap point.
  A focused body or column draws the focus ring inside its edges. A body, column or pane whose
  content fits adds no stop, and the pane still takes focus when the detail opens.
- ce9c302: A Select option with a long label, such as an email address, now wraps inside its row instead of
  running under the check mark and past the popup's edge. A long selected value or placeholder ends in
  an ellipsis in the trigger, and the trigger no longer grows wider than its block container. In a
  flex row beside other controls, add `min-w-0` to the trigger, or to a SelectField's `className`, so
  a long value ends in an ellipsis instead of pushing the row wider.
- 8591c5d: Changing `controlPosition` on a `CheckboxItem`, `RadioItem` or `SelectionItem.Shell` now moves the control and the SubSections. Before, it mounted new ones, which lost the text typed in a SubSection's field and, in React, an uncontrolled check.
- 04d78ad: Horizontal selection cards now wrap onto new rows. Long titles and subsection text stay inside
  each card. `SelectionItem.Actions` moves below the title and description when space runs short,
  so values such as `142 %` stay on one line.
- 235a910: The `Separator` docs say how to draw a horizontal line on each side of a label in a flex row, such as "or continue with": add `data-horizontal:flex-1` to each line. A host on the prebuilt `styles.css` whose own Tailwind build does not import the package's CSS entry adds `data-[orientation=horizontal]:flex-1!` instead. The two lines then share the room the label leaves. Without it, each line takes the full width of the row and squeezes the label.
- 2503a52: A `Sheet` taller than the screen now scrolls, so its title, body and last action stay reachable at any text size. In `ListDetail`, a long detail scrolls inside its pane and inside the sheet it opens in.
- 4c837a0: A `Sheet` panel that takes focus when the keyboard opens it, including `Sidebar`'s phone sheet and `ListDetail`'s phone detail, draws Fuse's focus ring inside its edge in place of the browser's blue outline.
- 3375d6d: Holding ⌘B, or Ctrl+B outside Apple platforms, toggles the `Sidebar` once. Each repeat of the held key used to toggle it again, so it flickered and could end up in either state.
- 0be4a3a: Right to left, `Sidebar.MenuSub` now draws its border line on its start side, the right, and
  mirrors its 1px offset, so the line sits under the parent row's icon as it does left to right.
  Before, the line stayed on the left and the offset kept its left-to-right direction. The offset
  follows the sidebar's own direction, so a left-to-right sidebar in a right-to-left page draws as it
  does left to right. `Sidebar.MenuSubButton` no longer moves itself 1px; the list's padding keeps
  it in place.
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

- 1266661: `Sidebar.Provider` no longer throws away page content that is still loading when React hydrates a server-rendered page on a phone. Until now, a section inside a Suspense boundary went back to its fallback, and text the user had typed in it was lost.
- dae97f1: `SkeletonReveal` keeps an inline `overflow` or `flex` style that the app changes while the reveal animates its height. It used to put the old value back when the animation ended.
- 4b908b5: The `Slider` value text, which React draws with `showValue` and Effect in its `value` part, no
  longer breaks inside a number. Each formatted value is a `<span>` of its own inside the `<output>`,
  and each span but the last ends with the en dash, so a range wraps only between its values.

  A value too wide to sit beside the label moves onto its own line, and a slider still shrinks inside
  a narrow flex row or grid track. A query by the value's whole text, such as Testing Library's
  `getByText("20 – 80")`, no longer finds the `<output>`; read the `<output>`'s `textContent` instead.

- 957a8ed: A Tabs list that fits its room now passes a sideways wheel or swipe to the box that scrolls around it, as a NavigationMenu bar that fits does. Chromium used to hold the scroll in the list, so a wide page or table under the pointer did not move. A list that overflows, or one drawn from the recipe without its watch, still keeps a swipe past its end. The watch marks a Tabs list that fits `data-fits`, as it marks a NavigationMenu bar's list, and marks a bar's list that overflows `data-has-overflow-x`, as it marks a Tabs list.
- 15806d0: Pressing or tapping a tab or a NavigationMenu bar link near the edge of a list that scrolls now opens it. The list used to scroll the pressed item into view as the press focused it, before the pointer came up, so the release landed elsewhere and the click missed. The list now scrolls the item into view after the click. Keyboard focus still scrolls it at once.
- 7cdce46: A `Switch` track now grows with the root font size, and with a Tailwind-source host's `--spacing`,
  as its thumb does, so at a 200% root font size the thumb stays inside the track. At a 16px root
  font size the switch keeps its 32px by 18.4px track, or 24px by 14px at `sm`.
- 7df5690: On wide tables, the `DataTable` empty message is centered in the visible width, and wraps within it, before you scroll sideways.
- 8f263e1: `Tabs.Root` now calls `onValueChange` once for a click on a tab that the app opens late or refuses. Before, the press reported the tab as it took focus, and the click reported it again. A later click on the same tab still reports it.
- ed44727: A tab list drawn with `tabsListVariants()` and no `data-orientation`, outside a Tabs root or in a horizontal one, now draws as a horizontal list: it keeps the control height, or 2px more for a `line` list, which also takes its bottom padding and margin and sets its tabs on its bottom edge. It was as short as its tabs. In a vertical root it still draws as a vertical list.
- 2d2d189: A horizontal `Tabs` list wider than its container now scrolls sideways in its own box. It used to
  run past the container and make the page scroll sideways, as five one-word tabs did in a 320px
  pane. A list that fits keeps its width. The list shows the browser's scrollbar, the pointer path
  to a hidden tab without a sideways wheel. A scrollbar that takes room, as on Windows or with a
  mouse on macOS, adds its height to the list while the list overflows, and the tabs keep theirs.

  The list scrolls where the Root is narrower than its tabs. The Root's least width is zero, so
  stretched across a block, a flex column or a grid track, or as a flex row's item, it stays inside
  its container and the list scrolls there. A flex row's item or grid item that wraps the Root, such
  as a `Card`, needs its own `min-w-0`. A `min-w-*` class on the Root wins over its zero. A Root that
  does not stretch, under `items-start` or `justify-items-start`, is as wide as its tabs. Give it
  `w-full` there.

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

- 44132c2: A Tabs list now drops its overflow mark, `data-has-overflow-x`, when tabs inside a wrapper element leave and the rest fit. A full-width list with its tabs in a `display: contents` element used to keep the mark, and with it `overflow-x: scroll` and, where the scrollbar takes room, an empty scrollbar track.
- 046c4b8: A vertical `line` Tabs list now draws the active tab's line on the tab's end side in both
  directions, toward the panel. Right to left, it used to stay on the right, away from the panel.
- f152770: Text typed into a server-rendered page before React hydrates it now stays. `TextField`, `TextareaField`, `NumberField`, `Input`, `Autocomplete`, `Combobox`, `Command` and `InputGroup.Input` lost it during hydration, or kept it on screen without calling their change handler. Each now calls the handler once with the whole text.
- 7bc4b8f: A URL, path, email or long compound in a `Heading` or `Text` breaks inside the word when it is wider than its box, instead of running past the box. Text whose words fit wraps as before. A `wrap-*` utility or an unlayered `overflow-wrap` declaration on the `Heading` or `Text` replaces this. A class in `@layer components` does not, because Fuse's utilities come in a later layer.

  This applies to a `Heading` or `Text` rendered as `h1` to `h6`, `p`, `div` or `li`. A `Span`, and a `Heading` or `Text` rendered as another element, such as `span`, `strong` or `a`, set no wrap of their own and inherit `overflow-wrap` from the text around them. Inside a `Text`, a word that does not fit breaks. Inside a part that breaks anywhere, such as a RadioGroup option, `Field.Label`, a Dialog title or a DropdownMenu label, it breaks anywhere, so the part still shrinks below the word. A `Timeline.Title` breaks anywhere, as `Timeline.Content` does.

  A block `Heading` or `Text` still holds its longest word in its minimum width, so a parent that sizes to its content does not shrink below that word. Inside such a part, such as `Timeline.Content` or the `Card.Content` of a horizontal Card, set `wrap-anywhere` on the `Heading` or `Text` to let the part shrink. A flex or grid item takes its content's minimum width too, so give an item that must shrink `min-w-0`, and the word breaks at the item's width.

  A `Span` with `truncate` now truncates in running text. It becomes an inline block no wider than its paragraph, so a long one moves to its own line and ends in an ellipsis there. In Chrome and from Safari 17 it clips across only, so accents above the line and a `Link`'s underline below it stay in view at a tight line height. Safari 16 clips it in both directions, so there a tight line height cuts off the accents and the underline. The line can break before the `Span`, so keep brackets and quotes inside it. A `Span` that is a `Link`'s direct child takes the `Link`'s underline, so put a `strong` or other emphasis inside the `Span`, not between the `Link` and the `Span`. When the `Span` and the text around it share a font size, the `Span`'s text sits half the difference between the two line heights below the words beside it: 1px in 16px body text and 5px under a loose line height. A `Span` in a flex row or with `display: block` truncates as before, and a flex item still shrinks.

  `Text`'s `truncate` needs a box of limited width that holds the text inline, such as the default `p`, a flex or grid item or a table cell. A `Text` that is itself a flex or grid container clips its text without an ellipsis. A `Text` rendered as a `span` in running text does not clip, so use `Span` there.

- a3f8195: `Textarea` and `InputGroup.Textarea` without an initial value, and `Toolbar.Input` without `render`, report text typed into a server-rendered page before React hydrates it to `onChange` once. A controlled one used to lose that text, and the others kept it without calling `onChange`. A `Textarea` or `InputGroup.Textarea` with an initial value still goes back to it, unless a `Field.Control` renders it. `Textarea` is now a client component. A server component can still render it.
- 3868b22: `TextareaField` now formats the count and limit in the nearest `LocaleProvider`'s locale and uses
  tabular digits to keep the counter steady while typing. It still counts UTF-16 code units, just
  like the browser's `maxlength`.
- ad46912: A `Textarea`, `TextareaField` or `InputGroup.Textarea` whose value or placeholder holds a long
  unbreakable run, such as a URL or a 60-digit ID, no longer widens its field past a grid or flex form. The text
  still grows the textarea's height.
- 5e735cd: A vertical `Timeline` with an Opposite keeps room for the Content at large text. At 200% text in a 320px list the Content keeps at least 40% of each Item, where it shrank to 40px or less, and long text wraps inside the Opposite, which is 1rem to 7rem wide. A list 320px or wider at 100% text keeps the 7rem Opposite. A list in a parent that sizes to its content, such as an `inline-block` or `w-fit` one, keeps the width it had. In such a list a date such as "12 March 2024" stays on one line beside a one-word Title such as "Delivered", and wraps beside one as short as "Paid". A parent that holds the list narrower than its content, such as a `min-content` one or an `auto` grid track beside wrapping text, narrows the Opposite first, down to 1rem, and the date wraps onto more lines.
- 19c78af: The loading toast of a toast manager's `promise()` now closes when the `error` function throws. It used to spin until someone closed it. The returned promise still rejects with the error the function threw.
- 63a749d: A toast stack now holds still under a mouse that rests on the strip of a shorter toast showing above a taller front toast. In Chromium the stack used to expand and collapse on every frame there, and again after a front toast closed under the mouse. While the stack expands or collapses, a toast now changes its height over the same 0.2 s as its move, so a toast behind the front one keeps covering the mouse. A toast whose text grows or shrinks still takes its new height at once, and under reduced motion both still change at once. A stack at rest draws as before.
- 6ee8d6c: A toast taller than its share of the window, such as one with a long description on a phone at 200% text, now scrolls its text inside the toast, so the expanded stack fits the window and every toast's title and close button stay on screen. The window is shared between the toasts shown now, so a lone toast has all of it, a closing toast keeps its share until it is removed, and a share never falls below a title line and two description lines. Where the shown toasts at that floor are taller than the window, the expanded stack still passes the window's top edge: three tall toasts do so where their 4rem of text each, their padding and the two gaps between them are taller than the window less one gutter. Its text scrolls by touch, wheel or keyboard, and the toast's content is a Tab stop with a focus ring only while it overflows. A toast that fits keeps its size, its swipe and its Tab order, and a swipe exclusion or `tabindex` you set on the content stays. In fuse-effect, a toast's timeout keeps running while a finger scrolls its text, so it can close under the finger.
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

- 2f020bf: `Tour` shows a step as soon as its element starts to fade in, such as one in a `Dialog` that the same press opens. It waited for the step's whole `targetTimeoutMs` before.
- 8453677: `Tour` keeps its popup, spotlight and ring in place when the page hides the shown step's element, as React does with a suspended or inactive tree. They jumped to the top left corner before. In `fuse-effect` the popup also stays in place when the element leaves the page. There it still shows in the corner for one or two frames each time the element hides or leaves.
- fccb998: A tour with one step no longer shows "1 of 1" and a lone dot: `Tour.Progress` and Effect's
  `progress` part draw nothing in any run of one step, as their documentation says, not only in a
  run started with `mode: "step"`. The header keeps the close button at its end when no progress
  precedes it, so a one-step tour and a step-mode run show it in the same corner as a longer tour.
- e358e63: `Tour` keeps a step's title and description on screen while the next step loads, when they came from a `Tour.Target` that left the page. The popup went blank and lost its accessible name before.
- 897dfc1: A Tour popup whose step element leaves it no room on any side, such as an element that fills a phone screen at 200% text, now shifts onto the element and stays on screen, so Close, the title and Next stay reachable. A side has room when it fits the whole popup, or a scrolling popup tall enough to show Close whole; a step with room on a side keeps its placement. A popup given its own `collisionAvoidance` keeps it.
- 49bae98: On small screens, Tour popups scroll, wrap long words, dots and buttons, and keep centered steps in the middle.
  Each step opens at its top, as does a tour restarted while its popup fades out. The popup scrolls to keep the keyboard-focused button in view.
- 6391d74: `Tour` follows the new element when the page replaces the shown step's element, as content that loads again does. The popup, spotlight and ring stayed at the old element's place before, also while the page scrolled. In `fuse-effect` this happened to a plain `data-tour-step` element with no `id` or a new one, and the popup of a replaced `TourTarget` stood in the corner until the page scrolled.
- d2a8994: A completed tour stays `completed` when the user replays it and leaves early with Skip, Close or Escape. It used to become `dismissed`. The end event of such a replay has a `null` status.
- a49eb63: `VerticalTable` with `text="default"` now wraps long words, email addresses and URLs inside their cells instead of running into the next cell.
- 658595f: Long words in `Sheet`, `ListDetail`, `Dialog` and `AlertDialog` titles now wrap inside the panel.
  Titles leave room for a close button only when it sits in their own panel's top-right corner.
- e78b7f9: The DataTable pager wraps long page counts so the full status stays visible when you enlarge text on a narrow screen.
