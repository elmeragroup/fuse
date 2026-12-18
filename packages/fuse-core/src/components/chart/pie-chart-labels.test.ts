// A pie's outside-label gutter. Units under test: pieLabelRoom, pieLabelGutter and placePieLabels.
// Oracles,
// written by hand: a label's reach past a 92 px rim, or 184 px, as its elbow 1.08 radii out along x,
// the leader's 8 px run, the 0.25rem the label stands off it and its width, less the radius and the
// pop, in rem, rounded up to the next listed room; and the heights of a side's labels against the
// nominal 184 px dial and the room above and below it; and the labels a side hides, the smallest
// values first, and of two equal values the taller, then the later, counted by hand.
import { describe, expect, it } from "vitest";

import type { PieDrawing, PieSlice } from "./chart-polar-model";
import { pieAngles } from "./layout/pie";
import type { SliceAngles } from "./layout/pie";
import {
  pieLabelCrowded,
  pieLabelGutter,
  pieLabelRoom,
  pieLabelSides,
  placePieLabels,
} from "./pie-chart-labels";

describe("a pie's outside-label gutter", () => {
  it("asks for none while 4.5 rem holds the widest label", () => {
    // 99.36 + 8 + 4 + 50 − 92 = 69.36 px, 4.34 rem.
    expect(pieLabelRoom([{ elbowX: 1.08, width: 50 }], 92, 16, 0)).toBeUndefined();
  });

  it("grows to the next room for a label beside the dial", () => {
    // 99.36 + 8 + 4 + 60 − 92 = 79.36 px, 4.96 rem.
    expect(pieLabelRoom([{ elbowX: 1.08, width: 60 }], 92, 16, 0)).toBe(5);
  });

  it("lets a label reach into the pop's share of the gutter", () => {
    // 79.36 − 8 = 71.36 px, 4.46 rem, which the 4.5 rem gutter holds.
    expect(pieLabelRoom([{ elbowX: 1.08, width: 60 }], 92, 16, 8)).toBeUndefined();
  });

  it("counts a label above the dial from its elbow near the center", () => {
    // 0 + 8 + 4 + 200 − 92 = 120 px, 7.5 rem.
    expect(pieLabelRoom([{ elbowX: 0, width: 200 }], 92, 16, 0)).toBe(8);
  });

  it("reads the rim and the standoff at the root font size", () => {
    // 198.72 + 8 + 8 + 120 − 184 = 150.72 px, 4.71 rem of 32 px.
    expect(pieLabelRoom([{ elbowX: 1.08, width: 120 }], 184, 32, 0)).toBe(5);
  });

  it("asks for the label that reaches furthest", () => {
    expect(
      pieLabelRoom(
        [
          { elbowX: 1.08, width: 50 },
          { elbowX: 0, width: 200 },
        ],
        92,
        16,
        0
      )
    ).toBe(8);
  });
});

describe("the gutter beside a pie's dial", () => {
  /** A full turn's slice from its start to its end in degrees, with no pad, worth its arc. */
  const slice = (
    key: string,
    text: string,
    angles: SliceAngles,
    value = angles.end - angles.start
  ): PieSlice => ({
    key,
    label: { text, spoken: text },
    role: "chart-1",
    paint: "var(--chart-1)",
    stops: undefined,
    series: 0,
    angles,
    value,
    quality: undefined,
  });
  // One slice from 0° to 300°, then nineteen of 59/19° each, then the lightest, 1°, from 359° to
  // 360°. Every small slice's label sits on the left half.
  const small = Array.from({ length: 19 }, (_, index) =>
    slice(
      `c${String(index)}`,
      `C${String(index)}`,
      { start: 300 + (index * 59) / 19, end: 300 + ((index + 1) * 59) / 19, pad: 0 },
      59 / 19
    )
  );
  const slices = [
    slice("a", "A", { start: 0, end: 300, pad: 0 }),
    ...small,
    slice("long", "Long", { start: 359, end: 360, pad: 0 }),
  ];
  const pie: PieDrawing = {
    track: { start: 0, end: 360, width: 360, direction: 1 },
    fill: { start: 0, end: 360, width: 360, direction: 1 },
    innerRadius: 0.6,
    slices,
    over: false,
    share: () => null,
    folds: () => false,
  };
  const box = { left: -1, top: -1, right: 1, bottom: 1 };
  // Every label is one 16 px line of 20 px, the lightest one of 400 px.
  const sizes = slices.map(({ key }) => ({ width: key === "long" ? 400 : 20, height: 16 }));
  // 30 px above and below the dial, a 16 px root and an 8 px pop.
  const fit = { gutter: { top: 30, bottom: 30 }, rem: 16, pop: 8 };

  it("asks for no gutter for a label that hides on the nominal dial", () => {
    // The nominal dial is 184 px across, 92 px to the unit, and its left side holds 184 + 60 = 244
    // px. Its twenty labels need 20 · 16 = 320 px, so the five lightest hide: the long one, then four
    // of the nineteen equal ones. Each label left reaches at most 1.08 · 92 + 8 + 4 + 20 − 92 = 39.36
    // px past the rim, less the 8 px pop 31.36 px, 1.96 rem, which the 4.5 rem gutter holds. The long
    // label alone would reach at least 0 + 8 + 4 + 400 − 92 − 8 = 312 px, 19.5 rem, and ask for 24.
    const sides = pieLabelSides(pie, sizes, 92, "outside");
    expect(pieLabelGutter(pie, box, sizes, sides, fit)).toBeUndefined();
  });
});

describe("the labels a crowded side hides", () => {
  /** A full turn of the given values, A1 onward, with the given pad in degrees. */
  const turn = (values: readonly number[], padAngle = 0): PieDrawing => {
    const angles = pieAngles(values, { start: 0, end: 360, width: 360, direction: 1 }, padAngle);
    return {
      track: { start: 0, end: 360, width: 360, direction: 1 },
      fill: { start: 0, end: 360, width: 360, direction: 1 },
      innerRadius: 0,
      slices: values.map((value, index): PieSlice => ({
        key: `a${String(index + 1)}`,
        label: { text: `A${String(index + 1)}`, spoken: `A${String(index + 1)}` },
        role: "chart-1",
        paint: "var(--chart-1)",
        stops: undefined,
        series: index,
        angles: angles[index] ?? null,
        value,
        quality: undefined,
      })),
      over: false,
      share: () => null,
      folds: () => false,
    };
  };
  /** The indices of the labels that hide at rest in a span 100 px tall above the center. */
  const crowded = (pie: PieDrawing, sizes: readonly { width: number; height: number }[]): number[] => {
    const sides = pieLabelSides(pie, sizes, 100, "outside");
    const placed = placePieLabels(pie, sizes, 100, sides, { bounds: { top: -1.3, bottom: -0.3 } });
    return placed.flatMap((at, index) => (pieLabelCrowded(at) ? [index] : []));
  };

  it("hides the taller of two labels of equal value first", () => {
    // One slice of 10,000 bisects just short of 180° on the right, and six of 1 bisect just short
    // of 360° on the left, A3 two 16 px lines and the rest one. The left's 5 · 16 + 32 = 112 px
    // pass the 100 px span, and hiding A3 alone leaves 80 px, which fits.
    const sizes = [1, 1, 2, 1, 1, 1, 1].map((lines) => ({ width: 20, height: 16 * lines }));
    expect(crowded(turn([10_000, 1, 1, 1, 1, 1, 1]), sizes)).toEqual([2]);
  });

  it("keeps a label worth ten ahead of those worth one beside a slice of ten trillion", () => {
    // A1 bisects just short of 180° on the right. A2 to A11, worth 1 each, and A12, worth 10, all
    // bisect within a billionth of a degree of 360° on the left, where the 100 px span holds six of
    // the eleven 16 px lines. The five that hide are the later five of those worth 1.
    const values = [10_000_000_000_000, ...Array.from({ length: 10 }, () => 1), 10];
    const sizes = values.map(() => ({ width: 20, height: 16 }));
    expect(crowded(turn(values), sizes)).toEqual([6, 7, 8, 9, 10]);
  });

  it("hides by each slice's value, not by its arc, when a negative pad overlaps the slices", () => {
    // One slice of 10,000, ten of 2 and the last of 3, a full turn with each slice but the last
    // running a degree under the next, so A12 draws the shortest arc. A1 then ends at 360.17°, its
    // bisector at 180.09° on the left. A2 to A6 bisect just short of 360° on the left, A7 to A11
    // just past it on the right, and A12 at 359.95° on the left. The span, 100 px tall, holds six
    // 16 px lines, so the left's seven labels hide one: the later of the lightest values, A6, and
    // not A12, worth 3.
    const values = [10_000, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 3];
    const angles = pieAngles(values, { start: 0, end: 360, width: 360, direction: 1 }, -1);
    const slices = values.map((_, index): PieSlice => ({
      key: `a${String(index + 1)}`,
      label: { text: `A${String(index + 1)}`, spoken: `A${String(index + 1)}` },
      role: "chart-1",
      paint: "var(--chart-1)",
      stops: undefined,
      series: index,
      angles: angles[index] ?? null,
      value: values[index] ?? 0,
      quality: undefined,
    }));
    const pie: PieDrawing = {
      track: { start: 0, end: 360, width: 360, direction: 1 },
      fill: { start: 0, end: 360, width: 360, direction: 1 },
      innerRadius: 0,
      slices,
      over: false,
      share: () => null,
      folds: () => false,
    };
    const sizes = values.map(() => ({ width: 20, height: 16 }));
    const sides = pieLabelSides(pie, sizes, 100, "outside");
    const placed = placePieLabels(pie, sizes, 100, sides, { bounds: { top: -1.3, bottom: -0.3 } });
    expect(placed.flatMap((at, index) => (pieLabelCrowded(at) ? [index] : []))).toEqual([5]);
  });
});
