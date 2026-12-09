// Unit under test: `glowFilter`, the glow filter both renderers draw. Oracle: the documented halo,
// a Gaussian of the halo's deviation in CSS pixels that reaches three deviations past the marks'
// box, measured in the marks' own user space.
import { describe, expect, it } from "vitest";

import { BAR_GLOW, glowFilter, PATH_GLOW, plotGlowRegion } from "./chart-glow";

describe("glowFilter", () => {
  it("reaches three deviations past a plot drawn in CSS pixels", () => {
    // 9.5 px deviation, so the region reaches 28.5 px past each edge.
    expect(glowFilter(plotGlowRegion({ width: 400, height: 0 }), PATH_GLOW)).toEqual({
      x: -28.5,
      y: -28.5,
      width: 457,
      height: 57,
      deviation: 9.5,
      alpha: 1,
    });
  });

  it("measures the deviation in the user space of a dial drawn at 4 CSS pixels per unit", () => {
    // 8 px is 2 units, so the region reaches 6 units past the dial's box.
    expect(glowFilter({ x: -50, y: -50, width: 100, height: 100, unit: 4 }, BAR_GLOW)).toEqual({
      x: -56,
      y: -56,
      width: 112,
      height: 112,
      deviation: 2,
      alpha: 0.5,
    });
  });
});
