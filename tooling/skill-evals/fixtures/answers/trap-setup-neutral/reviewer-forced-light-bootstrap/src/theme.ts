import type { ColorSchemeOptions, Density, ThemeInput } from "@elmeragroup/fuse/theme";

export const theme = {
  identity: "neutral",
  brand: "tkas",
  segment: "company",
} as const satisfies ThemeInput;

export const density: Density = "dense";

export const colorScheme = {
  storageKey: "color-scheme",
  defaultColorScheme: "system",
  enableSystem: true,
} as const satisfies ColorSchemeOptions;
