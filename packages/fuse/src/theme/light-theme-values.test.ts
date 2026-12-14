import * as Effect from "effect/Effect";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import * as Hex from "@elmeragroup/color/hex";
import { DENSITIES } from "@elmeragroup/fuse-core/theme/density";

import { THEME_VALUES_FILE, themeValuesSource } from "../../scripts/theme-values";
import { resolveThemeCatalog } from "./resolve-theme-catalog";
import { densityValues, themeValues } from "./theme-values";

describe("light-theme-values", () => {
  // Unit under test: the committed table. Oracle: the table rendered afresh from
  // `resolveThemeCatalog()`, so a token, theme or metric changed without `generate:theme-values`
  // fails.
  it("holds the table generated from the resolved theme catalog", () => {
    expect(readFileSync(THEME_VALUES_FILE, "utf8")).toBe(Effect.runSync(themeValuesSource));
  });

  // The public `themeValues` and `densityValues` must reproduce the resolved catalog's
  // values under their contract names, including each color's alpha.
  const catalog = resolveThemeCatalog();

  it.each(catalog.themes)("returns every light token by kind for $slug", ({ input, slug, schemes }) => {
    const color: Record<string, { hex: string; alpha: number }> = {};
    const dimension: Record<string, number> = {};
    const fontWeight: Record<string, number> = {};
    const expected = { slug, color, dimension, fontWeight };
    for (const { kind, name, value } of Object.values(schemes.light.tokens)) {
      if (kind === "color") {
        color[name] = { hex: Hex.formatOpaque(value), alpha: value.alpha };
      } else {
        expected[kind][name] = value;
      }
    }
    expect(themeValues(input)).toEqual(expected);
  });

  it.each(DENSITIES)("returns every density metric in px at %s", (density) => {
    const expected = Object.fromEntries(catalog.density.map(({ name, px }) => [name, px[density]]));
    expect(densityValues(density)).toEqual(expected);
  });
});
