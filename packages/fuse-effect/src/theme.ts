/**
 * Fuse's themes, densities and color schemes for an Effect UI host: the lists, the attributes a
 * host stamps on `<html>` for its first paint, and the color scheme script a host inlines in its
 * `<head>`, the same functions React Fuse's `@elmeragroup/fuse/theme` exports. React Fuse also
 * renders the script as `ColorSchemeScript`; an Effect UI host writes the source into its HTML.
 */
export { colorSchemeScriptSource } from "@elmeragroup/fuse-core/dom/color-scheme-script";
export type { ColorSchemeOptions } from "@elmeragroup/fuse-core/theme/color-scheme";
export { COLOR_SCHEMES } from "@elmeragroup/fuse-core/theme/color-scheme-types";
export type { ColorScheme, ResolvedColorScheme } from "@elmeragroup/fuse-core/theme/color-scheme-types";
export { DENSITIES, densityAttributes } from "@elmeragroup/fuse-core/theme/density";
export type { Density, DensityAttributes } from "@elmeragroup/fuse-core/theme/density";
export { documentAttributes } from "@elmeragroup/fuse-core/theme/document-attributes";
export type {
  DocumentAttributes,
  DocumentAttributesInput,
} from "@elmeragroup/fuse-core/theme/document-attributes";
export { themeAttributes } from "@elmeragroup/fuse-core/theme/theme-attributes";
export {
  BRAND_CODES,
  BRANDS,
  LEGAL_THEMES,
  parseThemeSlug,
  THEME_IDENTITIES,
  THEME_SEGMENTS,
  themeSlug,
} from "@elmeragroup/fuse-core/theme/theme-input";
export type {
  BrandCode,
  ThemeAttributes,
  ThemeIdentity,
  ThemeInput,
  ThemeSegment,
  ThemeSlug,
} from "@elmeragroup/fuse-core/theme/theme-input";
