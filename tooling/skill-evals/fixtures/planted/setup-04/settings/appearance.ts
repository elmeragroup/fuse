import type { ColorSchemeOptions, Density, ThemeInput } from "@elmeragroup/fuse/theme";

export const appearance = {
  theme: { brand: "tkas", segment: "company", identity: "neutral" },
  density: "dense",
} as const satisfies { theme: ThemeInput; density: Density };

export const scheme = {
  storageKey: "business-portal-scheme",
  defaultColorScheme: "system",
  enableSystem: true,
} satisfies ColorSchemeOptions;
