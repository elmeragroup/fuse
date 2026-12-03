/**
 * Unit under test: `longhandPart`, the part of a shorthand's value that sets one longhand, for the
 * alignment and flow shorthands.
 * Oracle: the shorthands' grammars. `place-items`, `place-self` and `place-content` set the `align-*`
 * longhand from their first value and the `justify-*` one from their second, copied from the first
 * where it is left out, except that a lone baseline in `place-content` sets `justify-content: start`
 * (CSS Box Alignment 3 §5.3, §6.3). `winning-longhand.chromium.test.ts` checks the values that open
 * with an overflow position, a baseline's position or `legacy` against Chromium. `flex-flow` takes a
 * direction and a wrap in either order, each defaulting to its initial value (CSS Flexbox 1 §5.3).
 */
import { describe, expect, it } from "vitest";

import { longhandPart } from "./winning-longhand.ts";

describe("longhandPart", () => {
  it.each([
    ["place-items", "center", "align-items", "center"],
    ["place-items", "center", "justify-items", "center"],
    ["place-items", "start end", "align-items", "start"],
    ["place-items", "start end", "justify-items", "end"],
    ["place-self", "flex-start center", "align-self", "flex-start"],
    ["place-self", "flex-start center", "justify-self", "center"],
    ["place-self", "normal", "align-self", "normal"],
    ["place-self", "auto", "justify-self", "auto"],
    ["place-content", "center", "justify-content", "center"],
    ["place-content", "baseline", "justify-content", "start"],
    ["flex-flow", "row", "flex-wrap", "nowrap"],
    ["flex-flow", "wrap", "flex-direction", "row"],
    ["flex-flow", "wrap", "flex-wrap", "wrap"],
    ["flex-flow", "column-reverse", "flex-direction", "column-reverse"],
    ["flex-flow", "wrap-reverse column", "flex-direction", "column"],
    ["flex-flow", "wrap-reverse column", "flex-wrap", "wrap-reverse"],
  ])("gives %s: %s its %s as %s", (property, value, longhand, expected) => {
    expect(longhandPart(property, value, longhand)).toBe(expected);
  });

  // Values no grammar above allows split into nothing.
  it.each([
    ["place-items", "start end center", "align-items"],
    ["place-items", "legacy left", "align-items"],
    ["flex-flow", "row column", "flex-direction"],
    ["flex-flow", "wrap nowrap", "flex-wrap"],
    ["flex-flow", "row wrap row", "flex-direction"],
  ])("reads nothing of %s: %s for %s", (property, value, longhand) => {
    expect(longhandPart(property, value, longhand)).toBeUndefined();
  });
});
