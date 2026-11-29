import type { ThemeInput, ColorSchemeOptions } from "@elmeragroup/fuse/theme";
export const appearance = {
  theme: { identity: "neutral", brand: "tkas", segment: "company" },
  density: "dense",
  scheme: { defaultColorScheme: "system" },
} as const satisfies {
  theme: ThemeInput;
  density: "comfortable" | "dense";
  scheme: ColorSchemeOptions;
};
