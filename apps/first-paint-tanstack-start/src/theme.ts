import type { ColorSchemeOptions, Density, ThemeInput } from "@elmeragroup/fuse/theme";

// The document's theme, density and color scheme options, which the root document
// reads, as the TanStack Start recipe at /foundations/theming#tanstack-start imports them.
export const theme = {
  identity: "neutral",
  brand: "elma",
  segment: "private",
} as const satisfies ThemeInput;

export const density: Density = "dense";

// The storage key is not Fuse's default, so the first-paint suite fails when the recipe drops it on
// the way to the bootstrap or the provider.
export const colorScheme = {
  storageKey: "first-paint-tanstack-start-color-scheme",
  defaultColorScheme: "system",
  enableSystem: true,
} as const satisfies ColorSchemeOptions;
