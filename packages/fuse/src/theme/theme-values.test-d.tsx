import { expectTypeOf, test } from "vitest";

import type { HeadingLevel } from "@elmeragroup/fuse-core/components/heading/heading-class";
import type { TokenKind, TokenName, TOKEN_KINDS } from "@elmeragroup/fuse-core/theme/tokens/contract";
import type { DensityMetricName } from "@elmeragroup/fuse-core/theme/tokens/density-metrics";

import type { ColorRole, DensityMetric, DimensionRole, FontWeightRole, HeadingValues } from "../theme-values";

/** The contract's tokens of one kind. */
type TokensOfKind<K extends TokenKind> = {
  [N in TokenName]: (typeof TOKEN_KINDS)[N] extends K ? N : never;
}[TokenName];

// Unit under test: the role and metric unions the public `theme-values` entry exports, which it
// restores from the table's `_` spelling, since its published code cannot import the contract.
// Oracle: the token contract's names by kind and the density metric table.
test("the theme-values role unions name every contract token by its kind", () => {
  expectTypeOf<ColorRole>().toEqualTypeOf<TokensOfKind<"color">>();
  expectTypeOf<DimensionRole>().toEqualTypeOf<TokensOfKind<"dimension">>();
  expectTypeOf<FontWeightRole>().toEqualTypeOf<TokensOfKind<"fontWeight">>();
  expectTypeOf<DensityMetric>().toEqualTypeOf<DensityMetricName>();
});

// Unit under test: the levels of the public `HeadingValues`, which the table takes from
// `DENSE_HEADINGS`. Oracle: the `Heading` component's own level union.
test("the theme-values heading levels are every Heading level", () => {
  expectTypeOf<keyof HeadingValues>().toEqualTypeOf<HeadingLevel>();
});
