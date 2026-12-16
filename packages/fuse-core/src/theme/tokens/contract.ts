import type { ThemeIdentity } from "../theme-input";
import {
  BRAND_RAMP_DESCRIPTIONS,
  BRAND_RAMP_KINDS,
  BRAND_RAMP_PAINTS,
  BRAND_RAMP_TOKEN_NAMES,
} from "./brand-ramps";

export const TOKEN_NAMES = [
  "background",
  "foreground",
  // The container roles: card, popover, dialog and panel. `--surface` is the color of the fill an
  // element sits on; chart cut-outs read it, falling back to `background`. Beside it the container
  // states `--surface-muted-foreground`, the muted text paired with that fill, which the text on a
  // chart's chips reads. The `fuse/container-surface` lint rule holds every container that paints
  // one of these roles to `--surface`, and `fuse/surface-muted-foreground` requires the companion.
  "card",
  "card-foreground",
  "card-soft",
  "card-soft-foreground",
  "popover",
  "popover-foreground",
  "dialog",
  "dialog-foreground",
  "panel",
  "panel-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "feature",
  "feature-bright",
  "feature-foreground",
  "primary",
  "primary-foreground",
  "primary-soft",
  "primary-soft-foreground",
  "secondary",
  "secondary-foreground",
  "secondary-hover",
  "secondary-soft",
  "secondary-soft-foreground",
  "brand",
  "brand-foreground",
  "brand-ink",
  "error",
  "error-foreground",
  "error-soft",
  "error-soft-foreground",
  "info",
  "info-foreground",
  "info-soft",
  "info-soft-foreground",
  "success",
  "success-foreground",
  "success-soft",
  "success-soft-foreground",
  "warning",
  "warning-foreground",
  "warning-soft",
  "warning-soft-foreground",
  "destructive",
  "destructive-foreground",
  "border",
  "input",
  "ring",
  "card-border",
  "card-section-divider",
  "card-shadow",
  "button-outline",
  "selection-border",
  "selection-checked-border",
  "selection-divider",
  "selection-checked-divider",
  "selection-disabled-background",
  "selection-disabled-hatch",
  "selection-disabled-foreground",
  "toggle-pressed",
  "toggle-pressed-foreground",
  "sidebar",
  "sidebar-foreground",
  "sidebar-accent",
  "sidebar-accent-foreground",
  "sidebar-border",
  "sidebar-ring",
  "sidebar-brand",
  "sidebar-brand-foreground",
  "right-panel",
  "right-panel-foreground",
  "chart-1",
  "chart-2",
  "chart-3",
  "chart-4",
  "chart-5",
  "chart-6",
  "chart-7",
  "chart-8",
  "chart-1-foreground",
  "chart-2-foreground",
  "chart-3-foreground",
  "chart-4-foreground",
  "chart-5-foreground",
  "chart-6-foreground",
  "chart-7-foreground",
  "chart-8-foreground",
  "chart-other",
  "chart-other-foreground",
  "chart-seq-1",
  "chart-seq-2",
  "chart-seq-3",
  "chart-seq-4",
  "chart-seq-5",
  "chart-seq-6",
  "chart-seq-7",
  "chart-diverging-1",
  "chart-diverging-2",
  "chart-diverging-3",
  "chart-diverging-4",
  "chart-diverging-5",
  "chart-diverging-6",
  "chart-diverging-7",
  "chart-sentiment-positive",
  "chart-sentiment-negative",
  "sh-identifier",
  "sh-keyword",
  "sh-string",
  "sh-class",
  "sh-property",
  "sh-entity",
  "sh-jsxliterals",
  "sh-sign",
  "sh-comment",
  ...BRAND_RAMP_TOKEN_NAMES,
  "radius",
  "radius-button",
  "radius-field",
  "radius-step",
  "button-outline-width",
  "selection-title-weight",
  "heading-1-size",
  "heading-1-leading",
  "heading-1-weight",
  "heading-2-size",
  "heading-2-leading",
  "heading-2-weight",
  "heading-3-size",
  "heading-3-leading",
  "heading-3-weight",
  "heading-4-size",
  "heading-4-leading",
  "heading-4-weight",
  "heading-5-size",
  "heading-5-leading",
  "heading-5-weight",
  "heading-6-size",
  "heading-6-leading",
  "heading-6-weight",
] as const;

export type TokenName = (typeof TOKEN_NAMES)[number];

export type TokenContract = {
  [Name in TokenName]: string;
};

/**
 * A derived role, mixed from one composed role toward another in OKLCH. `derived-tokens.ts`
 * reads the entry twice. Composition computes the literal that the catalog, the docs and
 * design tools store, and the CSS emitter writes the matching `color-mix()`.
 */
export type OklchMixRole = {
  /** The tag for a role the CSS emitter writes as a live `color-mix()`. */
  readonly _tag: "OklchMix";
  /** The role the mix starts from. */
  readonly from: TokenName;
  /** The role the mix moves toward. */
  readonly toward: TokenName;
  /** The share of `toward` in percent, as CSS `color-mix()` spells it. */
  readonly percent: number;
};

/**
 * A derived role that composition computes at build time from the roles it reads. Per theme,
 * composition picks either a literal color or an alias of a source, such as `var(--brand)`, and
 * theme rules declare that choice. A literal does not follow a host override of a source, and an
 * alias does.
 */
export type ComposedRole = {
  /** The tag for a role the CSS emitter writes as its composed value. */
  readonly _tag: "Composed";
  /** Every role the computation reads. */
  readonly sources: readonly TokenName[];
};

/** How the pipeline derives a role, and so how the CSS emitter declares it. */
export type DerivedRole = OklchMixRole | ComposedRole;

/**
 * The roles the pipeline computes from other composed roles instead of reading them from
 * a layer, each with the only roles it reads. The reset closure reads the same entry, so a
 * scope that resets a source always resets the derived role too.
 */
export const DERIVED_ROLES = {
  // The secondary Button hover, which the recipe used to spell as an inline color-mix().
  "secondary-hover": { _tag: "OklchMix", from: "secondary", toward: "foreground", percent: 5 },
  // The brand as text on the page and on a Card, stepped to 4.5:1 on both. See `brand-ink.ts`.
  "brand-ink": { _tag: "Composed", sources: ["brand", "background", "card"] },
  // The brand on the sidebar, stepped to 4.5:1 there, and the text on its fill. See
  // `sidebar-brand.ts`.
  "sidebar-brand": { _tag: "Composed", sources: ["brand", "sidebar"] },
  "sidebar-brand-foreground": {
    _tag: "Composed",
    sources: ["brand", "brand-foreground", "sidebar", "sidebar-foreground"],
  },
  // The text on a chart mark that carries a direct label: white or neutral 950, whichever
  // contrasts more with the mark, at 4.5:1 or more. See `chart-foreground.ts`.
  "chart-1-foreground": { _tag: "Composed", sources: ["chart-1"] },
  "chart-2-foreground": { _tag: "Composed", sources: ["chart-2"] },
  "chart-3-foreground": { _tag: "Composed", sources: ["chart-3"] },
  "chart-4-foreground": { _tag: "Composed", sources: ["chart-4"] },
  "chart-5-foreground": { _tag: "Composed", sources: ["chart-5"] },
  "chart-6-foreground": { _tag: "Composed", sources: ["chart-6"] },
  "chart-7-foreground": { _tag: "Composed", sources: ["chart-7"] },
  "chart-8-foreground": { _tag: "Composed", sources: ["chart-8"] },
  "chart-other-foreground": { _tag: "Composed", sources: ["chart-other"] },
} as const satisfies Partial<Record<TokenName, DerivedRole>>;

/** A role the pipeline computes from other composed roles. */
export type DerivedTokenName = keyof typeof DERIVED_ROLES;

/** A role a palette, sheet, pointer or the defaults assign directly. */
export type LayerTokenName = Exclude<TokenName, DerivedTokenName>;

/** Every role a layer can assign, each with a value. It is a composed theme before derivation. */
export type LayerTokens = Pick<TokenContract, LayerTokenName>;

/**
 * The roles one layer assigns. A derived role is not assignable, so a layer cannot set a
 * value that composition would overwrite.
 */
export type TokenLayer = Partial<LayerTokens>;

/**
 * Whether the pipeline computes this role rather than reading it from a layer.
 *
 * @param name - A contract token name.
 * @returns `true` for a derived role.
 */
export function isDerivedTokenName(name: TokenName): name is DerivedTokenName {
  return Object.hasOwn(DERIVED_ROLES, name);
}

function isLayerTokenName(name: TokenName): name is LayerTokenName {
  return !isDerivedTokenName(name);
}

/**
 * The roles a derived role reads, straight from its `DERIVED_ROLES` entry.
 *
 * @param name - A derived role.
 * @returns The roles its value is computed from.
 */
export function derivedRoleSources(name: DerivedTokenName): readonly LayerTokenName[] {
  const role = DERIVED_ROLES[name];
  return role._tag === "OklchMix" ? [role.from, role.toward] : role.sources;
}

/** Every role a layer can assign, in `TOKEN_NAMES` order. */
const LAYER_TOKEN_NAMES: readonly LayerTokenName[] = TOKEN_NAMES.filter(isLayerTokenName);

/** What a token's CSS value holds, which decides how exporters translate it. */
export type TokenKind = "color" | "dimension" | "fontWeight";

/**
 * The kind of every token. A new token without a kind fails to compile, so no exporter
 * can file it under a default.
 */
export const TOKEN_KINDS = {
  background: "color",
  foreground: "color",
  card: "color",
  "card-foreground": "color",
  "card-soft": "color",
  "card-soft-foreground": "color",
  popover: "color",
  "popover-foreground": "color",
  dialog: "color",
  "dialog-foreground": "color",
  panel: "color",
  "panel-foreground": "color",
  muted: "color",
  "muted-foreground": "color",
  accent: "color",
  "accent-foreground": "color",
  feature: "color",
  "feature-bright": "color",
  "feature-foreground": "color",
  primary: "color",
  "primary-foreground": "color",
  "primary-soft": "color",
  "primary-soft-foreground": "color",
  secondary: "color",
  "secondary-foreground": "color",
  "secondary-hover": "color",
  "secondary-soft": "color",
  "secondary-soft-foreground": "color",
  brand: "color",
  "brand-foreground": "color",
  "brand-ink": "color",
  error: "color",
  "error-foreground": "color",
  "error-soft": "color",
  "error-soft-foreground": "color",
  info: "color",
  "info-foreground": "color",
  "info-soft": "color",
  "info-soft-foreground": "color",
  success: "color",
  "success-foreground": "color",
  "success-soft": "color",
  "success-soft-foreground": "color",
  warning: "color",
  "warning-foreground": "color",
  "warning-soft": "color",
  "warning-soft-foreground": "color",
  destructive: "color",
  "destructive-foreground": "color",
  border: "color",
  input: "color",
  ring: "color",
  "card-border": "color",
  "card-section-divider": "color",
  "card-shadow": "color",
  "button-outline": "color",
  "selection-border": "color",
  "selection-checked-border": "color",
  "selection-divider": "color",
  "selection-checked-divider": "color",
  "selection-disabled-background": "color",
  "selection-disabled-hatch": "color",
  "selection-disabled-foreground": "color",
  "toggle-pressed": "color",
  "toggle-pressed-foreground": "color",
  sidebar: "color",
  "sidebar-foreground": "color",
  "sidebar-accent": "color",
  "sidebar-accent-foreground": "color",
  "sidebar-border": "color",
  "sidebar-ring": "color",
  "sidebar-brand": "color",
  "sidebar-brand-foreground": "color",
  "right-panel": "color",
  "right-panel-foreground": "color",
  "chart-1": "color",
  "chart-2": "color",
  "chart-3": "color",
  "chart-4": "color",
  "chart-5": "color",
  "chart-6": "color",
  "chart-7": "color",
  "chart-8": "color",
  "chart-1-foreground": "color",
  "chart-2-foreground": "color",
  "chart-3-foreground": "color",
  "chart-4-foreground": "color",
  "chart-5-foreground": "color",
  "chart-6-foreground": "color",
  "chart-7-foreground": "color",
  "chart-8-foreground": "color",
  "chart-other": "color",
  "chart-other-foreground": "color",
  "chart-seq-1": "color",
  "chart-seq-2": "color",
  "chart-seq-3": "color",
  "chart-seq-4": "color",
  "chart-seq-5": "color",
  "chart-seq-6": "color",
  "chart-seq-7": "color",
  "chart-diverging-1": "color",
  "chart-diverging-2": "color",
  "chart-diverging-3": "color",
  "chart-diverging-4": "color",
  "chart-diverging-5": "color",
  "chart-diverging-6": "color",
  "chart-diverging-7": "color",
  "chart-sentiment-positive": "color",
  "chart-sentiment-negative": "color",
  "sh-identifier": "color",
  "sh-keyword": "color",
  "sh-string": "color",
  "sh-class": "color",
  "sh-property": "color",
  "sh-entity": "color",
  "sh-jsxliterals": "color",
  "sh-sign": "color",
  "sh-comment": "color",
  ...BRAND_RAMP_KINDS,
  radius: "dimension",
  "radius-button": "dimension",
  "radius-field": "dimension",
  "radius-step": "dimension",
  "button-outline-width": "dimension",
  "selection-title-weight": "fontWeight",
  "heading-1-size": "dimension",
  "heading-1-leading": "dimension",
  "heading-1-weight": "fontWeight",
  "heading-2-size": "dimension",
  "heading-2-leading": "dimension",
  "heading-2-weight": "fontWeight",
  "heading-3-size": "dimension",
  "heading-3-leading": "dimension",
  "heading-3-weight": "fontWeight",
  "heading-4-size": "dimension",
  "heading-4-leading": "dimension",
  "heading-4-weight": "fontWeight",
  "heading-5-size": "dimension",
  "heading-5-leading": "dimension",
  "heading-5-weight": "fontWeight",
  "heading-6-size": "dimension",
  "heading-6-leading": "dimension",
  "heading-6-weight": "fontWeight",
} as const satisfies Record<TokenName, TokenKind>;

/**
 * Whether a name is a contract token.
 *
 * @param name - Any name, such as a custom property without its `--`.
 * @returns `true` when the name is a contract token.
 */
export function isTokenName(name: string): name is TokenName {
  return Object.hasOwn(TOKEN_KINDS, name);
}

/** A contract token whose value is a color. */
export type ColorTokenName = {
  [Name in TokenName]: (typeof TOKEN_KINDS)[Name] extends "color" ? Name : never;
}[TokenName];

/**
 * Where a color is painted. A `surface` fills an area, such as a card or a badge. An `ink`
 * colors text and the icons that take the text color through `currentColor`. A `line` draws a
 * border, ring, outline or divider.
 */
export type TokenPaint = "surface" | "ink" | "line";

/**
 * Where Fuse paints each color role. Exporters read it to offer a role only where it belongs, such
 * as the Figma sync's picker scopes. A role no component paints takes the paints its name and the
 * docs demos give it. A new color token without an entry fails to compile.
 */
export const TOKEN_PAINTS = {
  background: ["surface", "ink", "line"],
  foreground: ["surface", "ink", "line"],
  card: ["surface"],
  "card-foreground": ["ink"],
  "card-soft": ["surface"],
  "card-soft-foreground": ["ink"],
  popover: ["surface"],
  "popover-foreground": ["ink"],
  dialog: ["surface"],
  "dialog-foreground": ["ink"],
  panel: ["surface"],
  "panel-foreground": ["ink"],
  // A ring PieChart strokes its track in it.
  muted: ["surface", "line"],
  "muted-foreground": ["surface", "ink", "line"],
  accent: ["surface"],
  "accent-foreground": ["ink"],
  feature: ["surface"],
  "feature-bright": ["surface"],
  // Not text-grade, so Fuse fills accent shapes with it and never sets text in it.
  "feature-foreground": ["surface"],
  primary: ["surface", "ink", "line"],
  "primary-foreground": ["surface", "ink"],
  "primary-soft": ["surface"],
  // This and the four status soft foregrounds also draw the focus ring on their fill, routed into
  // `--ring` by the default Accordion item, status Toasts and the info and warning Alerts.
  "primary-soft-foreground": ["ink", "line"],
  secondary: ["surface", "line"],
  "secondary-foreground": ["ink"],
  "secondary-hover": ["surface"],
  "secondary-soft": ["surface"],
  "secondary-soft-foreground": ["ink"],
  brand: ["surface", "ink"],
  "brand-foreground": ["ink"],
  "brand-ink": ["ink"],
  error: ["surface", "ink", "line"],
  "error-foreground": ["ink"],
  "error-soft": ["surface"],
  "error-soft-foreground": ["ink", "line"],
  info: ["surface", "ink", "line"],
  "info-foreground": ["ink"],
  "info-soft": ["surface"],
  "info-soft-foreground": ["ink", "line"],
  success: ["surface", "ink", "line"],
  "success-foreground": ["ink"],
  "success-soft": ["surface"],
  "success-soft-foreground": ["ink", "line"],
  warning: ["surface", "ink", "line"],
  "warning-foreground": ["ink"],
  "warning-soft": ["surface"],
  "warning-soft-foreground": ["ink", "line"],
  // No component reads it. The docs demos fill and outline with it.
  destructive: ["surface", "line"],
  "destructive-foreground": ["ink"],
  border: ["surface", "line"],
  input: ["surface", "line"],
  ring: ["line"],
  "card-border": ["line"],
  "card-section-divider": ["line"],
  // Card casts it in a shadow, and no paint names an effect, so the Figma sync offers it in no
  // picker.
  "card-shadow": [],
  "button-outline": ["line"],
  "selection-border": ["line"],
  "selection-checked-border": ["line"],
  "selection-divider": ["line"],
  "selection-checked-divider": ["line"],
  "selection-disabled-background": ["surface"],
  // The stripes are 8px bands of a background gradient, not hairlines.
  "selection-disabled-hatch": ["surface"],
  "selection-disabled-foreground": ["ink"],
  "toggle-pressed": ["surface"],
  "toggle-pressed-foreground": ["ink"],
  sidebar: ["surface"],
  "sidebar-foreground": ["ink"],
  // The outline Sidebar button draws a 1px shadow ring in it on hover, which the paint
  // contract cannot read, because no paint names a shadow.
  "sidebar-accent": ["surface", "line"],
  "sidebar-accent-foreground": ["ink"],
  "sidebar-border": ["surface", "line"],
  "sidebar-ring": ["line"],
  "sidebar-brand": ["surface", "ink"],
  "sidebar-brand-foreground": ["ink"],
  "right-panel": ["surface"],
  "right-panel-foreground": ["ink"],
  "chart-1": ["surface"],
  "chart-2": ["surface"],
  "chart-3": ["surface"],
  "chart-4": ["surface"],
  "chart-5": ["surface"],
  "chart-6": ["surface"],
  "chart-7": ["surface"],
  "chart-8": ["surface"],
  "chart-1-foreground": ["ink"],
  "chart-2-foreground": ["ink"],
  "chart-3-foreground": ["ink"],
  "chart-4-foreground": ["ink"],
  "chart-5-foreground": ["ink"],
  "chart-6-foreground": ["ink"],
  "chart-7-foreground": ["ink"],
  "chart-8-foreground": ["ink"],
  "chart-other": ["surface"],
  "chart-other-foreground": ["ink"],
  "chart-seq-1": ["surface"],
  "chart-seq-2": ["surface"],
  "chart-seq-3": ["surface"],
  "chart-seq-4": ["surface"],
  "chart-seq-5": ["surface"],
  "chart-seq-6": ["surface"],
  "chart-seq-7": ["surface"],
  "chart-diverging-1": ["surface"],
  "chart-diverging-2": ["surface"],
  "chart-diverging-3": ["surface"],
  "chart-diverging-4": ["surface"],
  "chart-diverging-5": ["surface"],
  "chart-diverging-6": ["surface"],
  "chart-diverging-7": ["surface"],
  "chart-sentiment-positive": ["surface"],
  "chart-sentiment-negative": ["surface"],
  "sh-identifier": ["ink"],
  "sh-keyword": ["ink"],
  "sh-string": ["ink"],
  "sh-class": ["ink"],
  "sh-property": ["ink"],
  "sh-entity": ["ink"],
  "sh-jsxliterals": ["ink"],
  "sh-sign": ["ink"],
  "sh-comment": ["ink"],
  ...BRAND_RAMP_PAINTS,
} as const satisfies Record<ColorTokenName, readonly TokenPaint[]>;

/**
 * Whether a name is a contract token that holds a color.
 *
 * @param name - Any name, such as a custom property without its `--`.
 * @returns `true` when the name is a contract token whose kind is `color`.
 */
export function isColorTokenName(name: string): name is ColorTokenName {
  return Object.hasOwn(TOKEN_PAINTS, name);
}

/**
 * What each contract token is for, in one or two sentences for a designer picking a variable. Each
 * names the rule a designer could break, where the code states one, such as a pair that is not
 * text-grade or a value that turns transparent in an identity. Exporters, such as the Figma sync,
 * and the docs token list show it. A new token without one fails to compile. No description
 * contains `& < > " '`, which the Figma sync refuses. `descriptionProblem` in
 * `packages/fuse-figma/src/variable-set.ts` has that check.
 */
// oxlint-disable-next-line elmera/no-raw-class-map -- the values are prose for designers, not classes; "text-grade" reads as a text- utility
export const TOKEN_DESCRIPTIONS = {
  background:
    "The page fill. Branded light themes tint it with the brand, so a card stands out on it by its fill.",
  foreground:
    "Body text and icons on the page, text-grade on background and muted. Tooltips fill with it and set their text in background.",
  card: "The fill of Card, a card Accordion item, selection rows, checkboxes, field boxes and the active Tabs trigger. Set text on it in card-foreground.",
  "card-foreground": "Text and icons on card, text-grade on it.",
  "card-soft":
    "A softer card fill. Set text on it in card-soft-foreground, and muted-foreground also stays text-grade on it.",
  "card-soft-foreground": "Text and icons on card-soft, text-grade on it.",
  popover:
    "The fill of anchored popups, such as Popover, Select and menu lists. Set text on it in popover-foreground.",
  "popover-foreground": "Text and icons in anchored popups, on popover.",
  dialog:
    "The fill of Dialog, AlertDialog and Sheet. Branded light themes fill it with the page tint, and neutral and dark themes use popover.",
  "dialog-foreground": "Text and icons in Dialog, AlertDialog and Sheet, text-grade on dialog.",
  panel:
    "The fill of Frame panels, framed Table cells, the bordered VerticalTable box, the default Alert and the outline Item, the content surfaces a chart rests on. Light themes alias card, so a panel is white like a Card, and dark themes alias background.",
  "panel-foreground": "Text and icons on panel, text-grade on it.",
  muted:
    "A quiet fill for hover tints, the Tabs list track, Skeleton and Kbd, and the track of a ring PieChart. Text on it takes foreground or muted-foreground.",
  "muted-foreground":
    "Secondary text, such as descriptions, placeholders and captions, text-grade on background, muted, card, card-soft, dialog and panel. It also draws the edge of an unchecked Checkbox, Radio and Switch.",
  accent: "The fill of a highlighted row in menus, Select, Combobox and Command, one step off popover.",
  "accent-foreground": "Text and icons on a highlighted accent row.",
  feature: "The fill of promo and hero panels. Use accent for a subtle hover tint instead.",
  "feature-bright": "A second fill for promo and hero panels, beside feature.",
  "feature-foreground":
    "Accent shapes and illustration details on a feature panel. It is not text-grade, so Fuse never sets text in it.",
  primary:
    "The main action color: the default Button, checked Checkbox, Radio and Switch, selected calendar days and link text. Set text on it in primary-foreground.",
  "primary-foreground":
    "Text and icons on primary, text-grade on it. It also fills the dot of a checked Radio.",
  "primary-soft": "The fill of a default Accordion item. Set text on it in primary-soft-foreground.",
  "primary-soft-foreground":
    "Text and icons on primary-soft, text-grade on it. A default Accordion item also draws its focus ring in it.",
  secondary: "The fill of the secondary Button and Badge. Set text on it in secondary-foreground.",
  "secondary-foreground": "Text and icons on secondary and secondary-hover, text-grade on both.",
  "secondary-hover":
    "The hover fill of the secondary Button, secondary mixed toward foreground. Fuse computes it, so no theme sets it.",
  "secondary-soft": "The soft companion of secondary. Set text on it in secondary-soft-foreground.",
  "secondary-soft-foreground": "Text and icons on secondary-soft, text-grade on it.",
  brand:
    "The identity color of the theme for brand shapes and logos, with no text-contrast floor, which points at the brand-* primitive of the theme brand. Set brand-colored text in brand-ink, or sidebar-brand on the Sidebar, and a control that carries text in primary and primary-foreground.",
  "brand-foreground":
    "The foreground of a brand fill, which points at the brand-*-foreground primitive of the theme brand. It is not text-grade and holds no contrast floor on brand, so set brand-colored text in brand-ink and a control that carries text in primary and primary-foreground.",
  "brand-ink":
    "The brand as text on the page and on a Card, stepped until it holds 4.5:1 on both. A brand that already does keeps the brand alias. Fuse computes it, so no theme sets it.",
  error:
    "The error status color: field errors, the invalid field border and ring, and destructive buttons and badges. It is text-grade on background, card and card-soft.",
  "error-foreground": "Text and icons on an error fill, text-grade on it.",
  "error-soft": "The tinted error fill of a Badge and a Toast. Set text on it in error-soft-foreground.",
  "error-soft-foreground":
    "Text and icons on error-soft, text-grade on it. An error Toast also draws its focus ring in it.",
  info: "The info status color for text, borders and fills of Alert and Badge. It is text-grade on background, card and card-soft.",
  "info-foreground": "Text and icons on an info fill, text-grade on it.",
  "info-soft":
    "The tinted info fill of an Alert, a Badge and a Toast. Set text on it in info-soft-foreground.",
  "info-soft-foreground":
    "Text and icons on info-soft, text-grade on it. Info Alerts and Toasts also draw their focus ring in it.",
  success:
    "The success status color for text, borders and fills of Alert, Badge, Button and Meter. It is text-grade on background, card and card-soft.",
  "success-foreground": "Text and icons on a success fill, text-grade on it.",
  "success-soft":
    "The tinted success fill of a Badge and a Toast. Set text on it in success-soft-foreground.",
  "success-soft-foreground":
    "Text and icons on success-soft, text-grade on it. A success Toast also draws its focus ring in it.",
  warning:
    "The warning status color for text, borders and fills of Alert, Badge and Meter. It is text-grade on background, card and card-soft.",
  "warning-foreground": "Text and icons on a warning fill, text-grade on it.",
  "warning-soft":
    "The tinted warning fill of an Alert, a Badge and a Toast. Set text on it in warning-soft-foreground.",
  "warning-soft-foreground":
    "Text and icons on warning-soft, text-grade on it. Warning Alerts and Toasts also draw their focus ring in it.",
  destructive:
    "An alias of error that no Fuse component reads. Destructive buttons and badges draw in error, so bind error instead.",
  "destructive-foreground":
    "An alias of error-foreground that no Fuse component reads. Bind error-foreground instead.",
  border:
    "Hairline borders, separators and dividers, such as the edges of Popover, Table and Kbd and the Separator line.",
  input:
    "The border of text fields, Select, NumberField and Toggle, and the fill of a disabled field at reduced alpha. Light input can fall under 3:1 on the page, so selection controls draw their edge in muted-foreground.",
  ring: "The focus ring, a neutral gray that holds 3:1 on the page, cards, dialog and muted. Status Toasts, the info and warning Alerts and default Accordion items swap in their soft foreground.",
  "card-border":
    "The edge of a Card and a card Accordion item. Neutral themes draw it in border, and branded themes make it transparent.",
  "card-section-divider":
    "The 1px line between stacked Card.Section parts, edge to edge. Neutral themes draw it in border, and branded themes in the page background, so a white card reads as segments.",
  "card-shadow":
    "The color of the small shadow under a Card. Neutral themes cast it in black at 5%, and branded themes make it transparent.",
  "button-outline":
    "The border of the outline Button, at button-outline-width. Neutral themes draw it in border, and branded themes in foreground.",
  "selection-border":
    "The resting edge of a selection row, RadioItem or CheckboxItem. Neutral themes draw it in border, and branded themes make it transparent.",
  "selection-checked-border":
    "The edge of a checked selection row. Neutral themes draw it in primary, and branded themes keep the resting edge, so the control alone shows the choice.",
  "selection-divider":
    "The line between two stacked selection rows. Neutral themes draw the edge of the row itself, and branded themes a border line.",
  "selection-checked-divider": "The line above and below a checked row in a stack of selection rows.",
  "selection-disabled-background":
    "The fill of a disabled selection row. Neutral themes fill it with muted, and branded themes keep the card fill.",
  "selection-disabled-hatch":
    "The stripe color of the hatch on a disabled selection row. Neutral themes stripe it in a faint black, and branded themes make it transparent.",
  "selection-disabled-foreground":
    "The label text of a disabled selection row. It is not text-grade. Neutral themes set it in foreground, and branded themes in muted-foreground.",
  "toggle-pressed":
    "The fill of a pressed Toggle and ToggleGroup item. Neutral themes fill it with muted, and branded themes with primary, so it stands apart from the tinted page. Set text on it in toggle-pressed-foreground.",
  "toggle-pressed-foreground":
    "The label text and icons of a pressed Toggle and ToggleGroup item, text-grade on toggle-pressed. Neutral themes set it in foreground, and branded themes in primary-foreground.",
  sidebar: "The fill of the Sidebar. Set text on it in sidebar-foreground.",
  "sidebar-foreground": "Text and icons on the Sidebar.",
  "sidebar-accent":
    "The fill of a hovered or active Sidebar item. Set text on it in sidebar-accent-foreground.",
  "sidebar-accent-foreground": "Text and icons on a hovered or active Sidebar item.",
  "sidebar-border": "The edge and separators of the Sidebar, and the line its rail shows on hover.",
  "sidebar-ring": "The focus ring inside the Sidebar, an alias of ring.",
  "sidebar-brand":
    "The brand on the Sidebar, stepped until it holds 4.5:1 there. Use it for brand text on the Sidebar and for fills behind text. Fuse computes it, so no theme sets it.",
  "sidebar-brand-foreground":
    "Text and icons on a sidebar-brand fill, text-grade on it. Fuse computes it, so no theme sets it.",
  "right-panel": "The fill of a right-hand app panel. No Fuse component reads it.",
  "right-panel-foreground": "Text and icons on right-panel. No Fuse component reads it.",
  "chart-1":
    "The first categorical chart slot, which gives a series its identity. Series take the slots in a fixed cyclic order.",
  "chart-2":
    "The second categorical chart slot, which gives a series its identity. Series take the slots in a fixed cyclic order.",
  "chart-3":
    "The third categorical chart slot, which gives a series its identity. Series take the slots in a fixed cyclic order.",
  "chart-4":
    "The fourth categorical chart slot, which gives a series its identity. Series take the slots in a fixed cyclic order.",
  "chart-5":
    "The fifth categorical chart slot, which gives a series its identity. Series take the slots in a fixed cyclic order.",
  "chart-6":
    "The sixth categorical chart slot, which gives a series its identity. Series take the slots in a fixed cyclic order.",
  "chart-7":
    "The seventh categorical chart slot, which gives a series its identity. Series take the slots in a fixed cyclic order.",
  "chart-8":
    "The eighth categorical chart slot, which gives a series its identity. Series take the slots in a fixed cyclic order.",
  "chart-1-foreground": "The text color of a direct chart label on chart-1.",
  "chart-2-foreground": "The text color of a direct chart label on chart-2.",
  "chart-3-foreground": "The text color of a direct chart label on chart-3.",
  "chart-4-foreground": "The text color of a direct chart label on chart-4.",
  "chart-5-foreground": "The text color of a direct chart label on chart-5.",
  "chart-6-foreground": "The text color of a direct chart label on chart-6.",
  "chart-7-foreground": "The text color of a direct chart label on chart-7.",
  "chart-8-foreground": "The text color of a direct chart label on chart-8.",
  "chart-other": "The gray of the series a chart folds together past its eight categorical slots.",
  "chart-other-foreground": "The text color of a direct chart label on chart-other.",
  "chart-seq-1":
    "Step 1 of the sequential chart ramp, which encodes magnitude in one hue. Step 1 is the least.",
  "chart-seq-2":
    "Step 2 of the sequential chart ramp, which encodes magnitude in one hue. Step 1 is the least.",
  "chart-seq-3":
    "Step 3 of the sequential chart ramp, which encodes magnitude in one hue. Step 1 is the least.",
  "chart-seq-4":
    "Step 4 of the sequential chart ramp, which encodes magnitude in one hue. Step 1 is the least.",
  "chart-seq-5":
    "Step 5 of the sequential chart ramp, which encodes magnitude in one hue. Step 1 is the least.",
  "chart-seq-6":
    "Step 6 of the sequential chart ramp, which encodes magnitude in one hue. Step 1 is the least.",
  "chart-seq-7":
    "Step 7 of the sequential chart ramp, which encodes magnitude in one hue. Step 1 is the least.",
  "chart-diverging-1":
    "Step 1 of the diverging chart scale for values that cross zero. Step 4 is the gray midpoint at zero.",
  "chart-diverging-2":
    "Step 2 of the diverging chart scale for values that cross zero. Step 4 is the gray midpoint at zero.",
  "chart-diverging-3":
    "Step 3 of the diverging chart scale for values that cross zero. Step 4 is the gray midpoint at zero.",
  "chart-diverging-4":
    "Step 4 of the diverging chart scale for values that cross zero. Step 4 is the gray midpoint at zero.",
  "chart-diverging-5":
    "Step 5 of the diverging chart scale for values that cross zero. Step 4 is the gray midpoint at zero.",
  "chart-diverging-6":
    "Step 6 of the diverging chart scale for values that cross zero. Step 4 is the gray midpoint at zero.",
  "chart-diverging-7":
    "Step 7 of the diverging chart scale for values that cross zero. Step 4 is the gray midpoint at zero.",
  "chart-sentiment-positive":
    "The chart color of a value that favors the reader, such as a low price. It never encodes the sign of a value.",
  "chart-sentiment-negative":
    "The chart color of a value that is unfavorable to the reader, such as a high price. It never encodes the sign of a value.",
  "sh-identifier": "The color of identifiers in the syntax highlighting of Code.",
  "sh-keyword": "The color of keywords in the syntax highlighting of Code.",
  "sh-string": "The color of strings in the syntax highlighting of Code.",
  "sh-class": "The color of class names in the syntax highlighting of Code.",
  "sh-property": "The color of properties in the syntax highlighting of Code.",
  "sh-entity": "The color of entities in the syntax highlighting of Code.",
  "sh-jsxliterals": "The color of JSX text in the syntax highlighting of Code.",
  "sh-sign": "The color of punctuation and operators in the syntax highlighting of Code.",
  "sh-comment": "The color of comments in the syntax highlighting of Code.",
  ...BRAND_RAMP_DESCRIPTIONS,
  radius:
    "The corner radius of the theme, the corner of cards, selection rows and fields. The radius-xs to radius-xl rungs step around it.",
  "radius-button":
    "The corner of Button. Neutral themes use radius, and brands can set their own for branded themes, as branded Fjordkraft does.",
  "radius-field":
    "The corner of every field box, such as Input, Select and Textarea. It follows radius in every corner set.",
  "radius-step":
    "The spacing of the radius rungs, which differs between neutral and branded themes. It switches the corner rules between the two corner families, so no layer rounds with it.",
  "button-outline-width":
    "The border width of the outline Button, which differs between neutral and branded themes.",
  "selection-title-weight":
    "The font weight of a selection row title, which differs between neutral and branded themes.",
  "heading-1-size":
    "The font size of a level 1 Heading at comfortable density without a size prop, 32px in every theme.",
  "heading-1-leading":
    "The line height of a level 1 Heading at comfortable density without a size prop, 40px in every theme.",
  "heading-1-weight":
    "The font weight of a level 1 Heading at comfortable density without a font prop. Neutral themes set 500, and branded themes set 700.",
  "heading-2-size":
    "The font size of a level 2 Heading at comfortable density without a size prop, 28px in every theme.",
  "heading-2-leading":
    "The line height of a level 2 Heading at comfortable density without a size prop, 36px in every theme.",
  "heading-2-weight":
    "The font weight of a level 2 Heading at comfortable density without a font prop. Neutral themes set 500, and branded themes set 700.",
  "heading-3-size":
    "The font size of a level 3 Heading at comfortable density without a size prop, 24px in every theme.",
  "heading-3-leading":
    "The line height of a level 3 Heading at comfortable density without a size prop, 32px in every theme.",
  "heading-3-weight":
    "The font weight of a level 3 Heading at comfortable density without a font prop. Neutral themes set 500, and branded themes set 700.",
  "heading-4-size":
    "The font size of a level 4 Heading at comfortable density without a size prop, 20px in every theme.",
  "heading-4-leading":
    "The line height of a level 4 Heading at comfortable density without a size prop, 28px in every theme.",
  "heading-4-weight":
    "The font weight of a level 4 Heading at comfortable density without a font prop. Neutral themes set 500, and branded themes set 700.",
  "heading-5-size":
    "The font size of a level 5 Heading at comfortable density without a size prop, 18px in every theme.",
  "heading-5-leading":
    "The line height of a level 5 Heading at comfortable density without a size prop, 24px in every theme.",
  "heading-5-weight":
    "The font weight of a level 5 Heading at comfortable density without a font prop. Neutral themes set 500, and branded themes set 700.",
  "heading-6-size":
    "The font size of a level 6 Heading at comfortable density without a size prop, 16px in every theme.",
  "heading-6-leading":
    "The line height of a level 6 Heading at comfortable density without a size prop, 24px in every theme.",
  "heading-6-weight":
    "The font weight of a level 6 Heading at comfortable density without a font prop. Neutral themes set 500, and branded themes set 700.",
} as const satisfies Record<TokenName, string>;

/**
 * The roles a light theme rule resets. They are every key the branded identity layer, a brand
 * palette or a segment delta can assign, plus each derived role computed from them and each alias
 * that reads one of them. The brand ramps are not among them. The brand rules declare the ramps, so
 * a palette rule never restates a ramp step. `--sidebar-ring` defaults to `var(--ring)`, so the
 * rule restates it and the alias resolves against the scope's own ring.
 *
 * A light rule also restates every color role alias a host can move on a theme element, even when
 * no light palette assigns the alias's target. `--destructive` and `--destructive-foreground` default
 * to `var(--error)` and `var(--error-foreground)`. A `var()` resolves on the element that declares
 * it, and a descendant inherits the result. Declared on `:root` alone, the pair would keep the
 * document's error colors inside a scope whose host overrides `--error`. The light rule declares
 * the pair on the theme element, as the dark rule does, so it reads that element's `--error` pair.
 * In return, a value an ancestor such as `:root` sets for the pair does not inherit through a
 * theme element. A host sets it on the theme element, at the theme rule's weight or above. The
 * corner rules restate the radius aliases the same way.
 */
export const LIGHT_RESET_KEYS = [
  "background",
  "foreground",
  "card",
  "card-foreground",
  "card-soft",
  "card-soft-foreground",
  "dialog",
  "dialog-foreground",
  "panel",
  "panel-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "primary",
  "primary-foreground",
  "primary-soft",
  "primary-soft-foreground",
  "secondary",
  "secondary-foreground",
  "secondary-hover",
  "secondary-soft",
  "secondary-soft-foreground",
  "feature",
  "feature-bright",
  "feature-foreground",
  "destructive",
  "destructive-foreground",
  "border",
  "input",
  "ring",
  "card-border",
  "card-section-divider",
  "card-shadow",
  "button-outline",
  "selection-border",
  "selection-checked-border",
  "selection-divider",
  "selection-checked-divider",
  "selection-disabled-background",
  "selection-disabled-hatch",
  "selection-disabled-foreground",
  "toggle-pressed",
  "toggle-pressed-foreground",
  "sidebar",
  "sidebar-accent",
  "sidebar-border",
  "sidebar-ring",
  "right-panel",
  "button-outline-width",
  "selection-title-weight",
  "heading-1-weight",
  "heading-2-weight",
  "heading-3-weight",
  "heading-4-weight",
  "heading-5-weight",
  "heading-6-weight",
] as const;

export type LightResetKey = (typeof LIGHT_RESET_KEYS)[number];

const MUST_OVERRIDE_BRANDED = [
  "background",
  "foreground",
  "card",
  "card-foreground",
  "card-soft",
  "card-soft-foreground",
  "muted",
  "muted-foreground",
  "primary",
  "primary-foreground",
  "primary-soft",
  "primary-soft-foreground",
  "secondary",
  "secondary-foreground",
  "secondary-soft",
  "secondary-soft-foreground",
  "feature",
  "feature-bright",
  "feature-foreground",
  "border",
  "input",
  "brand",
  "brand-foreground",
] as const;

const MUST_OVERRIDE_NEUTRAL = ["brand", "brand-foreground"] as const;

/**
 * The roles each identity's light composition must supply through its non-default layers. Branded
 * themes supply their brand, surface and interactive identity. Neutral themes supply the brand pair
 * and inherit the neutral system. Corners are no layer's obligation, because the full `Corners`
 * record type of `theme/corners/corners.ts` guarantees every set.
 */
export const MUST_OVERRIDE_BY_IDENTITY = {
  neutral: MUST_OVERRIDE_NEUTRAL,
  branded: MUST_OVERRIDE_BRANDED,
} as const satisfies Record<ThemeIdentity, readonly TokenName[]>;

/**
 * What a dark palette keeps from the light composition: geometry, typography, a Card's edge,
 * section divider and shadow colors, the outline Button's border color, a selection row's resting
 * and checked border and divider colors, a disabled selection row's fill, stripe and label text
 * colors and a pressed Toggle's fill and label colors. Each color is either an alias, such as
 * `var(--border)`, `var(--muted)` or `var(--foreground)`, so it follows the dark role it names, or
 * a value that does not depend on the scheme, such as the branded card and row edges' zero alpha,
 * the card shadow's black at 5% or the disabled row's black stripe at 2% alpha.
 *
 * Every one is a light reset key, so each light theme rule declares it on the theme element, and
 * light rules match in both schemes. No dark rule restates one, so a host override at the light
 * rule's weight holds in dark, and an alias resolves against the element's own dark roles.
 * {@link DarkTokenLayer} keeps every dark layer from setting one.
 */
export const LIGHT_ONLY_KEYS = [
  "card-border",
  "card-section-divider",
  "card-shadow",
  "button-outline",
  "selection-border",
  "selection-checked-border",
  "selection-divider",
  "selection-checked-divider",
  "selection-disabled-background",
  "selection-disabled-hatch",
  "selection-disabled-foreground",
  "toggle-pressed",
  "toggle-pressed-foreground",
  "button-outline-width",
  "selection-title-weight",
  "heading-1-weight",
  "heading-2-weight",
  "heading-3-weight",
  "heading-4-weight",
  "heading-5-weight",
  "heading-6-weight",
] as const satisfies readonly Extract<LightResetKey, LayerTokenName>[];

/** A role a dark palette keeps from the light composition. */
export type LightOnlyKey = (typeof LIGHT_ONLY_KEYS)[number];

const LIGHT_ONLY_KEY_SET: ReadonlySet<TokenName> = new Set(LIGHT_ONLY_KEYS);

/**
 * Whether a dark palette keeps this role from the light composition, so no dark rule declares it.
 *
 * @param name - A contract token name.
 * @returns `true` for a {@link LIGHT_ONLY_KEYS} entry.
 */
export function isLightOnlyKey(name: TokenName): name is LightOnlyKey {
  return LIGHT_ONLY_KEY_SET.has(name);
}

/**
 * The roles one dark layer assigns: any layer role but a {@link LightOnlyKey}. The dark rules
 * leave the light-only keys to the light rules, so a dark value for one would never reach CSS.
 * The `never` entries make such a value a type error, even where a layer is not an object
 * literal and no excess-property check runs.
 */
export type DarkTokenLayer = Omit<TokenLayer, LightOnlyKey> & { readonly [Name in LightOnlyKey]?: never };

/**
 * The alias reset keys a dark palette may leave at their defaults. Each one reads the same target
 * in both schemes, so it follows the target a palette or a host names. `panel` and `dialog` default
 * to an alias too, but a dark theme gives each a target of its own, `--background` and `--popover`,
 * so the dark layers assign them and they stay out of this set.
 */
const ALIAS_RESET_KEYS: ReadonlySet<TokenName> = new Set([
  "destructive",
  "destructive-foreground",
  "sidebar-ring",
]);

/**
 * The roles every dark palette must override. The `LIGHT_ONLY_KEYS` keep their light
 * values, the `ALIAS_RESET_KEYS` follow their target, and composition computes each derived
 * role, so those are the only `LIGHT_RESET_KEYS` entries a dark palette need not name.
 */
export const MUST_OVERRIDE_DARK = LIGHT_RESET_KEYS.filter(
  (key): key is Extract<LightResetKey, LayerTokenName> =>
    isLayerTokenName(key) && !isLightOnlyKey(key) && !ALIAS_RESET_KEYS.has(key)
);

/**
 * The roles one layer assigns.
 *
 * @param layer - A palette, sheet, pointer or defaults layer.
 * @returns The names the layer gives a value, in `TOKEN_NAMES` order.
 */
export function assignedTokenNames(layer: TokenLayer): LayerTokenName[] {
  const names: LayerTokenName[] = [];
  for (const name of LAYER_TOKEN_NAMES) {
    if (layer[name] !== undefined) {
      names.push(name);
    }
  }
  return names;
}

/**
 * Overlays layers on a complete base. A later layer's value replaces an earlier one's.
 *
 * @param base - A value for every layer role, such as `LAYER_DEFAULTS`.
 * @param layers - The layers in application order.
 * @returns Every layer role with its value after the overlay, before derivation.
 */
export function overlayTokenLayers(base: LayerTokens, ...layers: TokenLayer[]): LayerTokens {
  const overlaid: LayerTokens = { ...base };
  for (const layer of layers) {
    for (const name of LAYER_TOKEN_NAMES) {
      const value = layer[name];
      if (value !== undefined) {
        overlaid[name] = value;
      }
    }
  }
  return overlaid;
}
