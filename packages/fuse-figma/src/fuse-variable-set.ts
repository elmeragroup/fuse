/**
 * The Fuse token contract projected into Figma variables.
 *
 * Figma resolves an alias that crosses into another collection with the frame's mode for the
 * target collection, inherited from any ancestor. Each theme axis therefore becomes one
 * collection with one mode per value, and designers pick color scheme, identity, segment and
 * brand separately in a frame's Appearance panel, as they do in the docs theme picker.
 *
 * - `Fuse tokens` holds one variable per role token, per radius rung a component uses, per
 *   role tint the component kit binds and per formula a recipe writes over the tokens, with a
 *   Light and a Dark mode. These are the variables designers bind. Each one aliases
 *   `<scheme>/<token>` in `Fuse identity` for its scheme mode. It also holds the hidden values
 *   behind each formula over tokens and density metrics, one per `Fuse density` mode.
 * - `Fuse identity` has a Neutral and a Branded mode. `<scheme>/<token>` aliases
 *   `<scheme>/<identity>/<token>` in `Fuse segment`.
 * - `Fuse segment` has a Private and a Company mode. `<scheme>/<identity>/<token>` aliases
 *   `<scheme>/<identity>/<segment>/<token>` in `Fuse brand`.
 * - `Fuse brand` has one mode per brand and holds each theme's values at
 *   `<scheme>/<identity>/<segment>/<token>`. Figma cannot disable a mode, so a brand pinned to
 *   one segment holds that segment's values under the other segment too.
 * - `Fuse primitives` holds the neutral ramp and brand accents in a single mode. The neutral
 *   ramp is hidden from pickers, because it holds one value in every theme, and stays an alias
 *   target. The brand accents stay in the fill and text pickers for cross-brand artwork.
 * - `Fuse density` holds the density metrics and the formulas that read them, with a Dense and
 *   a Comfortable mode. Density is a document axis that no identity implies, so a frame pins
 *   one, as an app's document does. A formula that also reads tokens aliases its hidden
 *   `Fuse tokens` value for each mode, and so takes the frame's theme too.
 *
 * Every bound variable takes all four hops, so a hidden variable's name never depends on
 * which axes a token varies on. The variables of `Fuse identity`, `Fuse segment` and
 * `Fuse brand` are hidden from pickers and carry no code syntax and an empty description,
 * because they only feed aliases. A color is offered only in the pickers for where Fuse paints
 * it, and every variable a designer can bind carries the catalog's description. The sync
 * deletes the retired `Fuse themes` collection, which held one mode per theme slug before the
 * axes split, and renames `Fuse variant` to `Fuse identity` in place, with its Internal and
 * External modes to Neutral and Branded, so the frames pinned to them keep their pins.
 */

import type * as Result from "effect/Result";

import {
  BRAND_CODES,
  BRANDS,
  DENSE_HEADINGS,
  resolveThemeCatalog,
  THEME_SEGMENTS,
  THEME_IDENTITIES,
} from "@elmeragroup/fuse/theme-catalog";
import type {
  AnyEntry,
  BrandCode,
  Density,
  DensityMetricEntry,
  DensityMetricKind,
  DensityMetricName,
  PrimitiveEntry,
  PrimitiveName,
  RadiusRungName,
  ResolvedColorScheme,
  ResolvedScheme,
  ResolvedTheme,
  ResolvedThemeCatalog,
  RungEntry,
  ThemeSegment,
  ThemeIdentity,
  TokenEntry,
  TokenKind,
  TokenName,
  TokenPaint,
} from "@elmeragroup/fuse/theme-catalog";

import { innerCornerSyntax } from "./border-inner-corner.ts";
import {
  hasOwnHeadingFamily,
  KIT_BODY_FAMILY,
  KIT_FONT_DESCRIPTIONS,
  KIT_FONT_NAMES,
  KIT_HEADING_FAMILY,
  KIT_MONO_FAMILY,
} from "./kit-fonts.ts";
import type { KitFontName } from "./kit-fonts.ts";
import { FILL_SCOPES, makeVariableSet } from "./variable-set.ts";
import type {
  AliasCycle,
  AliasValue,
  CollectionRename,
  CollectionSpec,
  InvalidVariableSet,
  LiteralValue,
  VariableScope,
  VariableSet,
  VariableSpec,
  VariableType,
  VariableValue,
} from "./variable-set.ts";

/** The collection designers bind to, with Light and Dark modes. */
const TOKENS_COLLECTION = "Fuse tokens";

/** The collection with one mode per theme identity. */
const IDENTITY_COLLECTION = "Fuse identity";

/** The collection with one mode per theme segment. */
const SEGMENT_COLLECTION = "Fuse segment";

/** The collection with one mode per brand, which holds the theme values. */
const BRAND_COLLECTION = "Fuse brand";

/** The collection holding the scheme-independent palette. */
const PRIMITIVES_COLLECTION = "Fuse primitives";

/** The collection with the density metrics and one mode per density. */
const DENSITY_COLLECTION = "Fuse density";

/**
 * Collections earlier syncs wrote and this one deletes. `Fuse themes` held one mode per theme
 * slug before the four axis collections replaced it.
 */
const RETIRED_COLLECTIONS = ["Fuse themes"] as const;

const PRIMITIVES_MODE = "Value";

const SCHEME_MODES = { light: "Light", dark: "Dark" } as const satisfies Record<ResolvedColorScheme, string>;

const SCHEMES = ["light", "dark"] as const satisfies readonly ResolvedColorScheme[];

/** The identity labels the docs theme picker shows. */
const IDENTITY_MODES = { neutral: "Neutral", branded: "Branded" } as const satisfies Record<
  ThemeIdentity,
  string
>;

/**
 * Collections earlier syncs wrote under another name, which this one renames in place.
 * `Fuse identity` was `Fuse variant`, whose Internal and External modes became Neutral and
 * Branded with the variant-to-identity rename. Renaming by id keeps every frame's mode pin.
 */
const RENAMED_COLLECTIONS: readonly CollectionRename[] = [
  {
    from: "Fuse variant",
    to: IDENTITY_COLLECTION,
    modes: new Map([
      ["Internal", IDENTITY_MODES.neutral],
      ["External", IDENTITY_MODES.branded],
    ]),
  },
];

/** The segment labels the docs theme picker shows. */
const SEGMENT_MODES = { private: "Private", company: "Company" } as const satisfies Record<
  ThemeSegment,
  string
>;

const DENSITY_MODES = { dense: "Dense", comfortable: "Comfortable" } as const satisfies Record<
  Density,
  string
>;

const DENSITIES = ["dense", "comfortable"] as const satisfies readonly Density[];

/** The Figma variable type each token kind syncs as. */
const VARIABLE_TYPES = {
  color: "COLOR",
  dimension: "FLOAT",
  fontWeight: "FLOAT",
} as const satisfies Record<TokenKind, VariableType>;

/** The pickers that offer each kind of density metric. Figma's `GAP` covers padding too. */
const DENSITY_SCOPES = {
  height: ["WIDTH_HEIGHT"],
  padding: ["GAP"],
  gap: ["GAP"],
  fontSize: ["FONT_SIZE"],
  lineHeight: ["LINE_HEIGHT"],
} as const satisfies Record<DensityMetricKind, readonly VariableScope[]>;

/** The tokens of the color kind. */
type ColorTokenName = Extract<TokenEntry, { readonly kind: "color" }>["name"];

/**
 * The role tints the component kit binds, each a role and the percent a recipe mixes it at
 * toward transparent, as `bg-error/10` does. A Figma paint takes its opacity from the alpha of
 * the color variable it binds, so a paint cannot bind `error` at 10%. Each tint therefore syncs
 * as its own variable, such as `error/10`, holding the role's color at that alpha. Its code
 * syntax is the `color-mix()` Tailwind compiles the utility to, which the kit's builder binds,
 * and it is offered in its role's pickers.
 * The kit's coverage test fails when a recipe mixes a role at a percent this table lacks.
 * The table also keeps a tint the kit has stopped binding, so a layer outside the kit that binds
 * it keeps its binding.
 */
const ROLE_TINTS = [
  ["primary", 80],
  ["muted", 50],
  // A Frame's `bg-muted/72` fill.
  ["muted", 72],
  // A RangeCalendar day between the range's ends, `data-in-range:bg-primary/20`.
  ["primary", 20],
  // A hovered RangeCalendar day between the range's ends, `enabled-hover:bg-primary/30`.
  ["primary", 30],
  ["error", 5],
  ["error", 10],
  ["error", 20],
  // A failed Attachment's border, `data-[state=error]:border-error/30`.
  ["error", 30],
  ["success", 5],
  ["success", 10],
  ["success", 20],
  ["warning", 20],
  ["info", 20],
  ["input", 50],
  ["sidebar-foreground", 70],
  ["foreground", 10],
  ["muted-foreground", 50],
  // Earlier kits bound these six for Link's resting `always` underline, `brand/35` until
  // `brand-ink/35` replaced it. Nothing in the kit reads them now. They stay so layers bound to
  // them keep the binding.
  ["foreground", 35],
  ["primary", 35],
  ["brand", 35],
  ["brand-ink", 35],
  ["muted-foreground", 35],
  ["error", 35],
  // Tour.Progress's inactive dot, `mark-fill-muted-foreground/30`.
  ["muted-foreground", 30],
] as const satisfies readonly (readonly [ColorTokenName, number])[];

/** The tokens of the dimension kind. */
type DimensionTokenName = Extract<TokenEntry, { readonly kind: "dimension" }>["name"];

/** A density metric's pixels at one density. */
type MetricAt = (name: DensityMetricName) => number;

/**
 * A length a recipe writes as a formula. What the formula reads decides where it syncs:
 *
 * - `theme`: theme tokens alone. A `Fuse tokens` variable holds what it gives for each theme.
 * - `density`: density metrics alone. A `Fuse density` variable holds what it gives for each
 *   density, as a metric's does.
 * - `theme and density`: both. A `Fuse density` variable aliases `<name>/<mode>` in `Fuse tokens`
 *   for each of its modes, `dense` and `comfortable`. Those hidden variables take the four hops
 *   of every `Fuse tokens` variable and hold what the formula gives for each theme at their
 *   density.
 *
 * A formula that reads a metric syncs in `Fuse density` even when the metric holds one value at
 * both densities, as `surface-pad-sm` does, so a later density change never moves its variable
 * to another collection, which would unbind the layers that use it.
 */
type FormulaVariable = {
  readonly name: string;
  readonly formula: string;
  readonly scopes: readonly VariableScope[];
  readonly description: string;
} & (
  | {
      readonly reads: "theme";
      readonly length: (scheme: ResolvedScheme) => number;
    }
  | { readonly reads: "density"; readonly length: (metric: MetricAt) => number }
  | {
      readonly reads: "theme and density";
      readonly length: (scheme: ResolvedScheme, metric: MetricAt) => number;
    }
);

/** The text sizes of Button, each padding its label edges with its own `control-px-button-*`. */
const BUTTON_LABEL_SIZES = ["xs", "sm", "md", "lg"] as const;

/**
 * The padding of a Button label edge at one size: the size's inset, at least the identity's floor,
 * as `max(var(--control-px-button-<size>), var(--button-px-floor))` in `button-variants.ts` gives
 * where the button copies `--button-label-px-min` into its floor. A ButtonGroup member and the parts
 * that set the floor to 0px read the inset alone, which `flooredVariable` binds.
 */
const buttonLabelPadding = (size: (typeof BUTTON_LABEL_SIZES)[number]) =>
  ({
    name: `button-label-px/${size}`,
    reads: "theme and density",
    formula: `max(var(--control-px-button-${size}), var(--button-label-px-min))`,
    length: (scheme: ResolvedScheme, metric: MetricAt) =>
      Math.max(metric(`control-px-button-${size}`), scheme.buttonLabelPxMin),
    scopes: ["GAP"],
    description: `The padding of a Button label edge at size ${size}: control-px-button-${size}, at least button-label-px-min. Figma variables cannot compute, so the sync writes the result for each theme and density.`,
  }) as const;

/**
 * The lengths a recipe writes as a formula over theme tokens or density metrics. Figma variables
 * cannot compute, so each formula syncs as its own FLOAT variable holding what the formula gives,
 * where `FormulaVariable` says. The code syntax is the formula as Tailwind compiles the recipe's
 * class, which the kit's builder binds once it compares the two with the fallbacks of synced
 * variables dropped. The builder reads Tailwind's own theme variables, such as `--spacing` and
 * `--leading-snug`, as their values, so the code syntax spells those out, `0.25rem` and `1.375`.
 *
 * - The outline Button's shadow lengths read `--button-outline-width`. At a 1px outline they
 *   give Tailwind's `shadow-xs`. From 2px the shadow stays inside the border box, where it
 *   paints nothing.
 * - The compact corner is `compactCornerClass` in `corner-radius.ts`, which the xs Toggle
 *   rounds with. Neutral themes step 0px, which gives `--radius`, and branded themes step
 *   2px, which gives `radius-md` capped at 10px.
 * - The checkbox corner is `checkboxCornerClass` in `corner-radius.ts`, which the Checkbox box
 *   rounds with: `radius-md` capped at 4px.
 * - The field box corner is the `clamp()` that `fieldCornerClass` in `corner-radius.ts` declares
 *   as `--field-corner` and rounds Input, Textarea and the other field boxes with. Its bounds lie
 *   1000 steps either side of `--radius`, so neutral themes, which step 0px, get `--radius`, and
 *   branded themes, which step 2px, get `--radius-field`.
 * - An inner corner is the `--shell-inner` a shell in `inner-corner/` publishes and `rounded-inner`
 *   reads: `max(0px, rung - border - padding)`. Several components' shells compile to the same
 *   formula, and the builder binds by code syntax, so each corner is named for its shell's rung,
 *   border and padding, such as `radius-inner/lg-border-pad-md`. The catalog's rungs are already
 *   clamped at 0, which changes no result, since the padding is never negative.
 * - Empty pads twice `--surface-pad-lg` from Tailwind's `md` breakpoint up, an open Accordion
 *   panel sits `--surface-gap-lg` plus 6px below its trigger, and an Alert's icon box beside a
 *   description is one line of `--label-text` at `leading-snug`.
 * - A menu row's indicator room and its inset compile to one formula, `--row-px` plus 1.5rem, and
 *   the builder binds by code syntax, so one variable, `row-indicator-room`, serves both.
 * - An Input group addon that holds a button pads its outer side by `--control-px-icon-md` less
 *   `--spacing`. Its class spells that through `var(--spacing)`, so `addon-px-button` binds by the
 *   affine value of the padding, and the button's corner, the field corner less the border and that
 *   padding, binds by code syntax.
 * - A Button label edge pads by its size's `--control-px-button-*`, at least the identity's
 *   `--button-label-px-min`. The floor syncs as a theme formula of its own, whose single `var()`
 *   keeps the builder from substituting the floor's 0px fallback, so the label's `max()` binds
 *   `button-label-px/<size>`.
 */
const FORMULA_VARIABLES = [
  {
    name: "button-outline-shadow-blur",
    reads: "theme",
    formula: "max(0px, 4px - 2 * var(--button-outline-width, 1px))",
    length: (scheme: ResolvedScheme) => Math.max(0, 4 - 2 * scheme.tokens["button-outline-width"].value),
    scopes: ["EFFECT_FLOAT"],
    description:
      "The blur of the outline Button shadow, max(0px, 4px - 2 * button-outline-width). Figma variables cannot compute, so the sync writes the result for each theme.",
  },
  {
    name: "button-outline-shadow-spread",
    reads: "theme",
    formula: "min(0px, 2px - 2 * var(--button-outline-width, 1px))",
    length: (scheme: ResolvedScheme) => Math.min(0, 2 - 2 * scheme.tokens["button-outline-width"].value),
    scopes: ["EFFECT_FLOAT"],
    description:
      "The spread of the outline Button shadow, min(0px, 2px - 2 * button-outline-width). Figma variables cannot compute, so the sync writes the result for each theme.",
  },
  {
    name: "button-label-px-min",
    reads: "theme",
    formula: "var(--button-label-px-min)",
    length: (scheme: ResolvedScheme) => scheme.buttonLabelPxMin,
    // No layer pads with the floor alone. The Button label paddings read it.
    scopes: [],
    description:
      "The least inline padding of a Button label edge in the selected theme identity. Each button-label-px padding is the control-px-button of its size, at least this.",
  },
  {
    name: "radius-compact",
    reads: "theme",
    formula:
      "min(calc(var(--radius) - var(--radius-step, 0px)), max(10px, var(--radius) - 1000 * var(--radius-step, 0px)))",
    // The catalog's `radius-md` is the formula's first term, already clamped at 0 as CSS clamps
    // a negative `border-radius`.
    length: (scheme: ResolvedScheme) =>
      Math.min(
        scheme.rungs["radius-md"].value,
        Math.max(10, scheme.tokens.radius.value - 1000 * scheme.tokens["radius-step"].value)
      ),
    scopes: ["CORNER_RADIUS"],
    description:
      "The corner of a compact button in a toolbar, such as the xs Toggle: radius in neutral themes, and radius-md capped at 10px in branded ones. Figma variables cannot compute, so the sync writes the result for each theme.",
  },
  {
    name: "radius-checkbox",
    reads: "theme",
    formula: "min(calc(var(--radius) - var(--radius-step, 0px)), 4px)",
    length: (scheme: ResolvedScheme) => Math.min(scheme.rungs["radius-md"].value, 4),
    scopes: ["CORNER_RADIUS"],
    description:
      "The corner of the Checkbox box: radius-md capped at 4px. Figma variables cannot compute, so the sync writes the result for each theme.",
  },
  {
    name: "radius-field-box",
    reads: "theme",
    formula:
      "clamp(var(--radius) - 1000 * var(--radius-step, 0px), var(--radius-field, var(--radius)), var(--radius) + 1000 * var(--radius-step, 0px))",
    length: (scheme: ResolvedScheme) => fieldCorner(scheme),
    scopes: ["CORNER_RADIUS"],
    description:
      "The corner of a field box, such as Input or Textarea: radius in neutral themes, and radius-field in branded ones. Figma variables cannot compute, so the sync writes the result for each theme.",
  },
  {
    name: "radius-calendar",
    reads: "theme",
    formula:
      "clamp(var(--radius) - 1000 * var(--radius-step, 0px), 4px, var(--radius) + 1000 * var(--radius-step, 0px))",
    length: (scheme: ResolvedScheme) => {
      const radius = scheme.tokens.radius.value;
      const reach = 1000 * scheme.tokens["radius-step"].value;
      return Math.max(radius - reach, Math.min(4, radius + reach));
    },
    scopes: ["CORNER_RADIUS"],
    description:
      "The corner of a Calendar and a RangeCalendar: radius in neutral themes, and 4px in branded ones. Figma variables cannot compute, so the sync writes the result for each theme.",
  },
  {
    name: "radius-inner/lg-pad-4px",
    reads: "theme",
    // `max(var(--spacing), 4px)` at Tailwind's 0.25rem spacing.
    formula: "max(0px, var(--radius) - max(0.25rem, 4px))",
    length: (scheme) => Math.max(0, scheme.rungs["radius-lg"].value - 4),
    scopes: ["CORNER_RADIUS"],
    description:
      "The corner inside a radius-lg shell padded 4px, such as a Tabs trigger in its list: radius-lg less 4px, at least 0. Figma variables cannot compute, so the sync writes the result for each theme.",
  },
  {
    name: "radius-inner/field-border",
    reads: "theme",
    formula:
      "max(0px, clamp(var(--radius) - 1000 * var(--radius-step, 0px), var(--radius-field, var(--radius)), var(--radius) + 1000 * var(--radius-step, 0px)) - 1px)",
    length: (scheme) => Math.max(0, fieldCorner(scheme) - 1),
    scopes: ["CORNER_RADIUS"],
    description:
      "The corner inside the 1px border of a field box, such as the calendar trigger of a DatePicker: the field box corner less 1px, at least 0. Figma variables cannot compute, so the sync writes the result for each theme.",
  },
  {
    name: "radius-inner/lg-pad-8px",
    reads: "theme",
    // `2 * var(--spacing)` at Tailwind's 0.25rem spacing.
    formula: "max(0px, var(--radius) - 2 * 0.25rem)",
    length: (scheme) => Math.max(0, scheme.rungs["radius-lg"].value - 8),
    scopes: ["CORNER_RADIUS"],
    description:
      "The corner inside a radius-lg shell padded 8px, such as a group of a floating Sidebar in the icon rail: radius-lg less 8px, at least 0. Figma variables cannot compute, so the sync writes the result for each theme.",
  },
  {
    name: "radius-inner/sm-pad-md",
    reads: "theme and density",
    formula: "max(0px, calc(var(--radius) - 2 * var(--radius-step, 0px)) - var(--surface-pad-md))",
    length: (scheme, metric) => Math.max(0, scheme.rungs["radius-sm"].value - metric("surface-pad-md")),
    scopes: ["CORNER_RADIUS"],
    description:
      "The corner inside a radius-sm shell padded with surface-pad-md, such as a default Accordion item: radius-sm less surface-pad-md, at least 0. Figma variables cannot compute, so the sync writes the result for each theme and density.",
  },
  {
    name: "radius-inner/lg-pad-md",
    reads: "theme and density",
    formula: "max(0px, var(--radius) - var(--surface-pad-md))",
    length: (scheme, metric) => Math.max(0, scheme.rungs["radius-lg"].value - metric("surface-pad-md")),
    scopes: ["CORNER_RADIUS"],
    description:
      "The corner inside a radius-lg shell padded with surface-pad-md, such as a Toast or an Accordion item with the lg radius: radius-lg less surface-pad-md, at least 0. Figma variables cannot compute, so the sync writes the result for each theme and density.",
  },
  {
    name: "radius-inner/xl-pad-md",
    reads: "theme and density",
    formula: "max(0px, calc(var(--radius) + 2 * var(--radius-step, 0px)) - var(--surface-pad-md))",
    length: (scheme, metric) => Math.max(0, scheme.rungs["radius-xl"].value - metric("surface-pad-md")),
    scopes: ["CORNER_RADIUS"],
    description:
      "The corner inside a radius-xl shell padded with surface-pad-md, such as an Accordion item with the xl radius: radius-xl less surface-pad-md, at least 0. Figma variables cannot compute, so the sync writes the result for each theme and density.",
  },
  {
    name: "radius-inner/lg-border-pad-md",
    reads: "theme and density",
    formula: "max(0px, var(--radius) - 1px - var(--surface-pad-md))",
    length: (scheme, metric) => Math.max(0, scheme.rungs["radius-lg"].value - 1 - metric("surface-pad-md")),
    scopes: ["CORNER_RADIUS"],
    description:
      "The corner inside a radius-lg shell with a 1px border, padded with surface-pad-md, such as a card Accordion item or a SelectionItem: radius-lg less 1px and surface-pad-md, at least 0. Figma variables cannot compute, so the sync writes the result for each theme and density.",
  },
  {
    name: "radius-inner/xl-border-pad-md",
    reads: "theme and density",
    formula: "max(0px, calc(var(--radius) + 2 * var(--radius-step, 0px)) - 1px - var(--surface-pad-md))",
    length: (scheme, metric) => Math.max(0, scheme.rungs["radius-xl"].value - 1 - metric("surface-pad-md")),
    scopes: ["CORNER_RADIUS"],
    description:
      "The corner inside a radius-xl shell with a 1px border, padded with surface-pad-md, such as a card Accordion item with the xl radius: radius-xl less 1px and surface-pad-md, at least 0. Figma variables cannot compute, so the sync writes the result for each theme and density.",
  },
  {
    name: "radius-inner/xl-border-pad-sm",
    reads: "theme and density",
    formula: "max(0px, calc(var(--radius) + 2 * var(--radius-step, 0px)) - 1px - var(--surface-pad-sm))",
    length: (scheme, metric) => Math.max(0, scheme.rungs["radius-xl"].value - 1 - metric("surface-pad-sm")),
    scopes: ["CORNER_RADIUS"],
    description:
      "The corner inside a radius-xl shell with a 1px border, padded with surface-pad-sm, such as a panel of a Frame: radius-xl less 1px and surface-pad-sm, at least 0. Figma variables cannot compute, so the sync writes the result for each theme and density.",
  },
  {
    name: "radius-inner/md-border-pad-md",
    reads: "theme and density",
    formula: "max(0px, calc(var(--radius) - var(--radius-step, 0px)) - 1px - var(--surface-pad-md))",
    length: (scheme, metric) => Math.max(0, scheme.rungs["radius-md"].value - 1 - metric("surface-pad-md")),
    scopes: ["CORNER_RADIUS"],
    description:
      "The corner inside a radius-md shell with a 1px border, padded with surface-pad-md, such as the media of a default or sm Attachment: radius-md less 1px and surface-pad-md, at least 0. Figma variables cannot compute, so the sync writes the result for each theme and density.",
  },
  {
    name: "radius-inner/md-border-pad-row",
    reads: "theme and density",
    formula: "max(0px, calc(var(--radius) - var(--radius-step, 0px)) - 1px - var(--row-px))",
    length: (scheme, metric) => Math.max(0, scheme.rungs["radius-md"].value - 1 - metric("row-px")),
    scopes: ["CORNER_RADIUS"],
    description:
      "The corner inside a radius-md shell with a 1px border, padded with row-px, such as the media of an xs Attachment: radius-md less 1px and row-px, at least 0. Figma variables cannot compute, so the sync writes the result for each theme and density.",
  },
  {
    name: "radius-inner/field-border-pad-md",
    reads: "theme and density",
    formula:
      "max(0px, clamp(var(--radius) - 1000 * var(--radius-step, 0px), var(--radius-field, var(--radius)), var(--radius) + 1000 * var(--radius-step, 0px)) - 1px - var(--control-px-md))",
    length: (scheme, metric) => Math.max(0, fieldCorner(scheme) - 1 - metric("control-px-md")),
    scopes: ["CORNER_RADIUS"],
    description:
      "The corner inside the 1px border of a field box, padded with control-px-md, such as a DateField segment: the field box corner less 1px and control-px-md, at least 0. Figma variables cannot compute, so the sync writes the result for each theme and density.",
  },
  {
    name: "radius-inner/lg-pad-sm",
    reads: "theme and density",
    formula: "max(0px, var(--radius) - var(--surface-pad-sm))",
    length: (scheme, metric) => Math.max(0, scheme.rungs["radius-lg"].value - metric("surface-pad-sm")),
    scopes: ["CORNER_RADIUS"],
    description:
      "The corner inside a radius-lg shell padded with surface-pad-sm, such as the header, footer or a group of a floating Sidebar, or a Select group: radius-lg less surface-pad-sm, at least 0. Figma variables cannot compute, so the sync writes the result for each theme and density.",
  },
  {
    name: "radius-inner/md-pad-sm",
    reads: "theme and density",
    formula: "max(0px, calc(var(--radius) - var(--radius-step, 0px)) - var(--surface-pad-sm))",
    length: (scheme, metric) => Math.max(0, scheme.rungs["radius-md"].value - metric("surface-pad-sm")),
    scopes: ["CORNER_RADIUS"],
    description:
      "The corner inside a radius-md shell padded with surface-pad-sm, such as a DropdownMenu popup or a Combobox list: radius-md less surface-pad-sm, at least 0. Figma variables cannot compute, so the sync writes the result for each theme and density.",
  },
  {
    name: "radius-inner/xl-gap-sm",
    reads: "theme and density",
    formula: "max(0px, calc(var(--radius) + 2 * var(--radius-step, 0px)) - var(--surface-gap-sm))",
    length: (scheme, metric) => Math.max(0, scheme.rungs["radius-xl"].value - metric("surface-gap-sm")),
    scopes: ["CORNER_RADIUS"],
    description:
      "The corner inside a radius-xl shell padded with surface-gap-sm, such as a Command list: radius-xl less surface-gap-sm, at least 0. Figma variables cannot compute, so the sync writes the result for each theme and density.",
  },
  {
    name: "radius-inner/field-border-pad-addon-button",
    reads: "theme and density",
    // The field corner, then `var(--spacing)` at Tailwind's 0.25rem spacing.
    formula:
      "max(0px, clamp(var(--radius) - 1000 * var(--radius-step, 0px), var(--radius-field, var(--radius)), var(--radius) + 1000 * var(--radius-step, 0px)) - 1px - var(--control-px-icon-md) + 0.25rem)",
    length: (scheme, metric) => Math.max(0, fieldCorner(scheme) - 1 - (metric("control-px-icon-md") - 4)),
    scopes: ["CORNER_RADIUS"],
    description:
      "The corner of a button in an Input group addon, such as the caret of a Combobox: the field box corner less its 1px border and addon-px-button, at least 0. Figma variables cannot compute, so the sync writes the result for each theme and density.",
  },
  ...BUTTON_LABEL_SIZES.map(buttonLabelPadding),
  {
    name: "empty-pad-desktop",
    reads: "density",
    formula: "calc(2 * var(--surface-pad-lg))",
    length: (metric) => 2 * metric("surface-pad-lg"),
    scopes: ["GAP"],
    description:
      "The padding of Empty on a desktop window, at the md breakpoint and wider: twice surface-pad-lg. Figma variables cannot compute, so the sync writes the result for each density.",
  },
  {
    name: "accordion-panel-pt",
    reads: "density",
    // `--spacing(1.5)` at Tailwind's 0.25rem spacing, which Tailwind inlines.
    formula: "calc(var(--surface-gap-lg) + calc(0.25rem * 1.5))",
    length: (metric) => metric("surface-gap-lg") + 6,
    scopes: ["GAP"],
    description:
      "The space above the text of an open Accordion panel: surface-gap-lg plus 6px. Figma variables cannot compute, so the sync writes the result for each density.",
  },
  {
    name: "label-line-snug",
    reads: "density",
    // `var(--leading-snug)` at Tailwind's 1.375.
    formula: "calc(var(--label-text) * 1.375)",
    length: (metric) => metric("label-text") * 1.375,
    scopes: ["WIDTH_HEIGHT"],
    description:
      "One line of label text at the snug line height, label-text times 1.375, such as the icon box of an Alert beside a description, which sets the glyph on the first line of the title. Figma variables cannot compute, so the sync writes the result for each density.",
  },
  {
    name: "row-indicator-room",
    reads: "density",
    // `1.5rem` is the 16px indicator and the 8px gap beside it.
    formula: "calc(var(--row-px) + 1.5rem)",
    length: (metric) => metric("row-px") + 24,
    scopes: ["GAP"],
    description:
      "The padding a menu row keeps for its 16px indicator and the 8px gap beside it, row-px plus 24px: the end padding of a Select, Combobox or DropdownMenu checkbox or radio row, and the start padding of an inset DropdownMenu row. Figma variables cannot compute, so the sync writes the result for each density.",
  },
  {
    name: "addon-px-button",
    reads: "density",
    // `var(--spacing)` at Tailwind's 0.25rem spacing.
    formula: "calc(var(--control-px-icon-md) - 0.25rem)",
    length: (metric) => metric("control-px-icon-md") - 4,
    scopes: ["GAP"],
    description:
      "The padding on the outer side of an Input group addon that holds a button, such as the caret of a Combobox: control-px-icon-md less 4px. Figma variables cannot compute, so the sync writes the result for each density.",
  },
  {
    name: "field-box-content-h",
    reads: "density",
    formula: "calc(var(--control-h-md) - 2px)",
    length: (metric) => metric("control-h-md") - 2,
    scopes: ["WIDTH_HEIGHT"],
    description:
      "The height inside the 1px borders of the md field box, control-h-md less 2px, which the h-full of a Number field stepper fills. Figma variables cannot compute, so the sync writes the result for each density.",
  },
  {
    name: "tabs-trigger-h",
    reads: "density",
    // A horizontal trigger's least height: control-h-md, where it passes the list's 24px floor, less
    // the list's `max(var(--spacing), 4px)` padding on each side and 1px, at Tailwind's 0.25rem
    // spacing.
    formula: "calc(var(--control-h-md) - 2 * max(0.25rem, 4px) - 1px)",
    length: (metric) => metric("control-h-md") - 9,
    scopes: ["WIDTH_HEIGHT"],
    description:
      "The least height of a horizontal Tabs trigger in its list, control-h-md less the 4px padding of the list on each side and 1px. Figma variables cannot compute, so the sync writes the result for each density.",
  },
  {
    name: "tabs-line-list-h",
    reads: "density",
    // The line list's least height: it pads 2px more below to keep its underline inside its scroll
    // box, and grows by those 2px, which a negative margin takes back from the layout.
    formula: "calc(var(--control-h-md) + 2px)",
    length: (metric) => metric("control-h-md") + 2,
    scopes: ["WIDTH_HEIGHT"],
    description:
      "The least height of a horizontal Tabs line list, control-h-md plus the 2px more it pads below, which keeps the underline of its active trigger inside the list. Figma variables cannot compute, so the sync writes the result for each density.",
  },
  {
    name: "tabs-line-trigger-h",
    reads: "density",
    // The line list pads 3px above and 5px below in a list 2px taller, so its trigger is 2px taller
    // than the default list's.
    formula: "calc(var(--control-h-md) - 6px - 1px)",
    length: (metric) => metric("control-h-md") - 7,
    scopes: ["WIDTH_HEIGHT"],
    description:
      "The least height of a horizontal Tabs trigger in a line list, tabs-line-list-h less the 3px padding of the list above, its 5px padding below and 1px. Figma variables cannot compute, so the sync writes the result for each density.",
  },
  {
    name: "frame-bar-inset",
    reads: "density",
    // `--frame-text-inset` less the gutter Frame's `--frame-overhang` of 0px. A framed Table pads the
    // outer side of its first and last heads with `--frame-text-inset` alone, the same length, which
    // `canonicalCss` spells alike without the zero term.
    formula: "calc(calc(1px + var(--surface-pad-lg)) - 0px)",
    length: (metric) => 1 + metric("surface-pad-lg"),
    scopes: ["GAP"],
    description:
      "The padding across the header and footer of a Frame panel in the gutter layout, which lines their text up with the text of the panel: 1px plus surface-pad-lg. Figma variables cannot compute, so the sync writes the result for each density.",
  },
  {
    name: "frame-bar-inset-flush",
    reads: "density",
    // `--frame-text-inset` less the flush Frame's `--frame-overhang` of 1px. A framed Table's first
    // and last body cells pad their outer side with the same formula, less the cell's 1px border.
    formula: "calc(calc(1px + var(--surface-pad-lg)) - 1px)",
    length: (metric) => metric("surface-pad-lg"),
    scopes: ["GAP"],
    description:
      "The padding across the header and footer of a Frame panel in the flush layout, whose 1px overhang the inset takes back: surface-pad-lg. Figma variables cannot compute, so the sync writes the result for each density.",
  },
  {
    name: "frame-bar-py",
    reads: "density",
    formula: "calc(var(--surface-pad-lg) / 2)",
    length: (metric) => metric("surface-pad-lg") / 2,
    scopes: ["GAP"],
    description:
      "The padding above and below the header and footer of a Frame panel: half of surface-pad-lg. Figma variables cannot compute, so the sync writes the result for each density.",
  },
  {
    name: "command-text-px",
    reads: "density",
    formula: "calc(var(--surface-gap-sm) + var(--row-px))",
    length: (metric) => metric("surface-gap-sm") + metric("row-px"),
    scopes: ["GAP"],
    description:
      "The padding across the footer of a Command palette, which lines its hints up with the text of the rows above: surface-gap-sm plus row-px. Figma variables cannot compute, so the sync writes the result for each density.",
  },
] as const satisfies readonly FormulaVariable[];

/**
 * The field box corner a theme resolves `fieldCornerClass`'s clamp to: CSS resolves clamp(MIN, VAL,
 * MAX) as max(MIN, min(VAL, MAX)).
 */
function fieldCorner(scheme: ResolvedScheme): number {
  const radius = scheme.tokens.radius.value;
  const reach = 1000 * scheme.tokens["radius-step"].value;
  return Math.max(radius - reach, Math.min(scheme.tokens["radius-field"].value, radius + reach));
}

/** The formulas of `FORMULA_VARIABLES` that read what `Reads` names. */
type FormulaReading<Reads extends FormulaVariable["reads"]> = Extract<
  (typeof FORMULA_VARIABLES)[number],
  { readonly reads: Reads }
>;

/**
 * An outer corner a border's inner corner derives from: a radius rung, a corner formula over tokens,
 * or a corner formula over tokens and density metrics.
 */
type OuterCornerName =
  | RadiusRungName
  | FormulaReading<"theme">["name"]
  | FormulaReading<"theme and density">["name"];

/**
 * The corner inside a border around an outer corner, where a fill that `background-clip:
 * padding-box` stops at a translucent border rounds (CSS Backgrounds 3 §5.2): the outer corner and
 * the border's width in pixels.
 */
type BorderInnerCorner = { readonly outer: OuterCornerName; readonly width: number };

/** The name of a corner inside a border, as `radius-inner/calendar-border` inside 1px. */
type BorderInnerName = `radius-inner/${string}-border` | `radius-inner/${string}-border-${string}px`;

/**
 * The inner corners the kit binds, one per outer corner and border width a set fills inside:
 * Calendar's and RangeCalendar's card inside its 1px border, a Frame's root inside its 1px border
 * around `rounded-xl`, and a Frame panel's fill and highlight inside its 1px border around the
 * corner the Frame hands it. Sheet content's panel has square corners, so it needs none. Add a pair
 * here when a set's fill stops at a border around another corner.
 */
const BORDER_INNER_CORNERS = [
  { outer: "radius-calendar", width: 1 },
  { outer: "radius-xl", width: 1 },
  { outer: "radius-inner/xl-border-pad-sm", width: 1 },
] as const satisfies readonly BorderInnerCorner[];

/** A corner inside a border, as {@link borderInnerFormulas} derives it: a formula of its own. */
type BorderInnerFormula = FormulaVariable & { readonly name: BorderInnerName };

/** A formula the sync writes: one of `FORMULA_VARIABLES`, or a corner inside a border. */
type SyncedFormula = (typeof FORMULA_VARIABLES)[number] | BorderInnerFormula;

/** The synced formulas that read what `Reads` names. */
type SyncedReading<Reads extends FormulaVariable["reads"]> = Extract<
  SyncedFormula,
  { readonly reads: Reads }
>;

/** The synced formulas, by what each reads, which decides where it syncs, as `FormulaVariable` says. */
type SyncedFormulas = {
  readonly theme: readonly SyncedReading<"theme">[];
  readonly density: readonly SyncedReading<"density">[];
  readonly themeAndDensity: readonly SyncedReading<"theme and density">[];
};

/**
 * Every formula the sync writes, `FORMULA_VARIABLES` then the corners inside the borders of
 * {@link BORDER_INNER_CORNERS}, by what each reads.
 *
 * @param template - A scheme whose radius rungs give an outer rung's code syntax.
 * @returns The formulas over theme tokens, over density metrics, and over both.
 */
function syncedFormulas(template: ResolvedScheme): SyncedFormulas {
  const formulas: readonly SyncedFormula[] = [...FORMULA_VARIABLES, ...borderInnerFormulas(template)];
  return {
    theme: formulas.filter((formula): formula is SyncedReading<"theme"> => formula.reads === "theme"),
    density: formulas.filter((formula): formula is SyncedReading<"density"> => formula.reads === "density"),
    themeAndDensity: formulas.filter(
      (formula): formula is SyncedReading<"theme and density"> => formula.reads === "theme and density"
    ),
  };
}

/**
 * The pickers that offer each dimension token. A length can round corners, space a gap or
 * size a stroke, so the kind alone does not pick a scope. A new dimension token fails to
 * compile until it has an entry here. `radius-step` spaces the radius rungs and switches
 * between the neutral and branded corner families, so no layer rounds with it. It syncs hidden
 * from every picker and keeps its code syntax for developers.
 */
const DIMENSION_SCOPES = {
  radius: ["CORNER_RADIUS"],
  "radius-button": ["CORNER_RADIUS"],
  "radius-field": ["CORNER_RADIUS"],
  "radius-step": [],
  "button-outline-width": ["STROKE_FLOAT"],
  "heading-1-size": ["FONT_SIZE"],
  "heading-1-leading": ["LINE_HEIGHT"],
  "heading-2-size": ["FONT_SIZE"],
  "heading-2-leading": ["LINE_HEIGHT"],
  "heading-3-size": ["FONT_SIZE"],
  "heading-3-leading": ["LINE_HEIGHT"],
  "heading-4-size": ["FONT_SIZE"],
  "heading-4-leading": ["LINE_HEIGHT"],
  "heading-5-size": ["FONT_SIZE"],
  "heading-5-leading": ["LINE_HEIGHT"],
  "heading-6-size": ["FONT_SIZE"],
  "heading-6-leading": ["LINE_HEIGHT"],
} as const satisfies Record<DimensionTokenName, readonly VariableScope[]>;

/**
 * The pickers that offer a font token. A real Enterprise file kept `FONT_FAMILY` on the STRING
 * font family variables. Font weights are FLOAT variables and take `FONT_STYLE`, the REST API's
 * name for a FLOAT variable's font weight picker. The Plugin API names the same stored scope
 * `FONT_WEIGHT`.
 */
const FONT_SCOPES = {
  fontFamily: ["FONT_FAMILY"],
  fontWeight: ["FONT_STYLE"],
} as const satisfies Record<"fontFamily" | "fontWeight", readonly VariableScope[]>;

/**
 * The pickers that offer a color for each place Fuse paints it. A surface fills frames and
 * shapes. An ink colors text, and Fuse colors icons with the text color through `currentColor`,
 * so an ink also fills shapes and strokes vectors. A line strokes.
 */
const PAINT_SCOPES = {
  surface: ["FRAME_FILL", "SHAPE_FILL"],
  ink: ["TEXT_FILL", "SHAPE_FILL", "STROKE_COLOR"],
  line: ["STROKE_COLOR"],
} as const satisfies Record<TokenPaint, readonly VariableScope[]>;

/**
 * The pickers that offer a color painted in `paints`: each scope once, with the three fill
 * scopes folded into `ALL_FILLS`, which Figma keeps for any fill picker it adds later. The plan
 * compares a file's scopes as a set against this list's length, so a duplicate would read as
 * drift on every run. No paints means no picker, which hides the variable and keeps it an
 * alias target.
 */
function paintScopes(paints: readonly TokenPaint[]): readonly VariableScope[] {
  const scopes = new Set<VariableScope>(paints.flatMap((paint) => PAINT_SCOPES[paint]));
  if (FILL_SCOPES.every((scope) => scopes.has(scope))) {
    const strokes = [...scopes].filter((scope) => !FILL_SCOPES.includes(scope));
    return ["ALL_FILLS", ...strokes];
  }
  return [...scopes];
}

/** The pickers that offer a contract token's `Fuse tokens` variable. */
function tokenScopes(entry: TokenEntry): readonly VariableScope[] {
  switch (entry.kind) {
    case "color":
      return paintScopes(entry.paints);
    case "dimension":
      return DIMENSION_SCOPES[entry.name];
    case "fontWeight":
      return FONT_SCOPES[entry.kind];
  }
}

/**
 * One variable in `Fuse tokens`: a variable designers bind, or a hidden value a `Fuse density`
 * formula aliases. `Fuse brand` holds its value per theme, and the identity and segment
 * collections pass the frame's choice of each axis along.
 */
type BoundVariable = {
  readonly name:
    | TokenName
    | KitFontName
    | RadiusRungName
    | `${ColorTokenName}/${number}`
    | SyncedReading<"theme">["name"]
    | `${SyncedReading<"theme and density">["name"]}/${Density}`;
  readonly type: VariableType;

  /** The pickers that offer the `Fuse tokens` variable. */
  readonly scopes: readonly VariableScope[];

  /**
   * The CSS a developer pastes, or undefined for a hidden value. Every `var()` in it names a
   * property the shipped CSS defines.
   */
  readonly webSyntax: string | undefined;

  /** What the token or rung is for, from the catalog. */
  readonly description: string;

  /** The value `Fuse brand` holds for a theme's scheme at a theme path, in the brand's mode. */
  readonly leafIn: (scheme: ResolvedScheme, path: ThemePath, brand: BrandCode) => VariableValue;
};

/** Where a theme's value sits along the scheme, identity and segment axes. */
type ThemePath = {
  readonly scheme: ResolvedColorScheme;
  readonly identity: ThemeIdentity;
  readonly segment: ThemeSegment;
};

/**
 * Every `Fuse tokens` variable: each role token, then each synced radius rung, then each role
 * tint, then the formulas over tokens, then the corners inside a 1px border the kit binds, then the hidden values
 * of each formula over tokens and density metrics. A rung's code syntax is the `calc()` `fuse.css` declares.
 * `fuse.css` declares the rungs in `@theme inline`, so Tailwind inlines them into its utilities
 * and the built CSS does not define `--radius-sm` and most other rungs as custom properties.
 * Figma variables cannot compute, so each rung holds the px the catalog computes per theme, each
 * tint holds its role's color at the tint's alpha, and each formula variable holds what its
 * formula gives.
 */
function boundVariables(
  template: ResolvedScheme,
  metrics: MetricsByDensity,
  formulas: SyncedFormulas
): readonly BoundVariable[] {
  const tokens = Object.values(template.tokens).map((entry): BoundVariable => ({
    name: entry.name,
    type: VARIABLE_TYPES[entry.kind],
    scopes: tokenScopes(entry),
    webSyntax: entry.codeSyntax,
    description: entry.description,
    leafIn: (scheme, path) => leafValue(scheme.tokens[entry.name], path),
  }));
  const rungs = Object.values(template.rungs).map((entry): BoundVariable => ({
    name: entry.name,
    type: VARIABLE_TYPES[entry.kind],
    scopes: ["CORNER_RADIUS"],
    webSyntax: entry.codeSyntax,
    description: entry.description,
    leafIn: (scheme, path) => leafValue(scheme.rungs[entry.name], path),
  }));
  const tints = ROLE_TINTS.map(([role, percent]): BoundVariable => ({
    name: `${role}/${percent}`,
    type: VARIABLE_TYPES.color,
    scopes: paintScopes(template.tokens[role].paints),
    webSyntax: `color-mix(in oklab, ${template.tokens[role].codeSyntax} ${percent}%, transparent)`,
    description: `${role} at ${percent}% opacity, which Fuse writes as ${role}/${percent}. Bind it instead of ${role}, because Figma takes the opacity of a bound color from its variable.`,
    // Mixing toward transparent keeps the color and scales its alpha, in any color space.
    leafIn: (scheme) => {
      const { r, g, b, alpha } = scheme.tokens[role].value;
      return { _tag: "Color", color: { r, g, b, a: (alpha * percent) / 100 } };
    },
  }));
  const themeFormulas = formulas.theme.map(
    ({ name, formula, length, scopes, description }): BoundVariable => ({
      name,
      type: VARIABLE_TYPES.dimension,
      scopes,
      webSyntax: formula,
      description,
      leafIn: (scheme) => ({ _tag: "Float", value: length(scheme) }),
    })
  );
  const perDensity = formulas.themeAndDensity.flatMap(({ name, length }) =>
    DENSITIES.map((mode): BoundVariable => ({
      name: perDensityName(name, mode),
      type: VARIABLE_TYPES.dimension,
      ...HIDDEN_METADATA,
      leafIn: (scheme) => ({ _tag: "Float", value: length(scheme, metrics[mode]) }),
    }))
  );
  return [...tokens, ...kitFontVariables(), ...rungs, ...tints, ...themeFormulas, ...perDensity];
}

/**
 * The corner inside the border of each of {@link BORDER_INNER_CORNERS}: the outer corner less the
 * border width, at least 0, whose code syntax `innerCornerSyntax` spells, so the kit's builder binds
 * it from the outer corner a box maps. A 1px border's corner is `radius-inner/<corner>-border`, and a
 * wider one's `radius-inner/<corner>-border-<width>px`, where `<corner>` is the outer corner's name
 * without its `radius-` or `radius-inner/` prefix. The corner reads what its outer corner reads, so
 * it syncs over tokens alone, or over tokens and density metrics as the outer corner's formula does.
 */
function borderInnerFormulas(template: ResolvedScheme): readonly BorderInnerFormula[] {
  return BORDER_INNER_CORNERS.map(({ outer: name, width }: BorderInnerCorner): BorderInnerFormula => {
    const stem = name.replace(/^radius-(?:inner\/)?/, "");
    const outer = outerCorner(template, name);
    const less = (length: number): number => Math.max(0, length - width);
    const innerName: BorderInnerName =
      width === 1 ? `radius-inner/${stem}-border` : `radius-inner/${stem}-border-${String(width)}px`;
    const shared = {
      name: innerName,
      formula: innerCornerSyntax(outer.webSyntax, width),
      scopes: ["CORNER_RADIUS"],
    } as const;
    const described = `The corner inside a ${String(width)}px border around ${name}, where a fill that stops at the border rounds: ${name} less ${String(width)}px, at least 0. Figma variables cannot compute, so the sync writes the result for each theme`;
    return outer.reads === "theme and density"
      ? {
          ...shared,
          reads: "theme and density",
          length: (scheme, metric) => less(outer.length(scheme, metric)),
          description: `${described} and density.`,
        }
      : {
          ...shared,
          reads: "theme",
          length: (scheme) => less(outer.length(scheme)),
          description: `${described}.`,
        };
  });
}

/** A radius rung's or a corner formula's code syntax, and its length in a theme, or in a theme at a density. */
type OuterCorner = { readonly webSyntax: string } & (
  | {
      readonly reads: "theme";
      readonly length: (scheme: ResolvedScheme) => number;
    }
  | {
      readonly reads: "theme and density";
      readonly length: (scheme: ResolvedScheme, metric: MetricAt) => number;
    }
);

/** The code syntax and per-theme length of the outer corner `name` names. */
function outerCorner(template: ResolvedScheme, name: OuterCornerName): OuterCorner {
  const formula = FORMULA_VARIABLES.find((each) => each.name === name);
  if (formula?.reads === "theme") {
    return { reads: "theme", webSyntax: formula.formula, length: formula.length };
  }
  if (formula?.reads === "theme and density") {
    return { reads: "theme and density", webSyntax: formula.formula, length: formula.length };
  }
  const rung = Object.values(template.rungs).find((entry) => entry.name === name);
  if (rung === undefined) {
    throw new Error(`no radius rung or corner formula is named ${name}`);
  }
  return { reads: "theme", webSyntax: rung.codeSyntax, length: (scheme) => scheme.rungs[rung.name].value };
}

/**
 * The kit's font variables, which follow the role tokens as the contract once listed them. Fuse's
 * themes name no fonts, so `kit-fonts.ts` holds the families: Roboto for body text, which headings
 * follow, Neo Sans for headings in Fjordkraft's branded themes, and Roboto Mono for code.
 */
function kitFontVariables(): readonly BoundVariable[] {
  return KIT_FONT_NAMES.map((name): BoundVariable => ({
    name,
    type: "STRING",
    scopes: FONT_SCOPES.fontFamily,
    webSyntax: `var(--${name})`,
    description: KIT_FONT_DESCRIPTIONS[name],
    leafIn: (_scheme, path, brand) => {
      if (name === "font-sans") {
        return { _tag: "String", value: KIT_BODY_FAMILY };
      }
      if (name === "font-mono") {
        return { _tag: "String", value: KIT_MONO_FAMILY };
      }
      return hasOwnHeadingFamily(path.identity, brand)
        ? { _tag: "String", value: KIT_HEADING_FAMILY }
        : alias(BRAND_COLLECTION, brandVariableName(path, "font-sans"));
    },
  }));
}

/** The hidden `Fuse tokens` variable holding a formula over tokens and metrics for one density mode. */
function perDensityName<Name extends string>(name: Name, mode: Density): `${Name}/${Density}` {
  return `${name}/${mode}`;
}

/** Each density metric's pixels at each density. */
type MetricsByDensity = { readonly [D in Density]: MetricAt };

/**
 * Read each density metric's pixels at each density.
 *
 * @throws Error when a formula reads a metric the catalog lacks, which is a defect in Fuse's
 *   density metrics.
 */
function metricsByDensity(density: readonly DensityMetricEntry[]): MetricsByDensity {
  const at =
    (mode: Density): MetricAt =>
    (name) => {
      const metric = density.find((entry) => entry.name === name);
      if (metric === undefined) {
        throw new Error(
          `The theme catalog has no density metric ${name}, a defect in Fuse's density metrics.`
        );
      }
      return metric.px[mode];
    };
  return { dense: at("dense"), comfortable: at("comfortable") };
}

/**
 * A `Fuse density` variable whose value depends on the density alone: a density metric, or a
 * formula over metrics.
 */
type DensityLength = {
  readonly name: string;
  readonly px: { readonly [D in Density]: number };
  readonly scopes: readonly VariableScope[];
  readonly webSyntax: string;
  readonly description: string;
};

/** Every density metric, then every formula over metrics alone, with its pixels per density. */
function densityLengths(
  density: readonly DensityMetricEntry[],
  metrics: MetricsByDensity,
  formulas: readonly SyncedReading<"density">[]
): readonly DensityLength[] {
  const catalogLengths = density.map((metric): DensityLength => ({
    name: metric.name,
    px: metric.px,
    scopes: DENSITY_SCOPES[metric.metricKind],
    webSyntax: metric.codeSyntax,
    description: metric.description,
  }));
  const formulaLengths = formulas.map(({ name, formula, length, scopes, description }): DensityLength => ({
    name,
    px: { dense: length(metrics.dense), comfortable: length(metrics.comfortable) },
    scopes,
    webSyntax: formula,
    description,
  }));
  return [...catalogLengths, ...formulaLengths];
}

/**
 * Build the variable set for every legal theme in both color schemes and every density.
 *
 * @returns The six Fuse collections with `Fuse themes` retired and `Fuse variant` renamed, or
 *   the variable set rule the projection breaks.
 * @throws Error when the theme catalog meets a token value it cannot resolve, which is a
 *   defect in a Fuse token module.
 */
export function fuseVariableSet(): Result.Result<VariableSet, InvalidVariableSet | AliasCycle> {
  const catalog = resolveThemeCatalog();
  // The token list comes from the first theme; every theme holds the same tokens and rungs.
  const [first] = catalog.themes;
  const metrics = metricsByDensity(catalog.density);
  const formulas = syncedFormulas(first.schemes.light);
  const bound = boundVariables(first.schemes.light, metrics, formulas);
  const lengths = densityLengths(catalog.density, metrics, formulas.density);
  return makeVariableSet(
    [
      primitivesCollection(catalog.primitives),
      brandCollection(catalog, bound),
      segmentCollection(bound),
      identityCollection(bound),
      tokensCollection(bound),
      densityCollection(lengths, formulas.themeAndDensity),
    ],
    RETIRED_COLLECTIONS,
    RENAMED_COLLECTIONS
  );
}

function primitivesCollection(primitives: ResolvedThemeCatalog["primitives"]): CollectionSpec {
  const variables = Object.values(primitives).map((entry: PrimitiveEntry): VariableSpec => ({
    name: entry.name,
    type: VARIABLE_TYPES[entry.kind],
    scopes: paintScopes(entry.paints),
    webSyntax: entry.codeSyntax,
    description: entry.description,
    values: new Map([
      [
        PRIMITIVES_MODE,
        entry.reference === undefined ? literalValue(entry) : primitiveAlias(entry.reference.name),
      ],
    ]),
  }));
  return { name: PRIMITIVES_COLLECTION, modes: [PRIMITIVES_MODE], variables };
}

/**
 * The picker metadata of a hidden collection's variable. Only designers' pickers read scopes and
 * descriptions, and the brand, segment and identity variables are reached through aliases.
 */
const HIDDEN_METADATA = {
  scopes: [],
  webSyntax: undefined,
  description: "",
} as const satisfies Pick<VariableSpec, "scopes" | "webSyntax" | "description">;

/**
 * The identities in the order `Fuse segment` and `Fuse brand` list their variables, branded
 * first. Figma lists a new collection's variables in the order the sync creates them. Branded
 * values differ from brand to brand, while most neutral values repeat across brands, so the
 * branded rows are the ones worth reading first. The `Fuse identity` modes keep
 * `THEME_IDENTITIES` order, so a frame that pins no identity still gets Neutral.
 */
const LISTED_IDENTITIES: readonly ThemeIdentity[] = [
  "branded",
  ...THEME_IDENTITIES.filter((identity) => identity !== "branded"),
];

/**
 * Every scheme, identity and segment, in the order the hidden collections list them. Scheme
 * and segment keep the order of their modes, so light and private, which a frame that pins no
 * mode shows, come first inside their group.
 */
const THEME_PATHS: readonly ThemePath[] = SCHEMES.flatMap((scheme) =>
  LISTED_IDENTITIES.flatMap((identity) => THEME_SEGMENTS.map((segment) => ({ scheme, identity, segment })))
);

/**
 * One variable per bound variable at every theme path, with one mode per brand holding the
 * value of the theme that brand shows at that path.
 */
function brandCollection(catalog: ResolvedThemeCatalog, bound: readonly BoundVariable[]): CollectionSpec {
  const variables = THEME_PATHS.flatMap((path) => {
    const shown = BRAND_CODES.map(
      (brand) => [brandModeName(brand), shownTheme(catalog, path, brand), brand] as const
    );
    return bound.map((variable): VariableSpec => ({
      name: brandVariableName(path, variable.name),
      type: variable.type,
      ...HIDDEN_METADATA,
      values: new Map(
        shown.map(([mode, theme, brand]) => [mode, variable.leafIn(theme.schemes[path.scheme], path, brand)])
      ),
    }));
  });
  return { name: BRAND_COLLECTION, modes: BRAND_CODES.map(brandModeName), variables };
}

/**
 * The theme a brand mode shows at a theme path. A brand that allows the path's segment shows
 * its theme for that segment. A brand pinned to one segment shows its only theme under both
 * segments, because Figma cannot disable a mode; the docs picker moves the segment instead.
 */
function shownTheme(catalog: ResolvedThemeCatalog, path: ThemePath, brand: BrandCode): ResolvedTheme {
  const ofBrand = catalog.themes.filter(
    (theme) => theme.input.identity === path.identity && theme.input.brand === brand
  );
  const shown =
    ofBrand.find((theme) => theme.input.segment === path.segment) ??
    (ofBrand.length === 1 ? ofBrand[0] : undefined);
  if (shown === undefined) {
    throw new Error(
      `The theme catalog has no ${path.identity} theme for brand ${brand} to show under ${path.segment}, a defect in Fuse's theme table.`
    );
  }
  return shown;
}

/**
 * A brand's mode name, its display name. A brand pinned to one segment names that segment, so
 * a designer can tell that the other segment mode repeats it.
 */
function brandModeName(code: BrandCode): string {
  const { displayName, segments } = BRANDS[code];
  const [only, ...others] = segments;
  return others.length === 0 ? `${displayName} (${only} only)` : displayName;
}

/** One variable per bound variable for each scheme and identity, aliasing the brand leaf of each segment. */
function segmentCollection(bound: readonly BoundVariable[]): CollectionSpec {
  const variables = SCHEMES.flatMap((scheme) =>
    LISTED_IDENTITIES.flatMap((identity) =>
      bound.map((variable): VariableSpec => ({
        name: segmentVariableName(scheme, identity, variable.name),
        type: variable.type,
        ...HIDDEN_METADATA,
        values: new Map(
          THEME_SEGMENTS.map((segment) => [
            SEGMENT_MODES[segment],
            alias(BRAND_COLLECTION, brandVariableName({ scheme, identity, segment }, variable.name)),
          ])
        ),
      }))
    )
  );
  return {
    name: SEGMENT_COLLECTION,
    modes: THEME_SEGMENTS.map((segment) => SEGMENT_MODES[segment]),
    variables,
  };
}

/** One variable per bound variable for each scheme, aliasing the segment variable of each identity. */
function identityCollection(bound: readonly BoundVariable[]): CollectionSpec {
  const variables = SCHEMES.flatMap((scheme) =>
    bound.map((variable): VariableSpec => ({
      name: identityVariableName(scheme, variable.name),
      type: variable.type,
      ...HIDDEN_METADATA,
      values: new Map(
        THEME_IDENTITIES.map((identity) => [
          IDENTITY_MODES[identity],
          alias(SEGMENT_COLLECTION, segmentVariableName(scheme, identity, variable.name)),
        ])
      ),
    }))
  );
  return {
    name: IDENTITY_COLLECTION,
    modes: THEME_IDENTITIES.map((identity) => IDENTITY_MODES[identity]),
    variables,
  };
}

function tokensCollection(bound: readonly BoundVariable[]): CollectionSpec {
  const variables = bound.map((variable): VariableSpec => ({
    name: variable.name,
    type: variable.type,
    scopes: variable.scopes,
    webSyntax: variable.webSyntax,
    description: variable.description,
    values: new Map(
      SCHEMES.map((scheme) => [
        SCHEME_MODES[scheme],
        alias(IDENTITY_COLLECTION, identityVariableName(scheme, variable.name)),
      ])
    ),
  }));
  return { name: TOKENS_COLLECTION, modes: SCHEMES.map((scheme) => SCHEME_MODES[scheme]), variables };
}

/** The `Fuse identity` variable for one bound variable in one scheme. */
function identityVariableName(scheme: ResolvedColorScheme, name: string): string {
  return `${scheme}/${name}`;
}

/** The `Fuse segment` variable for one bound variable in one scheme and identity. */
function segmentVariableName(scheme: ResolvedColorScheme, identity: ThemeIdentity, name: string): string {
  return `${scheme}/${identity}/${name}`;
}

/** The `Fuse brand` variable holding one bound variable's value at a theme path. */
function brandVariableName(path: ThemePath, name: string): string {
  return `${path.scheme}/${path.identity}/${path.segment}/${name}`;
}

/**
 * Dense headings use fixed values. Comfortable falls through to the frame's theme,
 * just as the CSS fallback reads the heading's nearest theme scope.
 */
function headingVariables(): readonly VariableSpec[] {
  const scopes = {
    size: DENSITY_SCOPES.fontSize,
    leading: DENSITY_SCOPES.lineHeight,
    weight: FONT_SCOPES.fontWeight,
  };
  return DENSE_HEADINGS.flatMap((heading) =>
    (["size", "leading", "weight"] as const).map((field): VariableSpec => {
      const role = `heading-${String(heading.level)}-${field}`;
      return {
        name: role,
        type: "FLOAT",
        scopes: scopes[field],
        webSyntax: `var(--dense-${role}, var(--${role}))`,
        description: `Heading ${String(heading.level)} ${field}. Comfortable uses the theme role ${role}.`,
        values: new Map<string, VariableValue>([
          [DENSITY_MODES.dense, { _tag: "Float", value: heading[field] }],
          [DENSITY_MODES.comfortable, alias(TOKENS_COLLECTION, role)],
        ]),
      };
    })
  );
}

/**
 * One FLOAT variable per density metric, named after its custom property, and one per formula
 * over metrics or over tokens and metrics. Dense and Comfortable hold a metric's literals, and
 * a formula over metrics alone takes the same shape. A formula over tokens and metrics aliases
 * its hidden `Fuse tokens` value for each mode instead, which takes the frame's theme. A
 * metric's kind decides its scopes. Dense comes first, so a frame that pins no density gets it.
 */
function densityCollection(
  lengths: readonly DensityLength[],
  themed: readonly SyncedReading<"theme and density">[]
): CollectionSpec {
  const literal = lengths.map((length): VariableSpec => ({
    name: length.name,
    type: VARIABLE_TYPES.dimension,
    scopes: length.scopes,
    webSyntax: length.webSyntax,
    description: length.description,
    values: new Map<string, VariableValue>(
      DENSITIES.map((mode): [string, VariableValue] => [
        DENSITY_MODES[mode],
        { _tag: "Float", value: length.px[mode] },
      ])
    ),
  }));
  const aliased = themed.map(({ name, formula, scopes, description }): VariableSpec => ({
    name,
    type: VARIABLE_TYPES.dimension,
    scopes,
    webSyntax: formula,
    description,
    values: new Map(
      DENSITIES.map((mode) => [DENSITY_MODES[mode], alias(TOKENS_COLLECTION, perDensityName(name, mode))])
    ),
  }));
  return {
    name: DENSITY_COLLECTION,
    modes: DENSITIES.map((mode) => DENSITY_MODES[mode]),
    variables: [...literal, ...headingVariables(), ...aliased],
  };
}

/**
 * The `Fuse brand` value of one entry at a theme path. A reference becomes an alias, which
 * `makeVariableSet` later checks has the same type, and anything else is the entry's literal.
 * CSS resolves `var(--role)` against the element's own scope, so a role reference means the
 * role at the same path, and a primitive reference means the primitive.
 */
function leafValue(entry: TokenEntry | RungEntry, path: ThemePath): VariableValue {
  if (entry.reference === undefined) {
    return literalValue(entry);
  }
  return entry.reference.space === "primitive"
    ? primitiveAlias(entry.reference.name)
    : alias(BRAND_COLLECTION, brandVariableName(path, entry.reference.name));
}

/**
 * A resolved literal in Figma's form for its kind. Figma dimensions are unitless pixels, and
 * font weights are the CSS number.
 */
function literalValue(entry: AnyEntry): LiteralValue {
  switch (entry.kind) {
    case "color": {
      const { r, g, b, alpha } = entry.value;
      return { _tag: "Color", color: { r, g, b, a: alpha } };
    }
    case "dimension":
      return { _tag: "Float", value: entry.value };
    case "fontWeight":
      return { _tag: "Float", value: entry.value };
  }
}

function primitiveAlias(name: PrimitiveName): AliasValue {
  return alias(PRIMITIVES_COLLECTION, name);
}

function alias(collection: string, variable: string): AliasValue {
  return { _tag: "Alias", target: { collection, variable } };
}
