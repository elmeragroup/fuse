// Polar labels. Unit under test: insideLabel, outsideLabels, angleLabel, labelRoom, rayLabelReach,
// rayLabelsRoom, spokeLabelsRoom, rayLabelMaxWidth and chart.css's room rules. Oracles: a
// three-slice fixture, chart-1, chart-seq-4 and chart-other, which gives one inside and two outside
// labels; leaders that leave the rim on the slice's bisector and turn 8 % past it; d3's arc
// centroid, which d3-shape's own tests check through arc-path.test.ts;
// the property that no two label boxes overlap; a bunched column's boxes and leaders outside the
// disc and inside the plot, no leader through another label's box, and the lightest labels hidden
// where they do not fit; a routed leader's bends on a 20° grid; a label at 360° read as at 0°; a
// label hidden past the plot's width, the lighter of two labels hidden there, one moved by a leader
// within the clearance of its box, and a straight leader that a routed one would cross moved out,
// each worked by hand, with no two shown leaders crossing; a ray label's reach past a 100 px rim,
// sin θ · (100 + 6 + sin θ · w/2 + cos θ · 6) + w/2 − 100, with the gutter it asks for in rem at a
// 16 px root, rounded up to the next listed room; the lines past a gutter, a part of a line
// counting whole, half a pixel let through, and at most 4; the reach of a box on its ray
// that rayLabelMaxWidth's JSDoc states, which the widest label it allows meets at one gutter's
// edge; and LABEL_ROOMS, MAX_LABEL_LINES and POLAR_ROOM_CAP, which chart.css's rules must
// reproduce.
import fc from "fast-check";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import type { PolarPoint } from "./polar-angle";
import {
  angleLabel,
  insideLabel,
  LABEL_ROOMS,
  labelLines,
  labelRoom,
  MAX_LABEL_LINES,
  outsideLabels,
  POLAR_ROOM_CAP,
  rayLabelMaxWidth,
  rayLabelReach,
  rayLabelsRoom,
  spokeLabelsRoom,
} from "./polar-labels";
import type { LabelBox } from "./polar-labels";

describe("inside labels", () => {
  // A donut of three 120° slices from a 62 to a 100 radius, and a 30 by 16 label.
  const slice = (index: number) => ({
    innerRadius: 62,
    outerRadius: 100,
    startAngle: 120 * index,
    endAngle: 120 * (index + 1),
  });
  const size = { width: 30, height: 16 };

  it("puts chart-1's label inside and the sequential and Other labels outside", () => {
    const placements = [true, false, false].map((onColor, index) => insideLabel(slice(index), size, onColor));
    expect(placements.map(({ placement }) => placement)).toEqual(["inside", "outside", "outside"]);
  });

  it("centers the inside box on d3's centroid, mid-radius on the bisector", () => {
    // The centroid sits at radius 81 on 60°: (81·sin 60°, −81·cos 60°) = (70.148, −40.5).
    const placed = insideLabel(slice(0), size, true);
    if (placed.placement !== "inside") throw new Error("expected an inside label");
    expect(placed.box.left + 15).toBeCloseTo(81 * Math.sin(Math.PI / 3), 9);
    expect(placed.box.top + 8).toBeCloseTo(-40.5, 9);
  });

  it("moves a label outside when its box leaves the slice", () => {
    expect(insideLabel({ ...slice(0), endAngle: 10 }, size, true).placement).toBe("outside");
  });
});

describe("outside labels", () => {
  it("leaves the rim on the bisector and turns 8 % past it", () => {
    const [label] = outsideLabels([45], [{ width: 40, height: 16 }], { radius: 100, reach: 0.08, run: 8 });
    const sin = Math.sin(Math.PI / 4);
    expect(label?.leader[0]?.x).toBeCloseTo(100 * sin, 9);
    expect(label?.leader[0]?.y).toBeCloseTo(-100 * sin, 9);
    expect(label?.elbow.x).toBeCloseTo(108 * sin, 9);
    expect(label?.end.x).toBeCloseTo(108 * sin + 8, 9);
    expect(label?.side).toBe("end");
    expect(label?.box.left).toBeCloseTo(108 * sin + 8, 9);
  });

  it("ends a left-hand label's box at its leader's end", () => {
    const [label] = outsideLabels([270], [{ width: 40, height: 16 }], { radius: 100, reach: 0.08, run: 8 });
    expect(label?.side).toBe("start");
    expect(label?.box.left).toBeCloseTo(-108 - 8 - 40, 9);
  });

  it("never overlaps two boxes", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            angle: fc.double({ min: 0, max: 359.99, noNaN: true }),
            width: fc.integer({ min: 8, max: 120 }),
            height: fc.integer({ min: 12, max: 24 }),
          }),
          { minLength: 1, maxLength: 24 }
        ),
        fc.integer({ min: 20, max: 300 }),
        (labels, radius) => {
          const boxes = outsideLabels(
            labels.map(({ angle }) => angle),
            labels,
            { radius, reach: 0.08, run: 8 }
          ).map(({ box }) => box);
          boxes.forEach((a, i) => {
            boxes.slice(i + 1).forEach((b) => expect(overlaps(a, b)).toBe(false));
          });
        }
      )
    );
  });

  // A 100 radius dial in a plot 130 above and below its center, and eleven 60 px labels bunched at
  // one angle, as eleven slices near 0 % next to one at 99.9 % draw them.
  const column = { top: -130, bottom: 130 };
  const geometry = { radius: 100, reach: 0.08, run: 8 };
  const weights = [9, 8, 1, 7, 6, 2, 5, 4, 3, 10, 11];
  const allShown = Array.from({ length: 11 }, () => false);
  // Eleven 32 px boxes need 352 of the plot's 260, so the three lightest hide.
  const threeHidden = [false, false, true, false, false, true, false, false, true, false, false];

  it.each([
    [359, 16, allShown],
    [359, 32, threeHidden],
    [270, 16, allShown],
    [270, 32, threeHidden],
  ])("keeps a column bunched at %i° off the dial and inside the plot at %i px", (angle, height, hidden) => {
    const bunched = Array.from({ length: 11 }, () => angle);
    const labels = outsideLabels(
      bunched,
      bunched.map(() => ({ width: 60, height })),
      geometry,
      { ...column, weights }
    );
    const shown = labels.filter((label) => label.hidden !== true);
    for (const { box } of shown) {
      expect(nearestToCenter(box)).toBeGreaterThanOrEqual(100 - 1e-9);
      expect(box.top).toBeGreaterThanOrEqual(-130 - 1e-9);
      expect(box.top + box.height).toBeLessThanOrEqual(130 + 1e-9);
    }
    shown.forEach(({ box: a }, i) => {
      shown.slice(i + 1).forEach(({ box: b }) => expect(overlaps(a, b)).toBe(false));
    });
    for (const { leader } of shown) {
      leader.slice(1).forEach((point, at) => {
        const from = leader[at] ?? point;
        expect(segmentToCenter(from, point)).toBeGreaterThanOrEqual(100 - 1e-9);
      });
    }
    // No leader runs through another shown label's box.
    for (const { leader, box: own } of shown) {
      leader.slice(1).forEach((point, at) => {
        const from = leader[at] ?? point;
        for (const { box } of shown) if (box !== own) expect(segmentCrossesBox(from, point, box)).toBe(false);
      });
    }
    expect(labels.map((label) => label.hidden)).toEqual(hidden);
  });

  it("bends a routed leader only at multiples of 20°, which divide the half turn, at an 8 % reach", () => {
    // A chord of the elbow's circle clears the rim while it spans under 2 · acos(1 / 1.08) =
    // 44.38°, so the bends may sit 22.19° apart at most, and 180 / ⌈180 / 22.19⌉ = 20° is the
    // largest step that divides 180°.
    const bunched = Array.from({ length: 11 }, () => 359);
    const labels = outsideLabels(
      bunched,
      bunched.map(() => ({ width: 60, height: 16 })),
      geometry,
      { ...column, weights }
    );
    const bends = labels.flatMap(({ leader }) => {
      // Only the last point on the circle, where the leader leaves it for the elbow, lies off the
      // grid.
      const onCircle = leader.filter(({ x, y }) => Math.abs(Math.hypot(x, y) - 108) < 1e-9);
      return onCircle.slice(0, -1);
    });
    expect(bends.length).toBeGreaterThan(0);
    for (const { x, y } of bends) {
      const degrees = ((((Math.atan2(x, -y) * 180) / Math.PI) % 360) + 360) % 360;
      expect(Math.abs(degrees / 20 - Math.round(degrees / 20))).toBeLessThan(1e-9);
    }
  });

  it.each([360, 720])("reads a lone label at %i° as at 12 o'clock", (angle) => {
    // At 0° the leader leaves the rim at (0, −100) and turns at (0, −108), a straight leader that
    // stays outside the dial, then runs 8 right.
    const [label] = outsideLabels([angle], [{ width: 60, height: 16 }], geometry);
    expect(label?.side).toBe("end");
    const points = label?.leader.map(({ x, y }) => [x, y]) ?? [];
    expect(points).toHaveLength(3);
    [
      [0, -100],
      [0, -108],
      [8, -108],
    ].forEach(([x = 0, y = 0], at) => {
      expect(points[at]?.[0]).toBeCloseTo(x, 9);
      expect(points[at]?.[1]).toBeCloseTo(y, 9);
    });
  });

  it("reads a lone label at −90° as at 9 o'clock, on the left", () => {
    // −90° is 270°: the leader leaves the rim at (−100, 0), turns at (−108, 0) and runs 8 left, and
    // the label ends at the leader's end.
    const [label] = outsideLabels([-90], [{ width: 60, height: 16 }], geometry);
    expect(label?.side).toBe("start");
    const points = label?.leader.map(({ x, y }) => [x, y]) ?? [];
    expect(points).toHaveLength(3);
    [
      [-100, 0],
      [-108, 0],
      [-116, 0],
    ].forEach(([x = 0, y = 0], at) => {
      expect(points[at]?.[0]).toBeCloseTo(x, 9);
      expect(points[at]?.[1]).toBeCloseTo(y, 9);
    });
  });

  it("hides a label whose leader or box cannot reach a place inside the span's width", () => {
    // A plot 20 either side of the center, as a narrow sweep's box leaves. At 2° the elbow sits at
    // (3.77, −107.93) and the leader ends 8 right, at 11.77. At 10° it sits at 18.75, 106.36 above;
    // the box 16 below the first moves it to −91.93, where its straight leader from the rim at
    // (17.36, −98.48) dips into the dial (46.37 · 17.36 + 91.93 · 98.48 < 100²), so it moves to the
    // column 108 out, past the plot's right edge, and hides.
    const labels = outsideLabels(
      [2, 10],
      [
        { width: 60, height: 16 },
        { width: 60, height: 16 },
      ],
      geometry,
      { top: -130, bottom: 0, left: -20, right: 20, weights: [1, 1] }
    );
    expect(labels.map(({ hidden }) => hidden)).toEqual([false, true]);
    expect(labels[1]?.leader).toEqual([]);
    for (const { leader, end, hidden } of labels) {
      if (hidden) continue;
      for (const { x } of [...leader, end]) {
        expect(x).toBeGreaterThanOrEqual(-20);
        expect(x).toBeLessThanOrEqual(20);
      }
    }
  });

  it("moves a label to the column when another leader passes within the clearance of its box", () => {
    // At 80° the elbow sits at (106.36, −18.75) and the box spans y −26.75 to −10.75 from x 114.36.
    // At 90° the leader runs along y 0 from (100, 0) to (116, 0), 10.75 below that box and inside a
    // 12 clearance, so the 80° label moves to the column 108 out, where the 90° elbow already sits.
    const labels = outsideLabels(
      [80, 90],
      [
        { width: 60, height: 16 },
        { width: 60, height: 16 },
      ],
      { ...geometry, clearance: 12 },
      { ...column, weights: [1, 1] }
    );
    expect(labels.map(({ elbow }) => elbow.x)).toEqual([108, 108]);
  });

  it("moves a straight leader to the column when a routed leader crosses it", () => {
    // Near 9 o'clock the 283° label sits highest, the 282° label 24 below it at −0.3 and the 281°
    // label 24 lower again at 23.7, below its own rim point at −19.08. Its straight leader would
    // enter the dial, so it routes round the circle from 280° down to its elbow at 257.62°, past the
    // 282° label's straight leader from (−97.81, −20.79) to (−105.64, −0.3).
    const bisectors = [281, 282, 283];
    const labels = outsideLabels(
      bisectors,
      bisectors.map(() => ({ width: 60, height: 24 })),
      { ...geometry, standoff: 4, clearance: 1 },
      { top: -135, bottom: 135, weights: [1, 1, 1] }
    );
    expect(labels.map(({ hidden }) => hidden)).toEqual([false, false, false]);
    for (const { leader } of labels)
      leader.slice(1).forEach((point, at) => {
        expect(segmentToCenter(leader[at] ?? point, point)).toBeGreaterThanOrEqual(100 - 1e-9);
      });
    labels.forEach(({ leader: a }, i) => {
      labels.slice(i + 1).forEach(({ leader: b }) => expect(leadersCross(a, b)).toBe(false));
    });
  });

  it("hides the lighter label when the heavier one cannot fit the span's width beside it", () => {
    // A plot 20 either side of the center. Alone, the 3° label turns at (5.65, −107.85) and its box
    // starts 8 + 4 further right, at 17.65, inside the plot. Under the 2° label it moves down 16,
    // where its straight leader enters the dial, so it would move out to 108, past the plot's edge. The
    // 2° label weighs less, so it hides and the 3° label keeps its own place.
    const labels = outsideLabels(
      [2, 3],
      [
        { width: 60, height: 16 },
        { width: 60, height: 16 },
      ],
      { ...geometry, standoff: 4, clearance: 1 },
      { top: -130, bottom: 0, left: -20, right: 20, weights: [1, 1_000_000] }
    );
    expect(labels.map(({ hidden }) => hidden)).toEqual([true, false]);
    expect(labels[1]?.box.left).toBeCloseTo(108 * Math.sin((3 * Math.PI) / 180) + 12, 9);
  });

  it("hides at once a label that cannot fit the span's width even alone below its top", () => {
    // A plot from 110 above the center to 85 right of it. Alone at 15°, the 48 tall label would sit
    // 104.32 above the center, its box's near edge √(100² − 80.32²) = 59.57 out, with 20 that cannot
    // wrap reaching 79.57. Below the plot's top it sits 86 above, its near edge √(100² − 62²) = 78.46
    // out and its 20 reaching 98.46, past the plot, so it hides. The 2° label then fits: 102 above,
    // its near edge √(100² − 94²) = 34.12 out, its 20 reaching 54.12.
    const labels = outsideLabels(
      [2, 15],
      [
        { width: 60, height: 16, min: 20 },
        { width: 60, height: 48, min: 20 },
      ],
      { ...geometry, standoff: 4, clearance: 1 },
      { top: -110, bottom: 0, left: -200, right: 85, weights: [1, 1000] }
    );
    expect(labels.map(({ hidden }) => hidden)).toEqual([false, true]);
  });

  it("keeps a label's elbow when its relaxed leader already clears the dial", () => {
    // At 60° the elbow sits 54 above the center, at 62° 50.7, which moves down to −54 + 16 = −38.
    // Its leader from the rim at 62° to (108 · sin 62°, −38) stays outside the dial.
    const [, label] = outsideLabels(
      [60, 62],
      [
        { width: 40, height: 16 },
        { width: 40, height: 16 },
      ],
      geometry,
      { ...column, weights: [1, 1] }
    );
    expect(label?.leader).toHaveLength(3);
    expect(label?.elbow.x).toBeCloseTo(108 * Math.sin((62 * Math.PI) / 180), 9);
    expect(label?.box.top).toBeCloseTo(-46, 9);
    expect(label?.hidden).toBe(false);
  });
});

describe("an outside label's box near the dial", () => {
  it("moves a tall label at 12 o'clock out along x until its box clears the dial", () => {
    // A 48 px box centered 108 above the center reaches down to 84. Its near edge, 8 of run and 4 of
    // standoff past the elbow, clears a 100 radius at √(100² − 84²) = 54.26 out.
    const [label] = outsideLabels([0], [{ width: 60, height: 48 }], {
      radius: 100,
      reach: 0.08,
      run: 8,
      standoff: 4,
    });
    expect(label?.elbow.x).toBeCloseTo(Math.sqrt(100 ** 2 - 84 ** 2) - 12, 9);
    expect(label?.elbow.y).toBeCloseTo(-108, 9);
    expect(label?.leader).toHaveLength(3);
  });
});

/** How near a box comes to the center. */
function nearestToCenter(box: LabelBox): number {
  const x = Math.min(Math.max(0, box.left), box.left + box.width);
  const y = Math.min(Math.max(0, box.top), box.top + box.height);
  return Math.hypot(x, y);
}

/** How near a straight segment comes to the center. */
function segmentToCenter(from: PolarPoint, to: PolarPoint): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = dx * dx + dy * dy;
  const t = length === 0 ? 0 : Math.min(1, Math.max(0, -(from.x * dx + from.y * dy) / length));
  return Math.hypot(from.x + t * dx, from.y + t * dy);
}

/** Which side of the line from a to b the point c lies on: positive, negative or 0 on the line. */
function turn(a: PolarPoint, b: PolarPoint, c: PolarPoint): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

/** Whether two segments cross at a point inside both, touching and running along each other apart. */
function segmentsCross(a: PolarPoint, b: PolarPoint, c: PolarPoint, d: PolarPoint): boolean {
  const epsilon = 1e-9;
  const apart = (p: number, q: number) => (p > epsilon && q < -epsilon) || (p < -epsilon && q > epsilon);
  return apart(turn(a, b, c), turn(a, b, d)) && apart(turn(c, d, a), turn(c, d, b));
}

/** Whether two leaders cross, one segment of each through the other. */
function leadersCross(a: readonly PolarPoint[], b: readonly PolarPoint[]): boolean {
  return a
    .slice(1)
    .some((to, at) => b.slice(1).some((end, from) => segmentsCross(a[at] ?? to, to, b[from] ?? end, end)));
}

/**
 * Whether a straight segment passes through a box's inside, touching its edges apart: an endpoint
 * lies inside the box, or the segment crosses one of its four edges.
 */
function segmentCrossesBox(from: PolarPoint, to: PolarPoint, box: LabelBox): boolean {
  const epsilon = 1e-9;
  const right = box.left + box.width;
  const bottom = box.top + box.height;
  const inside = ({ x, y }: PolarPoint) =>
    x > box.left + epsilon && x < right - epsilon && y > box.top + epsilon && y < bottom - epsilon;
  if (inside(from) || inside(to)) return true;
  const corners = [
    { x: box.left, y: box.top },
    { x: right, y: box.top },
    { x: right, y: bottom },
    { x: box.left, y: bottom },
  ];
  return corners.some((corner, at) => segmentsCross(from, to, corner, corners[(at + 1) % 4] ?? corner));
}

/** Whether two boxes share any area, touching edges apart. */
function overlaps(a: LabelBox, b: LabelBox): boolean {
  const epsilon = 1e-9;
  return (
    a.left + a.width > b.left + epsilon &&
    b.left + b.width > a.left + epsilon &&
    a.top + a.height > b.top + epsilon &&
    b.top + b.height > a.top + epsilon
  );
}

describe("angle labels", () => {
  it.each([
    [0, 0.5, 1],
    [90, 0, 0.5],
    [180, 0.5, 0],
    [270, 1, 0.5],
    [45, 0, 1],
  ])("aligns a label at %i° away from the center", (angle, alignX, alignY) => {
    const label = angleLabel(angle, 110);
    expect([label.alignX, label.alignY]).toEqual([alignX, alignY]);
  });
});

describe("label rooms", () => {
  it.each([
    [4.5, 4.5, undefined],
    [4.51, 4.5, 5],
    [2.3, 2.25, 2.5],
    [7.2, 4.5, 8],
    [30, 4.5, 24],
  ])("asks for a %d rem reach over a %d rem gutter: %s", (reach, base, room) => {
    expect(labelRoom(reach, base)).toBe(room);
  });
});

describe("label lines", () => {
  it.each([
    [0.4, 16, undefined],
    [1, 16, 1],
    [16, 16, 1],
    [17, 16, 2],
    [40, 32, 2],
    [200, 16, 4],
  ])("grows the gutter for a %d px reach past it on a %d px line by %s lines", (over, line, lines) => {
    expect(labelLines(over, line)).toBe(lines);
  });
});

describe("ray labels", () => {
  it.each([
    // Beside the dial: the gap and the whole width, 6 + 100.
    [90, 100, 106],
    [270, 100, 106],
    // Above it: half the width across, 50 − 100.
    [0, 100, -50],
    // At 30°: 0.5 · (100 + 6 + 25 + 0.866 · 6) + 50 − 100.
    [30, 100, 18.098],
  ])("reaches past the rim at %i°, %i px wide, by %d px", (angle, width, reach) => {
    expect(rayLabelReach(angle, width)).toBeCloseTo(reach, 3);
  });

  it("asks for no room while the outside-label gutter of 4.5 rem holds the widest label", () => {
    // 6 + 66 = 72 px, 4.5 rem.
    expect(rayLabelsRoom([{ angle: 90, width: 66, shownAt: "always" }])).toBeUndefined();
  });

  it("asks for the room of the label that reaches furthest", () => {
    // 6 + 74 = 80 px is 5 rem, while the 200 px label above the dial reaches no further than it.
    expect(
      rayLabelsRoom([
        { angle: 0, width: 200, shownAt: "always" },
        { angle: 90, width: 74, shownAt: 160 },
      ])
    ).toBe(5);
  });

  it("leaves out a label the axis shows only on a dial wider than the nominal 200 px", () => {
    // The 200 px label beside the dial would reach 206 px, but shows only from 240 px.
    expect(
      rayLabelsRoom([
        { angle: 90, width: 200, shownAt: 240 },
        { angle: 270, width: 200, shownAt: "none" },
        { angle: 0, width: 60, shownAt: "always" },
      ])
    ).toBeUndefined();
  });

  it("reads a radar's labels on their spokes, past the axis's thinning", () => {
    // Four spokes at 0°, 90°, 180° and 270°. Twenty W's, 20 · 10.646 = 212.92 px wide, reach
    // 6 + 212.92 = 218.92 px beside the dial, 13.68 rem, so 16 rem; above it, 106.46 − 100 px.
    const wide = { text: "W".repeat(20) };
    const always = ["always", "always", "always", "always"] as const;
    expect(spokeLabelsRoom([{ text: "A" }, wide, { text: "B" }, { text: "C" }], always)).toBe(16);
    expect(spokeLabelsRoom([wide, { text: "A" }, wide, { text: "B" }], always)).toBeUndefined();
    expect(
      spokeLabelsRoom([{ text: "A" }, wide, { text: "B" }, { text: "C" }], ["always", "none", "always", 160])
    ).toBeUndefined();
  });
});

/** A dial's radius, its gutters beside and above it and the root's font size, in CSS pixels. */
type Sizes = {
  readonly radius: number;
  readonly roomX: number;
  readonly roomY: number;
  readonly rem: number;
};

/**
 * A CSS length expression of calc(), min(), the four operators, numbers in px, rem and % of the
 * layer, which is the dial's width, and the frame's two gutters, in CSS pixels.
 */
function cssLength(expression: string, at: Sizes): number {
  const tokens =
    expression
      .replaceAll("var(--_room-x)", `${String(at.roomX)}px`)
      .replaceAll("var(--_room-y-base)", `${String(at.roomY)}px`)
      .match(/calc\(|min\(|\d*\.?\d+(?:px|rem|%)?|[-+*/(),]/gu) ?? [];
  let next = 0;
  const take = (): string => {
    next += 1;
    return tokens[next - 1] ?? "";
  };
  const primary = (): number => {
    const token = take();
    if (token === "-") return -primary();
    if (token === "calc(" || token === "(") {
      const value = sum();
      take();
      return value;
    }
    if (token === "min(") {
      const values = [sum()];
      while (take() === ",") values.push(sum());
      return Math.min(...values);
    }
    const value = Number.parseFloat(token);
    if (token.endsWith("rem")) return value * at.rem;
    if (token.endsWith("%")) return (value / 100) * 2 * at.radius;
    return value;
  };
  const product = (): number => {
    let value = primary();
    while (tokens[next] === "*" || tokens[next] === "/")
      value = take() === "*" ? value * primary() : value / primary();
    return value;
  };
  const sum = (): number => {
    let value = product();
    while (tokens[next] === "+" || tokens[next] === "-")
      value = take() === "+" ? value + product() : value - product();
    return value;
  };
  return sum();
}

describe("a ray label's wrap width", () => {
  /** How far a box w wide and h high on its ray reaches from the dial's center, by the JSDoc. */
  const reach = (angle: number, radius: number, width: number, height: number) => {
    const sin = Math.abs(Math.sin((angle * Math.PI) / 180));
    const cos = Math.abs(Math.cos((angle * Math.PI) / 180));
    const along = radius + 6 + (sin * width) / 2 + (cos * height) / 2;
    return { x: sin * along + width / 2, y: cos * along + height / 2, slanted: sin * cos > 1e-6 };
  };
  const SIZES: readonly Sizes[] = [
    { radius: 100, roomX: 72, roomY: 22, rem: 16 },
    { radius: 72, roomX: 112, roomY: 44, rem: 32 },
  ];

  it.each([0, 30, 60, 90, 120, 150, 180, 225, 270, 330])(
    "lets a label at %i° wrap to the widest whose box keeps within a gutter and meets its edge",
    (angle) => {
      for (const at of SIZES) {
        const width = cssLength(rayLabelMaxWidth(angle), at);
        // Across x the box counts a second 1rem line, and across y its 12 px box alone.
        const across = reach(angle, at.radius, width, 12 + at.rem);
        const down = reach(angle, at.radius, width, 12);
        const slack = [at.radius + at.roomX - across.x];
        if (down.slanted) slack.push(at.radius + at.roomY - down.y);
        for (const room of slack) expect(room).toBeGreaterThan(-0.05);
        expect(Math.min(...slack)).toBeCloseTo(0, 1);
      }
    }
  );
});

describe("chart.css's room rules", () => {
  // Unit under test: chart.css's data-room, data-room-y and --_room-x rules. Oracles: LABEL_ROOMS,
  // a rule for each room that sets the gutter to that many rem; MAX_LABEL_LINES, a rule for each
  // count from 1 that sets the lines to it; and POLAR_ROOM_CAP, the cap of each grown gutter.
  const css = readFileSync(new URL("../chart.css", import.meta.url), "utf8");

  it("holds one rule per listed room", () => {
    const rules = [
      ...css.matchAll(
        /\[data-slot="chart-polar-frame"\]:has\(> \[data-room="([\d.]+)"\]\) \{\s*--_label-room: ([\d.]+)rem;/gu
      ),
    ].map((match) => [Number(match[1]), Number(match[2])]);
    expect(rules).toEqual(LABEL_ROOMS.map((room) => [room, room]));
  });

  it("holds one rule per line count", () => {
    const rules = [
      ...css.matchAll(
        /\[data-slot="chart-polar-frame"\]:has\(> \[data-room-y="(\d+)"\]\) \{\s*--_label-lines: (\d+);/gu
      ),
    ].map((match) => [Number(match[1]), Number(match[2])]);
    expect(rules).toEqual(Array.from({ length: MAX_LABEL_LINES }, (_, index) => [index + 1, index + 1]));
  });

  it("caps each gutter that grows to a room at the same share of the figure", () => {
    const caps = [...css.matchAll(/--_room-x: min\(.*var\(--_label-room, 0rem\).*, ([\d.]+)cqi\);/gu)].map(
      (match) => Number(match[1]) / 100
    );
    expect(caps).toEqual([POLAR_ROOM_CAP, POLAR_ROOM_CAP]);
  });
});
