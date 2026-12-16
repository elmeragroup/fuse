# Fuse

`@elmeragroup/fuse` is the Elmera Group component library: whitelabel React components for the energy brands and corporate Elmera. One package, 24 theme permutations, ESM-only.

## Tailwind v4

Requires Tailwind CSS 4.1 or newer. Published code is not scanned by a consumer Tailwind pipeline unless you point `@source` at the **installed package root** (there is no nested `dist/` folder after install):

```css
@import "tailwindcss";
@import "@elmeragroup/fuse/css";
@import "@elmeragroup/fuse/themes.css";
@source "../node_modules/@elmeragroup/fuse";
```

Adjust the `@source` path only when the stylesheet is not one directory below the app root.

### Fonts

Fuse sets body text in `--font-sans` and headings in `--font-heading`, and loads no font files. Both default to the system font stack, in the `theme` layer. Load your fonts and set both variables in your own CSS, without `!important`:

```css
:root {
  --font-sans: "Inter", ui-sans-serif, system-ui, sans-serif;
  --font-heading: var(--font-sans);
}
```

The Fonts page in the docs handbook has the recipes for Next.js, `@fontsource` and `@font-face`.

### What `fuse/css` changes in your theme

`@elmeragroup/fuse/css` is not only the components' variants and control metrics. Importing it into a Tailwind build also changes these parts of the host theme, whether or not `themes.css` is imported:

- **Role and primitive colors.** Its `@theme inline` block maps every role token (`--color-primary` → `var(--primary)` and so on) and remaps Tailwind's `neutral-50` to `neutral-950` palette onto `--neutral-*`. `bg-neutral-200` reads `--neutral-200`, which `themes.css` defines or your own CSS can. When that variable is missing, it uses Tailwind's default color. The same holds for every neutral step.
- **Radius scale.** `rounded-xs` to `rounded-xl` become whole `--radius-step` multiples from `--radius` instead of Tailwind's fixed rems. The step falls back to `0px`, so with your own `--radius` and no `themes.css` every rung is that one radius; `--radius` itself has no fallback. Button rounds with `--radius-button`, which `themes.css` sets per theme; define it (`--radius-button: var(--radius)`) when you skip `themes.css`. Field boxes round with `--radius` until `--radius-step` is `2px`, and then with `--radius-field`, which `themes.css` aliases to `var(--radius)` on each theme element.
- **State variants.** It declares `data-open`, `data-closed`, `data-checked`, `data-unchecked`, `data-selected`, `data-disabled`, `data-active`, `data-horizontal` and `data-vertical` as static variants, wrapped in `:where()`. They replace Tailwind's functional `data-*` variants of the same name in your own classes too. Other `data-*` names are untouched. These nine names and their selectors stay as they are through 1.x.
  - Their specificity drops to one class, so a plain `hover:` rule beats a `data-selected:` rule.
  - `data-open:` and the like also match Radix-style `data-state` values. `data-selected:` matches a present `data-selected` that is not `"false"`, like `data-checked:` and `data-active:`, so it also matches the bare attribute Base UI writes.
  - With the prebuilt `styles.css` and a separate Tailwind build that does not import `fuse/css`, use `data-[orientation=vertical]:` and `data-[orientation=horizontal]:`, because no Fuse part carries a `data-vertical` attribute for Tailwind's own `data-vertical:` to match. Append `!` to override a Fuse utility, which is unlayered, from your build's `@layer utilities`, as in `data-[orientation=vertical]:self-auto!`.
- **Border color.** A base-layer rule gives every element, host markup included, `border-color: var(--border, currentcolor)`, so a bare `border` draws in the border role instead of the text color. Native form widgets (`button`, `input`, `select`, `textarea`, `progress`, `meter`) outside Fuse parts are skipped and keep their own border color and native look; with preflight, a bare `border` on them stays `currentcolor`, so add `border-border` where you want the role. Any border color utility still wins, and a host base rule like `* { @apply border-border; }` can go unless it colors those widgets. Import `fuse/css` after `tailwindcss`; a preflight-free build that imports Tailwind's sheets into layers declares `@layer theme, base, components, utilities;` before them.
- **Preflight-free parts.** Base-layer rules give Fuse's own elements, the ones that carry a `data-slot`, every element rule of Tailwind's preflight, scoped to them: no browser margin, padding, border, button face or control font, no heading size, no link color or underline, no list markers, collapsed table borders, vertical-only textarea resize, and `hidden` that beats a part's `display` class. Every Fuse element sizes with `box-sizing: border-box`, as under preflight, so a part with a width plus padding or border is that width overall. Under preflight it repeats what preflight sets. Without it, Fuse parts still look as they do with preflight. Host elements without a `data-slot` keep their native look, and any utility wins, except `hidden`, which preflight makes `display: none !important` so it beats a part's display class.
- **Also:** `enabled-hover:`, `enabled-active:`, `disabled-state:`, `hit-area-*`, `no-scrollbar`, the `rounded-button`, `rounded-inner`, `font-sans`, `font-heading` and `font-mono` utilities, the `xs`, `lg` and `3xl` breakpoints, `--spacing: 0.25rem`, the `overshoot` easing, `tw-animate-css`, and a reduced-motion rule that switches off transform and layout transitions document-wide.

### Keeping your own tokens

A host that migrates one component at a time can keep its own design tokens and skip `themes.css`:

```css
@import "tailwindcss";
@import "@elmeragroup/fuse/css";
@source "../node_modules/@elmeragroup/fuse";

@theme {
  /* Your tokens. This block comes after fuse/css, so where both define a theme variable, yours wins. */
}

:root {
  /* Map the role tokens the components you use read, in any color notation. */
  --primary: var(--your-brand);
  --primary-foreground: #fff;
  --radius: 0.5rem;
  --radius-button: var(--radius);
}
```

Import `fuse/css` before your own `@theme` so your values win where both define one. Each component page in the docs lists the tokens that component reads under "Tokens consumed"; map those, and add the next component's list when you adopt it. Role tokens are whole colors (`oklch()`, `hsl()`, hex), not channel triplets.

Button's `outline` variant reads `--button-outline` and `--button-outline-width`. Without them it draws a 1px hairline in your `--border`, as neutral themes do. For the branded themes' outline, a 2px ring in the text color with no shadow, set both:

```css
:root {
  --button-outline: var(--foreground);
  --button-outline-width: 2px;
}
```

A `Card` and a `card` Accordion item draw their edge in `--card-border`, and a `Card` casts its small shadow in `--card-shadow`. Without them they take your `--border` and Tailwind's 5% black shadow, as neutral themes do, and `CheckboxCard` and the TextField `card` box always do. For the branded themes' look, where a card stands on the page by its fill alone, set both to a transparent color. The border keeps its 1px width, so the layout does not move, but a card on a `--card`-colored surface, such as a nested `Card`, has no outline:

```css
:root {
  --card-border: oklch(0 0 0 / 0);
  --card-shadow: oklch(0 0 0 / 0);
}
```

The line between a card's stacked `Card.Section` and `Card.SectionButton` parts is `--card-section-divider`. Without it, it takes your `--border`. Branded themes draw it in the page tint, `var(--background)`.

A `RadioItem` or `CheckboxItem` row draws its edge in `--selection-border`, and a checked row in `--selection-checked-border`. The line between stacked rows reads `--selection-divider`, and above and below a checked row `--selection-checked-divider`. Without them the row and its dividers take your `--border` and a checked row your `--primary`, as neutral themes do. For the branded themes' look, where stacked rows keep a gray separator but no outer edge and the control alone shows the selection, set the edge to a transparent color, point the checked edge at it, and draw both dividers in `--border`. The border keeps its 1px width, so rows join and inset as before, but a row on a `--card`-colored surface has no outline:

```css
:root {
  --selection-border: oklch(0 0 0 / 0);
  --selection-checked-border: var(--selection-border);
  --selection-divider: var(--border);
  --selection-checked-divider: var(--selection-divider);
}
```

A disabled `RadioItem` or `CheckboxItem` row, disabled itself or through its group, fills with `--selection-disabled-background` under a 45° hatch striped in `--selection-disabled-hatch`, its title and other label row text take `--selection-disabled-foreground`, and its control dims to 50%. Without them the row takes your `--muted` under black stripes at 2% alpha with `--foreground` text, as neutral themes do. For the branded themes' look, where a disabled row keeps the card fill of an enabled row, draws no stripes and grays its title, set:

```css
:root {
  --selection-disabled-background: var(--card);
  --selection-disabled-hatch: oklch(0 0 0 / 0);
  --selection-disabled-foreground: var(--muted-foreground);
}
```

The checked row's tint and the disabled fill win over a background class on the row, such as `bg-background` for a list that shows its surface through. For such a list, set the disabled fill to that surface too:

```css
.plan-list {
  --selection-disabled-background: var(--background);
}
```

A pressed `Toggle` or `ToggleGroup.Item` fills with `--toggle-pressed` and sets its label in `--toggle-pressed-foreground`. Without them it takes your `--muted` with `--foreground` text, as neutral themes do. For the branded themes' face, which stands apart from a tinted page, set:

```css
:root {
  --toggle-pressed: var(--primary);
  --toggle-pressed-foreground: var(--primary-foreground);
}
```

`RadioItem` and `CheckboxItem` row titles read `--selection-title-weight`. Without it they are 400, as neutral themes set them. For the branded themes' medium title, which matches the group legend and `CheckboxCard` titles, set:

```css
:root {
  --selection-title-weight: 500;
}
```

A `Text` at `sm`, `default` and `lg` follows document density, not the theme. The default size reads `--body-text` and `--body-leading`, 14/20 dense and 16/24 comfortable, and `sm` reads `--body-sm-text` and `--body-sm-leading`, 12/16 dense and 14/20 comfortable. These are density metrics in `fuse.css`, so every brand shares them and no theme token sets them. `lg` reads `--body-lg-text` and `--body-lg-leading`, 16/24 dense and 18/28 comfortable. `xs` stays at 12/16. A `leading` prop or a `className` leading on the Text replaces the line height. `Span` takes the same font size and keeps its own snug default line height.

Dense headings use 24/32, 20/28, 18/24, 16/24, 14/20 and 14/20 at 500 in every theme. Set `--dense-heading-<level>-size`, `--dense-heading-<level>-leading` or `--dense-heading-<level>-weight` to customize them.

At comfortable density, a `Heading` at any level reads its size and line height from `--heading-<level>-size` and `--heading-<level>-leading` when it has no `size` prop, and its weight from `--heading-<level>-weight` when it has no `font` prop. Without them the levels follow the shared scale, h1 32/40, h2 28/36, h3 24/32, h4 20/28, h5 18/24 and h6 16/24, all at 500, as in neutral themes. For the branded themes' bold headings, set:

```css
:root {
  --heading-1-weight: 700;
  --heading-2-weight: 700;
  --heading-3-weight: 700;
  --heading-4-weight: 700;
  --heading-5-weight: 700;
  --heading-6-weight: 700;
}
```

A `size` or `font` prop, or a `className` size or weight, replaces the roles. `headingVariants()` on its own knows no level and keeps the plain scale.

`Dialog.Content`, `AlertDialog.Content` and `Sheet.Content` fill with `--dialog` and take `--dialog-foreground` as their text color. Without them a modal takes your `--popover` and `--popover-foreground`, as neutral themes and every dark theme do. For the branded light look, where a modal fills with the page tint so the card-colored fields and selection rows inside it stand apart as they do on the page, set the pair in your light rules and point it back at the popover pair in your dark ones, as the themes do:

```css
:root {
  --dialog: var(--background);
  --dialog-foreground: var(--foreground);
}

.dark /* your dark-scheme selector */ {
  --dialog: var(--popover);
  --dialog-foreground: var(--popover-foreground);
}
```

Field boxes round with your `--radius`, as cards and the themes' fields do. For the branded look, set the branded step. It spreads the `rounded-*` scale in 2px steps around `--radius` and gives the calendar its branded 4px corner. Fields then round with `--radius-field` where you set one, and with your `--radius` otherwise, so set it only for a field corner of your own:

```css
:root {
  --radius-step: 2px;
}
```

## Non-Tailwind

```css
@import "@elmeragroup/fuse/styles.css";
@import "@elmeragroup/fuse/themes.css";
```

The standalone stylesheet includes library utilities without Tailwind preflight, plus the base-layer border-color default described above, which leaves host native form widgets and their native look untouched.
Fuse's own elements, the ones that carry a `data-slot`, take Tailwind preflight's element rules from base-layer rules, so they look as they do with preflight. Every utility and your app's own unlayered reset win over them.
Keep your app's reset and import `themes.css` in either mode.

## Using components

The [quick start](https://fuse.elmeragroup.no/quick-start) covers install and app setup. Import a component from its subpath entry:

```tsx
import { Button } from "@elmeragroup/fuse/button";

export function SaveButton() {
  return <Button>Save</Button>;
}
```

Related components share an entry. `Radio` comes from `@elmeragroup/fuse/radio-group`, and `CheckboxGroup` from `@elmeragroup/fuse/checkbox`. The Usage example on each component's page in [the docs](https://fuse.elmeragroup.no) shows its import.

The root entry, `@elmeragroup/fuse`, re-exports `@elmeragroup/fuse/theme` and every component entry except the chart entry and those that import an optional peer, so `import { Button } from "@elmeragroup/fuse"` gives the same component. It includes the date components, which take `Temporal` values, so its type declarations name the global `Temporal` types. An app that type-checks with `skipLibCheck` off then needs TypeScript's Temporal lib. A component entry such as `@elmeragroup/fuse/button` names no `Temporal` type.

The root entry leaves these entries out, so import each from its subpath:

- `@elmeragroup/fuse/icons` has the curated Phosphor icons, the bespoke marks, the brand logos and `BrandLogo`.
- `@elmeragroup/fuse/illustrations` has the brand artwork.
- `@elmeragroup/fuse/flags` has `flagAssets`, a flag image URL for each `FlagAssetCode`.
- `@elmeragroup/fuse/theme-values` has the resolved light-scheme values of a theme and a density, for renderers without CSS custom properties, such as email.
- `@elmeragroup/fuse/temporal-polyfill` is a bare import that installs `Temporal` where the engine has none. The date components read `Temporal`, and Fuse never installs it for you.
- A component entry that imports an optional peer, which the app installs itself, such as `data-table` and `data-table-filter` with `@tanstack/react-table`, and `command-virtual` with `@tanstack/react-virtual`.
- `@elmeragroup/fuse/chart` has the charts. It depends on `d3-array` and `d3-shape`, which Fuse installs, and has its own stylesheet, `@elmeragroup/fuse/chart.css`.

## JavaScript

```ts
import {
  ColorSchemeScript,
  LocaleProvider,
  ThemeProvider,
  documentAttributes,
} from "@elmeragroup/fuse/theme";
```

Render one top-level `ThemeProvider` per document. A second React root with its own provider keeps its own color-scheme state, so the roots can disagree after `setColorScheme`.

Brand is a controlled host value: spread `documentAttributes({ theme, density })` on `<html>` and pass the same theme to `ThemeProvider`. It stamps the `data-theme-identity`, `data-theme-brand` and `data-theme-segment` attributes and `data-density` together. The density is required, `dense` or `comfortable`, because no identity implies one: a branded customer dashboard can be dense and a neutral page comfortable. Density is per document, so an app that needs both gives each its own root layout, as the Density page in [the docs](https://fuse.elmeragroup.no) shows. Color scheme uses a host-placed `ColorSchemeScript` or `colorSchemeScriptSource` **before** paintable content — the provider is not a first-paint adapter (`injectColorSchemeScript` defaults false). Each recipe, for Next App Router, Next Pages, TanStack Start, React Router 7 and Vite, has a production first-paint fixture in the Fuse repository. The Theming page in [the docs](https://fuse.elmeragroup.no) has the full recipes.

Fuse's own apps import the same public subpaths. Do not deep-import the package's other files.

## Right-to-left

A right-to-left app sets `dir="rtl"` on `<html>` and wraps its tree in `<DirectionProvider direction="rtl">`, inside the `ThemeProvider` and `LocaleProvider` it already has:

```ts
import { DirectionProvider } from "@elmeragroup/fuse/theme";
```

The app needs both. The styles read `dir`, as do the arrow keys of Calendar and Tour, and the parts built on Base UI read the provider. With `dir` alone, a popup on a logical `side`, such as a Popover on `inline-end`, opens on the left-to-right side, and the Left and Right arrow keys move a Slider thumb and the focus in a tab list the left-to-right way. Import the provider from Fuse. Fuse does not export Base UI's entry, and `@base-ui/react` is a dependency of Fuse and not a peer, so a copy of Base UI that the app installs can be a second instance, whose context Fuse's parts do not read. `LocaleProvider` picks the strings and sets no direction.

## Custom properties

Component `style` props accept React's `CSSProperties`; to pass a custom property such as `--sidebar-width` without a cast, augment csstype's `Properties` interface in your app, with `csstype` installed so the augmentation resolves from the augmenting file.

## Flag assets

PhoneNumberField and `@elmeragroup/fuse/flags` use local external SVG images. Vite 8.2.1 production builds preserve them with default asset settings, including a non-root `base`; no `assetsInlineLimit` override is needed. The generated URLs include a `?no-inline` asset hint before bundling. Treat each value as an opaque image URL. Other bundlers must preserve external URL assets or disable asset inlining in their configuration.
