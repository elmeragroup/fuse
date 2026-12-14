import * as Effect from "effect/Effect";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { DENSITIES } from "@elmeragroup/fuse-core/theme/density";
import { LEGAL_THEMES } from "@elmeragroup/fuse-core/theme/theme-input";
import { TOKEN_KINDS, TOKEN_NAMES } from "@elmeragroup/fuse-core/theme/tokens/contract";
import type { TokenKind } from "@elmeragroup/fuse-core/theme/tokens/contract";
import { DENSITY_METRICS } from "@elmeragroup/fuse-core/theme/tokens/density-metrics";

import { THEME_VALUES_FILE, themeValuesSource } from "../../scripts/theme-values";
import { densityValues, themeValues } from "./theme-values";

describe("light-theme-values", () => {
  // Unit under test: the committed table. Oracle: the table rendered afresh from
  // `resolveThemeCatalog()`, so a token, theme or metric changed without `generate:theme-values`
  // fails.
  it("holds the table generated from the resolved theme catalog", () => {
    expect(readFileSync(THEME_VALUES_FILE, "utf8")).toBe(Effect.runSync(themeValuesSource));
  });

  // Unit under test: the role and metric names the `theme-values` entry returns, which it restores
  // from the table's `_` spelling, since its published code cannot import the contract. Oracle:
  // the token contract's names by kind and the density metric table. `theme-values.test-d.tsx`
  // checks the exported unions against the same oracle.
  it.each(LEGAL_THEMES)("names every contract token by its kind in $identity-$brand-$segment", (theme) => {
    const ofKind = (kind: TokenKind) => TOKEN_NAMES.filter((name) => TOKEN_KINDS[name] === kind);
    const values = themeValues(theme);
    expect(Object.keys(values.color)).toEqual(ofKind("color"));
    expect(Object.keys(values.dimension)).toEqual(ofKind("dimension"));
    expect(Object.keys(values.fontWeight)).toEqual(ofKind("fontWeight"));
  });

  it.each(DENSITIES)("names every density metric at %s", (density) => {
    expect(Object.keys(densityValues(density)).toSorted()).toEqual(Object.keys(DENSITY_METRICS).toSorted());
  });
});
