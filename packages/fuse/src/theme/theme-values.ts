/**
 * Fuse's resolved values for renderers without CSS custom properties, such as email and PDF
 * services. It reads the generated table in `light-theme-values.ts`, so the published code imports
 * neither the token contract nor the color library. Every value is the light scheme, and every
 * length is px at the 16px root. The table spells each name with `_` in place of `-`, so Tailwind
 * finds no utility in it, and `withNames` restores the `-` on every call. Each call returns new
 * records, so a caller that changes one cannot change the next result.
 */
import { densityAttributes } from "@elmeragroup/fuse-core/theme/density";
import type { Density } from "@elmeragroup/fuse-core/theme/density";
import { themeSlug } from "@elmeragroup/fuse-core/theme/theme-input";
import type { ThemeInput, ThemeSlug } from "@elmeragroup/fuse-core/theme/theme-input";
import { validateTheme } from "@elmeragroup/fuse-core/theme/validate-theme";

import { DENSE_HEADING_VALUES, DENSITY_VALUES, LIGHT_THEME_VALUES } from "./light-theme-values";
import type {
  ColorRole,
  DensityMetric,
  DimensionRole,
  FontWeightRole,
  HeadingLevel,
  KeyName,
} from "./light-theme-values";

/** A resolved color in sRGB. */
export type ColorValue = {
  /** The channels as uppercase `#RRGGBB`, without the alpha. */
  readonly hex: `#${string}`;

  /** The opacity from 0 to 1, where 1 is opaque. */
  readonly alpha: number;
};

/**
 * A copy of a table record keyed by role name, with `-` restored in every key.
 *
 * @template Key - The table keys.
 * @template Value - The value under each key.
 * @param record - A record of the generated table.
 * @param copy - Copies one value, so the result shares nothing with the table.
 */
function withNames<Key extends string, Value>(
  record: { readonly [K in Key]: Value },
  copy: (value: Value) => Value
): { readonly [K in Key as KeyName<K>]: Value } {
  // SAFETY: the generator writes one key per name with every `-` spelled `_` and refuses a name
  // that holds `_`, so restoring the `-` maps each key to its own name. Object.fromEntries cannot
  // express that correlation.
  return Object.fromEntries(
    Object.entries<Value>(record).map(([key, value]) => [key.replaceAll("_", "-"), copy(value)])
  ) as { readonly [K in Key as KeyName<K>]: Value };
}

/** A number, which needs no copy. */
const sameNumber = (value: number): number => value;

/** One theme's role tokens in the light scheme. */
export type ThemeValues = {
  /** The theme's slug, such as `branded-fkas-private`. */
  readonly slug: ThemeSlug;

  /** Every color role. */
  readonly color: { readonly [R in ColorRole]: ColorValue };

  /** Every length role in px at the 16px root, such as `radius-button`. */
  readonly dimension: { readonly [R in DimensionRole]: number };

  /** Every font-weight role as the CSS number from 1 to 1000. */
  readonly fontWeight: { readonly [R in FontWeightRole]: number };
};

/** Every density metric of one density, in px at the 16px root. */
export type DensityValues = { readonly [M in DensityMetric]: number };

/** The theme and density `buttonValues` resolves the default Button for. */
export type ButtonValuesInput = {
  /** The theme the Button renders in. */
  readonly theme: ThemeInput;

  /** The density of the document the Button renders in. */
  readonly density: Density;
};

/** The default Button at its default size, as the web draws it, in px at the 16px root. */
export type ButtonValues = {
  /** The height of the Button box, border included. */
  readonly height: number;

  /** The padding on each inline edge of the label. */
  readonly paddingInline: number;

  /** The width of the transparent border on every edge. */
  readonly borderWidth: number;

  /** The corner radius. */
  readonly borderRadius: number;

  /** The label's font size. */
  readonly fontSize: number;

  /** The label's line height. */
  readonly lineHeight: number;

  /** The label's font weight as the CSS number. */
  readonly fontWeight: number;

  /** The fill, the theme's `primary`. */
  readonly background: ColorValue;

  /** The label color, the theme's `primary-foreground`. */
  readonly foreground: ColorValue;
};

/** The theme and density `headingValues` resolves the default Heading for. */
export type HeadingValuesInput = {
  /** The theme the Heading renders in. */
  readonly theme: ThemeInput;

  /** The density of the document the Heading renders in. */
  readonly density: Density;
};

/** The default Heading at each level `1` to `6`, as the web draws it, keyed by level. */
export type HeadingValues = {
  readonly [L in HeadingLevel]: {
    /** The font size in px at the 16px root. */
    readonly fontSize: number;

    /** The line height in px at the 16px root. */
    readonly lineHeight: number;

    /** The font weight as the CSS number. */
    readonly fontWeight: number;
  };
};

/** The Button recipe's `border`, a 1px transparent border on every edge. */
const BUTTON_BORDER_PX = 1;

/** The Button recipe's `font-medium`. */
const BUTTON_FONT_WEIGHT = 500;

/** The table row of a theme, after the same check `documentAttributes` makes. */
function lightThemeRow(theme: ThemeInput) {
  const slug = themeSlug(validateTheme(theme));
  return { slug, row: LIGHT_THEME_VALUES[slug] };
}

/** A density, after the same check `documentAttributes` makes. */
function checkedDensity(density: Density): Density {
  return densityAttributes(density)["data-density"];
}

/** The table row of a density, after the same check `documentAttributes` makes. */
function densityRow(density: Density) {
  return DENSITY_VALUES[checkedDensity(density)];
}

/** A color from the table, as a record of its own. */
function colorValue({ hex, alpha }: ColorValue): ColorValue {
  return { hex, alpha };
}

/**
 * The role tokens of a theme in the light scheme. It checks the theme as `documentAttributes`
 * does. In production, a segment the pinned brand does not span is coerced to the brand's segment
 * with a `console.warn`.
 *
 * @param theme - The theme to resolve.
 * @returns The theme's slug and every color, length and font-weight role.
 * @throws When the theme has an unknown or missing axis. In development, it also throws for a
 *   segment the pinned brand does not span.
 */
export function themeValues(theme: ThemeInput): ThemeValues {
  const { slug, row } = lightThemeRow(theme);
  return {
    slug,
    color: withNames(row.color, colorValue),
    dimension: withNames(row.dimension, sameNumber),
    fontWeight: withNames(row.fontWeight, sameNumber),
  };
}

/**
 * The density metrics of a density, such as `control-h-md`, in px at the 16px root.
 *
 * @param density - The density to resolve.
 * @returns Every density metric's px at that density.
 * @throws When the density is not `"dense"` or `"comfortable"`.
 */
export function densityValues(density: Density): DensityValues {
  return withNames(densityRow(density), sameNumber);
}

/**
 * The default Button at its default size in a theme and density, as `styles.css` and `themes.css`
 * draw it in the light scheme. The inline padding already includes the theme's floor for a label
 * edge. It checks the theme and the density as `documentAttributes` does. In production, a
 * segment the pinned brand does not span is coerced to the brand's segment with a `console.warn`.
 *
 * @param input - The theme and the density.
 * @returns The Button's box, type and colors.
 * @throws When the theme has an unknown or missing axis, or when the density is unknown. In
 *   development, it also throws for a segment the pinned brand does not span.
 */
export function buttonValues({ theme, density }: ButtonValuesInput): ButtonValues {
  const { row } = lightThemeRow(theme);
  const metrics = densityRow(density);
  return {
    height: metrics.control_h_md,
    paddingInline: Math.max(metrics.control_px_button_md, row.buttonLabelPxMin),
    borderWidth: BUTTON_BORDER_PX,
    borderRadius: row.dimension.radius_button,
    fontSize: metrics.control_text,
    lineHeight: metrics.control_leading,
    fontWeight: BUTTON_FONT_WEIGHT,
    background: colorValue(row.color.primary),
    foreground: colorValue(row.color.primary_foreground),
  };
}

/**
 * The default Heading at each level in a theme and density, as `styles.css` and `themes.css` draw
 * it in the light scheme. A dense document takes the dense type of each level in every theme, and
 * a comfortable document takes the theme's heading roles. It checks the theme and the density as
 * `documentAttributes` does. In production, a segment the pinned brand does not span is coerced to
 * the brand's segment with a `console.warn`.
 *
 * @param input - The theme and the density.
 * @returns The font size, line height and font weight of each level `1` to `6`.
 * @throws When the theme has an unknown or missing axis, or when the density is unknown. In
 *   development, it also throws for a segment the pinned brand does not span.
 */
export function headingValues({ theme, density }: HeadingValuesInput): HeadingValues {
  const { row } = lightThemeRow(theme);
  const level =
    checkedDensity(density) === "dense"
      ? (n: HeadingLevel) => ({ ...DENSE_HEADING_VALUES[n] })
      : (n: HeadingLevel) => ({
          fontSize: row.dimension[`heading_${n}_size`],
          lineHeight: row.dimension[`heading_${n}_leading`],
          fontWeight: row.fontWeight[`heading_${n}_weight`],
        });
  return { 1: level(1), 2: level(2), 3: level(3), 4: level(4), 5: level(5), 6: level(6) };
}
