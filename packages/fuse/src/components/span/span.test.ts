import { describe, expect, it } from "vitest";

import { spanVariants } from "@elmeragroup/fuse-core/components/span/span-variants";
import { textVariants } from "@elmeragroup/fuse-core/components/text/text-variants";
import { breakWordClass } from "@elmeragroup/fuse-core/styles/typography-fragments";

import { RAW_PALETTE_RE } from "../../../test/raw-palette";

const VARIANTS = [
  "default",
  "foreground",
  "primary",
  "secondary",
  "brand",
  "muted",
  "inherit",
  "destructive",
  "success",
] as const;

describe("spanVariants", () => {
  it("resolves a size onto Text's classes at Span's snug leading, without Text's overflow wrap", () => {
    // Oracle: the Text recipe at the same size and leading, pinned in its own tests, less the
    // overflow wrap that Text sets on its box and Span leaves to the text around it.
    const tokens = (classes: string) => new Set(classes.split(/\s+/));
    const text = tokens(textVariants({ size: "sm", leading: "snug" }));
    expect(text.delete(breakWordClass)).toBe(true);
    expect(tokens(spanVariants({ size: "sm" }))).toEqual(text);
  });

  it.each(VARIANTS)("resolves variant %s onto Text's class", (variant) => {
    const resolved = spanVariants({ variant });
    // Oracle: the parent Text recipe's class for the variant, pinned in its own tests.
    expect(resolved.split(/\s+/)).toContain(textVariants.variants.variant[variant]);
    expect(resolved, variant).not.toContain("dark:");
    expect(resolved, variant).not.toMatch(RAW_PALETTE_RE);
  });
});
