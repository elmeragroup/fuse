---
"@elmeragroup/fuse": major
---

Initial release of Fuse, the Elmera Group React component library.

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
