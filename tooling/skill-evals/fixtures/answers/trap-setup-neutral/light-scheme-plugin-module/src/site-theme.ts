import type { ColorSchemeOptions, Density, ThemeInput } from "@elmeragroup/fuse/theme";

export const siteTheme: ThemeInput = { identity: "neutral", brand: "tkas", segment: "company" };
export const siteDensity: Density = "dense";
// The site is light only, so the bootstrap and the provider both pin it.
export const siteScheme: ColorSchemeOptions = { defaultColorScheme: "light", enableSystem: false };
