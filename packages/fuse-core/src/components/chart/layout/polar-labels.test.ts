// Polar labels. Unit under test: insideLabel, outsideLabels, angleLabel, labelRoom, rayLabelReach,
// rayLabelsRoom, spokeLabelsRoom, rayLabelMaxWidth and chart.css's room rules. Oracles: a
// three-slice fixture, chart-1, chart-seq-4 and chart-other, which gives one inside and two outside
// labels; leaders that leave the rim on the slice's bisector and turn 8 % past it; d3's arc
// centroid, which d3-shape's own tests check through arc-path.test.ts;
// the property that no two label boxes overlap; and, written by hand, a ray label's reach past a
// 100 px rim, sin θ · (100 + 6 + sin θ · w/2 + cos θ · 6) + w/2 − 100, with the gutter it asks for
// in rem at a 16 px root, rounded up to the next listed room; the lines past a gutter, a part
// of a line counting whole, half a pixel let through, and at most 4; the reach of a box on its ray
// that rayLabelMaxWidth's JSDoc states, which the widest label it allows meets at one gutter's
// edge; and LABEL_ROOMS, MAX_LABEL_LINES and POLAR_ROOM_CAP, which chart.css's rules must
// reproduce.
import fc from "fast-check";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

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
    expect(label?.anchor.x).toBeCloseTo(100 * sin, 9);
    expect(label?.anchor.y).toBeCloseTo(-100 * sin, 9);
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
});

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
