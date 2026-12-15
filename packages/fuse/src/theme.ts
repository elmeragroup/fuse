export { ColorSchemeScript, colorSchemeScriptSource } from "./theme/color-scheme-script";
export type {
  ColorScheme,
  ColorSchemeOptions,
  ColorSchemeScriptElementProps,
  ColorSchemeScriptProps,
  UseColorSchemeResult,
} from "./theme/color-scheme";
export { COLOR_SCHEMES } from "@elmeragroup/fuse-core/theme/color-scheme-types";
export { LocaleProvider, useLocale } from "./intl/locale-context";
export type { LocaleContextValue, LocaleProviderProps, SupportedLocale } from "./intl/locale-context";
export { DirectionProvider } from "./theme/direction-provider";
export type { DirectionProviderProps } from "./theme/direction-provider";
export { ForceColorScheme } from "./theme/force-color-scheme";
export type { ForceColorSchemeProps } from "./theme/force-color-scheme";
export { DENSITIES, densityAttributes } from "@elmeragroup/fuse-core/theme/density";
export type { Density, DensityAttributes } from "@elmeragroup/fuse-core/theme/density";
export { documentAttributes } from "@elmeragroup/fuse-core/theme/document-attributes";
export type {
  DocumentAttributes,
  DocumentAttributesInput,
} from "@elmeragroup/fuse-core/theme/document-attributes";
export { themeAttributes } from "@elmeragroup/fuse-core/theme/theme-attributes";
export type { ThemeAttributes } from "@elmeragroup/fuse-core/theme/theme-attributes";
export type { Theme } from "./theme/theme-context";
export { ThemeProvider, useTheme } from "./theme/theme-provider";
export type { ThemeProviderProps } from "./theme/theme-provider";
export { ThemeScope } from "./theme/theme-scope";
export type { ThemeScopeProps } from "./theme/theme-scope";
export {
  BRAND_CODES,
  BRANDS,
  isBrandCode,
  LEGAL_THEMES,
  parseThemeSlug,
  THEME_IDENTITIES,
  THEME_SEGMENTS,
  themeSlug,
} from "@elmeragroup/fuse-core/theme/theme-input";
export type {
  BrandCode,
  ThemeIdentity,
  ThemeInput,
  ThemeSegment,
  ThemeSlug,
} from "@elmeragroup/fuse-core/theme/theme-input";
export { useColorScheme } from "./theme/use-color-scheme";
export { coerceTheme, validateTheme } from "@elmeragroup/fuse-core/theme/validate-theme";
