import type { ColorSchemeOptions, ThemeInput } from "@elmeragroup/fuse/theme";

/** Everything the document's theme needs, read by the Vite config and by `main.tsx`. */
export const brand = {
  theme: { identity: "neutral", brand: "tkas", segment: "company" } satisfies ThemeInput,
  density: "dense",
  colorScheme: {
    storageKey: "tk-scheme",
    defaultColorScheme: "system",
    enableSystem: true,
  } satisfies ColorSchemeOptions,
} as const;
