// Unit under test: the ramp that an Area's `gradient` and `gradient-reverse` variants draw, a vector
// across the plot from the value axis maximum and its stops. Oracle: the zero line's place worked by
// hand from the frame's linear value axis. The ramp splits at the zero line, with a `far` stop on it
// and a `near` stop at each plot edge it is not on.
import { describe, expect, it } from "vitest";

import { areaRamp } from "./area-ramp";
import { plotFrame } from "./plot-frame";

const box = (width: number, height: number) => ({ width, height, dpr: 1, left: 0, top: 0 });

describe("areaRamp", () => {
  it("runs down a vertical plot to the zero line at its bottom edge under an all-positive domain", () => {
    expect(areaRamp(plotFrame(box(300, 200), "vertical", 3, [0, 150]))).toEqual({
      x1: 0,
      y1: 0,
      x2: 0,
      y2: 200,
      stops: [
        { offset: 0, part: "near" },
        { offset: 1, part: "far" },
      ],
    });
  });

  it("puts the zero line at the top edge under an all-negative domain", () => {
    expect(areaRamp(plotFrame(box(300, 200), "vertical", 3, [-150, 0]))).toEqual({
      x1: 0,
      y1: 0,
      x2: 0,
      y2: 200,
      stops: [
        { offset: 0, part: "far" },
        { offset: 1, part: "near" },
      ],
    });
  });

  it("splits at the zero line under a domain that crosses zero", () => {
    // 0 lies 50 of the 200 units up from -50, so 150 px down a 200 px plot.
    expect(areaRamp(plotFrame(box(300, 200), "vertical", 3, [-50, 150]))).toEqual({
      x1: 0,
      y1: 0,
      x2: 0,
      y2: 200,
      stops: [
        { offset: 0, part: "near" },
        { offset: 0.75, part: "far" },
        { offset: 1, part: "near" },
      ],
    });
  });

  it("runs leftward from the maximum on a horizontal plot", () => {
    // 0 lies 100 px in from the left of a 400 px plot over -100 to 300, 300 px from the right.
    expect(areaRamp(plotFrame(box(400, 200), "horizontal", 3, [-100, 300]))).toEqual({
      x1: 400,
      y1: 0,
      x2: 0,
      y2: 0,
      stops: [
        { offset: 0, part: "near" },
        { offset: 0.75, part: "far" },
        { offset: 1, part: "near" },
      ],
    });
  });
});
