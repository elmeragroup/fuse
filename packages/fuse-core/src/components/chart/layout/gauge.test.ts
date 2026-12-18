// A gauge's geometry. Unit under test: gaugeOffset, gaugePlace, litMarks, notchLayout,
// rulerSpacing, rulerTicks, rangeOffsets, dotRings, reached, bandPath and rulerLabelFit. Oracles,
// written by hand: a 270° sweep reads 3.9 of 0 to 5 kWh at 0.78 · 270 = 210.6°; 40 notches light
// round(40 · 0.78) = 31, and any reading above `min` lights one; a 2 px gap at the notches' inner
// edge, 0.84 of a 100 px radius, spans 2 / 84 rad; the round ruler steps of 0 to 5 kWh (1 kWh,
// minors of 0.2), 0 to 300 øre (50, minors of 10), 0 to 100 % (20, minors of 5), and 0 to 11 kW
// (1, after the steps of 2 that leave a remainder); Dots' rings 0.07 apart from 0.76 in, whose dots
// sit near 0.07 apart along a 270° arc: 0.76 · 3π/2 / 0.07 ≈ 51.2 gaps, so 52 dots, and
// 0.69 · 3π/2 / 0.07 ≈ 46.4, so 47; a full turn, which closes on itself: 40 notches and 40 gaps at
// 9° a pair, and no mark on max; and a band at a rim of 120 CSS px at 1 device pixel each, which
// keeps 1/120 rad of arc. An outside ruler's labels take the label bound's whole pixels: a digit
// is 8, "−" 11, and "," and "." 4. Each label reaches (1 + |x|) / 2 · w + 4|x| from its anchor at
// x = sin θ toward its own side. A figure W px wide with a gutter of G px draws a dial
// d = min(240, W − 2G) with (W − d) / 2 beside it. On a ±135° sweep the dial's radius covers
// d / 2 · (1 − |x|) of the reach. chart.css's rules must reproduce RULER_FIGURE_WIDTHS and
// GAUGE_POLAR_SIZE.
import fc from "fast-check";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
  bandPath,
  dotRings,
  GAUGE_POLAR_SIZE,
  gaugeOffset,
  gaugePlace,
  notchCenter,
  notchLayout,
  rangeOffsets,
  reached,
  RULER_FIGURE_WIDTHS,
  rulerLabelFit,
  rulerSpacing,
  rulerTicks,
} from "./gauge";
import { sweepOf } from "./polar-angle";
import { litMarks } from "./rings";

const GAUGE = sweepOf(-135, 135);
const KWH = { min: 0, max: 5 };

describe("gaugeOffset and gaugePlace", () => {
  it("places a reading on its share of the sweep and clamps one past either end", () => {
    expect(gaugeOffset(KWH, GAUGE, 3.9)).toBeCloseTo(210.6, 12);
    expect(gaugeOffset(KWH, GAUGE, 5.6)).toBe(270);
    expect(gaugeOffset(KWH, GAUGE, -1)).toBe(0);
    expect([5.6, -1, 3.9, 5, 0].map((value) => gaugePlace(KWH, value))).toEqual([
      "over",
      "under",
      "within",
      "within",
      "within",
    ]);
  });

  it("reads a domain that starts above 0 from its own minimum", () => {
    // 60 øre on a 20 to 120 øre dial sits 40 % of the way along.
    expect(gaugeOffset({ min: 20, max: 120 }, GAUGE, 60)).toBeCloseTo(108, 12);
  });
});

describe("litMarks", () => {
  it("lights the reading's share in whole notches, rounded", () => {
    expect(litMarks(210.6, 270, 40)).toBe(31);
    expect(litMarks(270, 270, 40)).toBe(40);
    expect(litMarks(0, 270, 40)).toBe(0);
  });

  it("lights one notch for any reading above the minimum", () => {
    expect(litMarks(0.01, 270, 40)).toBe(1);
  });

  it("never lights fewer notches for a larger offset", () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 270, noNaN: true }),
        fc.double({ min: 0, max: 270, noNaN: true }),
        (a, b) => {
          const [low, high] = a <= b ? [a, b] : [b, a];
          expect(litMarks(low, 270, 40)).toBeLessThanOrEqual(litMarks(high, 270, 40));
        }
      )
    );
  });
});

describe("notchLayout", () => {
  it("gives every gap 2 px at the notches' inner edge and every notch the rest in equal shares", () => {
    const layout = notchLayout(GAUGE, 40, { scale: 100, dpr: 1 });
    const gap = (2 / 84) * (180 / Math.PI);
    expect(layout.step - layout.width).toBeCloseTo(gap, 12);
    expect(layout.width).toBeCloseTo((270 - 39 * gap) / 40, 12);
    // The last notch ends on the sweep's end.
    expect(notchCenter(layout, 39) + layout.width / 2).toBeCloseTo(270, 12);
    expect(layout.corner).toBeCloseTo(0.015, 12);
  });

  it("rounds the gap to whole device pixels, one at least", () => {
    // 2 CSS px at a 1.5 dpr is 3 device px; at 0.4 it rounds to 1 device px, 2.5 CSS px.
    const sharp = notchLayout(GAUGE, 40, { scale: 100, dpr: 1.5 });
    expect(sharp.step - sharp.width).toBeCloseTo((2 / 84) * (180 / Math.PI), 12);
    const coarse = notchLayout(GAUGE, 40, { scale: 100, dpr: 0.4 });
    expect(coarse.step - coarse.width).toBeCloseTo((2.5 / 84) * (180 / Math.PI), 12);
  });
});

describe("a full turn", () => {
  const TURN = sweepOf(0, 360);

  it("closes with a gap as wide as every other between its last notch and its first", () => {
    const layout = notchLayout(TURN, 40, { scale: 100, dpr: 1 });
    // 40 gaps share the turn with 40 notches, so a notch and a gap make up 9°.
    expect(layout.step).toBeCloseTo(9, 12);
    const lastEnd = notchCenter(layout, 39) + layout.width / 2;
    const firstStart = notchCenter(layout, 0) - layout.width / 2 + 360;
    expect(firstStart - lastEnd).toBeCloseTo(layout.step - layout.width, 12);
  });

  it("draws no tick or dot on max, which lies on min", () => {
    const ticks = rulerTicks(KWH, TURN, { ticks: 25, majorEvery: 5 });
    expect(ticks).toHaveLength(25);
    expect(ticks.at(-1)?.value).toBeCloseTo(4.8, 12);
    const [ring] = dotRings(TURN, 1);
    expect(ring?.offsets.at(-1)).toBeLessThan(360);
  });
});

describe("rulerSpacing and rulerTicks", () => {
  it("picks round majors that divide the domain, with minors by the step's leading digit", () => {
    expect(rulerSpacing(KWH)).toEqual({ ticks: 25, majorEvery: 5 });
    expect(rulerSpacing({ min: 0, max: 300 })).toEqual({ ticks: 30, majorEvery: 5 });
    expect(rulerSpacing({ min: 0, max: 100 })).toEqual({ ticks: 20, majorEvery: 4 });
    // 0 to 11 kW takes no step of 2, but takes one of 1 kW for 11 majors.
    expect(rulerSpacing({ min: 0, max: 11 })).toEqual({ ticks: 55, majorEvery: 5 });
    // 0 to 7.3 has no round step that divides it.
    expect(rulerSpacing({ min: 0, max: 7.3 })).toEqual({ ticks: 20, majorEvery: 5 });
  });

  it("lays the ticks evenly from min to max, majors on their interval", () => {
    const ticks = rulerTicks(KWH, GAUGE, { ticks: 25, majorEvery: 5 });
    expect(ticks).toHaveLength(26);
    expect(ticks.filter(({ major }) => major).map(({ value }) => value)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(ticks[5]?.offset).toBeCloseTo(54, 12);
    expect(ticks.at(-1)).toEqual({ value: 5, offset: 270, major: true });
  });
});

describe("rangeOffsets", () => {
  it("clamps a range to the domain, in either order, and drops one outside it", () => {
    expect(rangeOffsets(KWH, GAUGE, 5, 4)).toEqual({ start: 216, end: 270 });
    expect(rangeOffsets(KWH, GAUGE, 4, 9)).toEqual({ start: 216, end: 270 });
    expect(rangeOffsets(KWH, GAUGE, 6, 9)).toBeNull();
  });
});

describe("dotRings and reached", () => {
  it("steps the rings in from 0.76 and spaces each ring's dots about as far apart, end to end", () => {
    const rings = dotRings(GAUGE, 2);
    expect(rings.map(({ radius }) => radius)).toEqual([0.76, 0.69]);
    expect(rings.map(({ offsets }) => offsets.length)).toEqual([52, 47]);
    expect(rings[0]?.offsets[0]).toBe(0);
    expect(rings[0]?.offsets.at(-1)).toBeCloseTo(270, 12);
    expect(rings[0]?.offsets[1]).toBeCloseTo(270 / 51, 12);
  });

  it("draws one to six rings", () => {
    expect(dotRings(GAUGE, 9)).toHaveLength(6);
    expect(dotRings(GAUGE, 0)).toHaveLength(1);
  });

  it("reaches the marks at or behind a reading above the minimum, and none at it", () => {
    expect([0, 100, 100.0000000001, 101].map((mark) => reached(mark, 100))).toEqual([
      true,
      true,
      true,
      false,
    ]);
    expect(reached(0, 0)).toBe(false);
  });
});

describe("bandPath", () => {
  // A band with square ends, so its path's first arc runs along the rim from the sweep's start to
  // the band's end angle, and that arc's end point is where the band reaches.
  const SQUARE = { inner: 0.9, outer: 1, corner: 0 };
  const MEASURED = { scale: 120, dpr: 1 };
  // The path keeps 3 decimals, so a point on the unit rim sits within 0.0005 of the exact one on
  // each axis, about 0.0007 along the rim.
  const ROUNDING = 1e-3;

  /** The point on the unit rim at `degrees` from 12 o'clock, clockwise, as SVG's y-down axes have it. */
  const rimPoint = (degrees: number): readonly [number, number] => {
    const radians = (degrees * Math.PI) / 180;
    return [Math.sin(radians), -Math.cos(radians)];
  };

  /** The end point of the path's first arc along the unit rim. */
  const rimEnd = (path: string): readonly [number, number] => {
    const end = /A1,1,0,[01],[01],(-?[\d.]+),(-?[\d.]+)/.exec(path);
    return [Number(end?.[1]), Number(end?.[2])];
  };

  it("keeps one device pixel of arc at the rim for an offset of 0.01°", () => {
    // One device pixel at a 120 px rim spans 1/120 rad along it, where 0.01° spans 0.00017 rad.
    const [startX, startY] = rimPoint(-135);
    const [endX, endY] = rimEnd(bandPath(0.01, SQUARE, GAUGE, MEASURED));
    const chord = Math.hypot(endX - startX, endY - startY);
    expect(chord).toBeGreaterThanOrEqual(2 * Math.sin(1 / 120 / 2) - ROUNDING);
    // It reaches clockwise from the start, the sweep's direction.
    expect(Math.atan2(endX, -endY)).toBeGreaterThan((-135 * Math.PI) / 180);
  });

  it("draws nothing at an offset of 0", () => {
    expect(bandPath(0, SQUARE, GAUGE, MEASURED)).toBe("");
  });

  it("ends on the sweep's end, at 135°, for an offset past the sweep", () => {
    const [x, y] = rimPoint(135);
    const [endX, endY] = rimEnd(bandPath(400, SQUARE, GAUGE, MEASURED));
    expect(endX).toBeCloseTo(x, 3);
    expect(endY).toBeCloseTo(y, 3);
  });
});

describe("an outside ruler's gutter", () => {
  /** A ruler tick at an offset from the sweep's start, with the label it prints. */
  const tick = (offset: number, text: string, major = true) => ({ value: offset, offset, major, text });
  const fit = (ticks: readonly ReturnType<typeof tick>[], sweep = GAUGE) =>
    rulerLabelFit(sweep, ticks, (mark) => ticks.find(({ offset }) => offset === mark.offset)?.text ?? "");

  it("asks for none while the ruler's 2.25 rem holds short labels, which show from the narrowest figure", () => {
    // "0" at −135°, 8 px wide, reaches 0.8536 · 8 + 2.83 = 9.7 px. A 120 px figure gives 33.6 px
    // beside a 52.8 px dial.
    expect(fit([tick(0, "0"), tick(135, "", false), tick(270, "5")])).toEqual({
      room: undefined,
      roomFrom: undefined,
      shownFrom: [120, undefined, 120],
    });
  });

  it("asks for the least gutter that shows a long label in the figure below the first the ruler's own holds it in", () => {
    // −1,000,000.00 at −135°, 95 px wide, reaches 0.8536 · 95 + 2.83 = 83.9 px. The ruler's own
    // gutter holds it from 360 px, 60 + 120 · 0.2929 = 95.1 px, and not at 320 px, 40 + 35.1 px.
    // At 320 px, 3 rem gives 48 + 112 · 0.2929 = 80.8 px and 3.5 rem gives 56 + 104 · 0.2929 =
    // 86.5 px. At 280 px, 56 + 84 · 0.2929 = 80.6 px, so the gutter drops below 320 px.
    expect(fit([tick(0, "−1,000,000.00")])).toEqual({
      room: 3.5,
      roomFrom: 320,
      shownFrom: [320],
    });
  });

  it("keeps the widest label's gutter down to the narrowest figure that shows a label asking for one", () => {
    // −500,000.00 at −67.5°, 83 px wide, reaches 0.9619 · 83 + 3.70 = 83.5 px, which the ruler's
    // own gutter holds from 400 px, 80 + 120 · 0.0761 = 89.1 px. At 360 px, 4.5 rem gives 72 +
    // 108 · 0.0761 = 80.2 px and 5 rem 80 + 7.6 = 87.6 px. With 5 rem, it shows down to 320 px,
    // 80 + 6.1 = 86.1 px, and −1,000,000.00, which asks for 3.5 rem as above, down to 280 px,
    // 78.4 + 61.6 · 0.2929 = 96.4 px. At 240 px, 67.2 + 15.5 = 82.7 px, so only 0.00 at 0°, 14 px
    // a side, shows, and the gutter drops.
    expect(fit([tick(0, "−1,000,000.00"), tick(67.5, "−500,000.00"), tick(135, "0.00")])).toEqual({
      room: 5,
      roomFrom: 280,
      shownFrom: [280, 320, 120],
    });
  });

  it("asks for the width and the gap of a label straight beside the dial", () => {
    // At 90°, −500,000.00 reaches 83 + 4 = 87 px, and the dial's rim runs no further out. The
    // ruler's own gutter holds it from 480 px, 120 px, and not at 400 px, 80 px, where 5.5 rem,
    // 88 px, does. A 280 px figure caps the gutter at 78.4 px.
    expect(fit([tick(225, "−500,000.00")])).toEqual({ room: 5.5, roomFrom: 320, shownFrom: [320] });
  });

  it("holds a label at the top of an uneven sweep on the side the dial leaves bare", () => {
    // A 0 to 90° sweep's box starts at the dial's center, so −1,000,000.00 at 0° reaches half its
    // 95 px past the cell on the start side, 47.5 px. The ruler's own gutter holds it from 360 px,
    // 60 px, and not at 320 px, 40 px, where 3 rem, 48 px, does. A 160 px figure caps the gutter
    // at 44.8 px.
    expect(fit([tick(0, "−1,000,000.00")], sweepOf(0, 90))).toEqual({
      room: 3,
      roomFrom: 200,
      shownFrom: [200],
    });
  });
});

describe("a gauge's dial size", () => {
  // Unit under test: chart.css's gauge polar size. Oracle: GAUGE_POLAR_SIZE, which the ruler's fit
  // reads.
  it("sizes a gauge's dial by GAUGE_POLAR_SIZE", () => {
    const css = readFileSync(new URL("../chart.css", import.meta.url), "utf8");
    const size = /\[data-slot="gauge-chart"\] \{\s*--chart-polar-size: ([\d.]+)rem;/u.exec(css)?.[1];
    expect(Number(size)).toBe(GAUGE_POLAR_SIZE);
  });
});

describe("chart.css's ruler figure rules", () => {
  // Unit under test: chart.css's polar-figure container rules for ruler labels. Oracle:
  // RULER_FIGURE_WIDTHS, each width, in rem at a 16 px root, a rule that hides the labels naming it
  // below that width and one that drops the gutter of a ruler naming it to the ruler's own.
  it("holds one rem rule per width that hides its labels and drops its gutter", () => {
    const css = readFileSync(new URL("../chart.css", import.meta.url), "utf8");
    const rules = [
      ...css.matchAll(
        /@container polar-figure \(width < ([\d.]+)rem\) \{\s*\[data-slot="gauge-chart-ruler-label"\]\[data-min="(\d+)"\] \{\s*display: none;\s*\}\s*\[data-slot="gauge-chart"\] > \[data-slot="chart-polar-frame"\]:has\(> \[data-room-from="(\d+)"\]\) \{\s*--_label-room: 0rem;/gu
      ),
    ].map((match) => [Number(match[1]) * 16, Number(match[2]), Number(match[3])]);
    expect(rules).toEqual(RULER_FIGURE_WIDTHS.map((width) => [width, width, width]));
  });
});
