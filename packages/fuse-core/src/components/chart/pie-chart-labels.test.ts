// A pie's outside-label gutter. Unit under test: pieLabelRoom. Oracle, written by hand: a label's
// reach past a nominal 92 px rim at a 16 px root, 184 px at 32 px, as its elbow 1.08 radii out
// along x, the leader's 8 px run, the 0.25rem the label stands off it and its width, less the
// radius and the pop, in rem, rounded up to the next listed room.
import { describe, expect, it } from "vitest";

import { pieLabelRoom } from "./pie-chart-labels";

describe("a pie's outside-label gutter", () => {
  it("asks for none while 4.5 rem holds the widest label", () => {
    // 99.36 + 8 + 4 + 50 − 92 = 69.36 px, 4.34 rem.
    expect(pieLabelRoom([{ bisector: 90, width: 50 }], 16, 0)).toBeUndefined();
  });

  it("grows to the next room for a label beside the dial", () => {
    // 99.36 + 8 + 4 + 60 − 92 = 79.36 px, 4.96 rem.
    expect(pieLabelRoom([{ bisector: 90, width: 60 }], 16, 0)).toBe(5);
  });

  it("lets a label reach into the pop's share of the gutter", () => {
    // 79.36 − 8 = 71.36 px, 4.46 rem, which the 4.5 rem gutter holds.
    expect(pieLabelRoom([{ bisector: 90, width: 60 }], 16, 8)).toBeUndefined();
  });

  it("counts a label above the dial from its elbow near the center", () => {
    // 0 + 8 + 4 + 200 − 92 = 120 px, 7.5 rem.
    expect(pieLabelRoom([{ bisector: 0, width: 200 }], 16, 0)).toBe(8);
  });

  it("scales the nominal rim with the root font size", () => {
    // 198.72 + 8 + 8 + 120 − 184 = 150.72 px, 4.71 rem of 32 px.
    expect(pieLabelRoom([{ bisector: 90, width: 120 }], 32, 0)).toBe(5);
  });

  it("asks for the label that reaches furthest", () => {
    expect(
      pieLabelRoom(
        [
          { bisector: 90, width: 50 },
          { bisector: 0, width: 200 },
        ],
        16,
        0
      )
    ).toBe(8);
  });
});
