/**
 * Workspace-only facade for the docs pipeline and the Figma sync. It is not published and not in
 * the root barrel. It stays a server-safe `.ts` module because Node scripts cannot load `/theme`,
 * which re-exports client TSX. Its values are the resolved catalog, so readers translate resolved
 * values into their own format and never parse CSS themselves. It also carries the part density
 * table, which the docs coverage test reads without resolving every theme. It carries the theme
 * axes and the brand table, so a design tool can lay out identity, brand and segment as separate
 * choices, and the legal themes with their slugs, so the docs pipeline can print the brands
 * handbook tables. It carries the legal radius steps and the radius rungs too, so the docs studio reads
 * them instead of restating them. The text-grade pairs name the role pairs the contrast gate holds
 * at 4.5:1 everywhere, and the role text pairs name those it holds in some schemes or identities,
 * so the docs palettes page grades the same pairs. The ramp scales, steps and seed steps let a
 * reader lay out the brand ramps without parsing token names or restating the ramp recipe.
 */

export { ROLE_TEXT_PAIRS, TEXT_GRADE_PAIRS } from "./contrast";
export { RAMP_SCALES, RAMP_STEPS } from "@elmeragroup/fuse-core/theme/tokens/brand-ramps";
export type { RampScale, RampStep } from "@elmeragroup/fuse-core/theme/tokens/brand-ramps";
export { brandRampSeedSteps } from "@elmeragroup/fuse-core/theme/tokens/brand-ramp-layer";

export { CORNER_STEPS } from "@elmeragroup/fuse-core/theme/corners/corners";
export { RADIUS_RUNG_NAMES, RADIUS_RUNGS } from "@elmeragroup/fuse-core/theme/corners/radius-scale";
export { resolveThemeCatalog } from "./resolve-theme-catalog";
export { DENSE_HEADINGS } from "@elmeragroup/fuse-core/theme/tokens/dense-headings";
export { DENSITY_ROLES, PART_DENSITY } from "@elmeragroup/fuse-core/theme/tokens/density-roles";
export type {
  AnyEntry,
  DensityMetricEntry,
  PartDensityCatalog,
  PrimitiveEntry,
  PrimitiveReference,
  Reference,
  ResolvedScheme,
  ResolvedTheme,
  ResolvedThemeCatalog,
  RungEntry,
  TokenEntry,
  TokenReference,
} from "./resolve-theme-catalog";
export type { ResolvedColorScheme } from "@elmeragroup/fuse-core/theme/color-scheme-types";
export type { Density } from "@elmeragroup/fuse-core/theme/density";
export type { TokenKind, TokenName, TokenPaint } from "@elmeragroup/fuse-core/theme/tokens/contract";
export type {
  DensityMetricKind,
  DensityMetricName,
} from "@elmeragroup/fuse-core/theme/tokens/density-metrics";
export type { DensityPart, DensityRole } from "@elmeragroup/fuse-core/theme/tokens/density-roles";
export type { PrimitiveName } from "@elmeragroup/fuse-core/theme/tokens/primitives";
export type { RadiusRungName } from "@elmeragroup/fuse-core/theme/corners/radius-scale";
export {
  BRAND_CODES,
  BRANDS,
  LEGAL_THEMES,
  THEME_AXES,
  THEME_IDENTITIES,
  THEME_SEGMENTS,
  themeAxisAttributes,
  themeAxisSelector,
  themeSlug,
} from "@elmeragroup/fuse-core/theme/theme-input";
export type {
  BrandCode,
  ThemeAxes,
  ThemeAxis,
  ThemeIdentity,
  ThemeSegment,
  ThemeSlug,
} from "@elmeragroup/fuse-core/theme/theme-input";
