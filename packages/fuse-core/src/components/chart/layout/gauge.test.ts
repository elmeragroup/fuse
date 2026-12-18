// A gauge's geometry. Unit under test: gaugeOffset, gaugePlace, litMarks, notchLayout,
// rulerSpacing, rulerTicks, rangeOffsets, dotRings, reached, bandPath, rulerLabelFit,
// insideRulerLabelFit and insideRulerReadings. Oracles, written by hand: a 270° sweep reads 3.9 of 0 to 5 kWh at
// 0.78 · 270 = 210.6°; 40 notches light round(40 · 0.78) = 31, and any reading above `min` lights
// one; a 2 px gap at the notches' inner edge, 0.84 of a 100 px radius, spans 2 / 84 rad; the round
// ruler steps of 0 to 5 kWh (1 kWh, minors of 0.2), 0 to 300 øre (50, minors of 10), 0 to 100 %
// (20, minors of 5), and 0 to 11 kW (1, after the steps of 2 that leave a remainder); Dots' rings
// 0.07 apart from 0.76 in, whose dots sit near 0.07 apart along a 270° arc:
// 0.76 · 3π/2 / 0.07 ≈ 51.2 gaps, so 52 dots, and 0.69 · 3π/2 / 0.07 ≈ 46.4, so 47; a full turn,
// which closes on itself: 40 notches and 40 gaps at 9° a pair, and no mark on max; and a band at a
// rim of 120 CSS px at 1 device pixel each, which keeps 1/120 rad of arc. An outside ruler's labels
// take the label bound's whole pixels: a digit is 8, "−" 11, and "," and "." 4. Each label reaches
// (1 + |x|) / 2 · w + 4|x| from its anchor at x = sin θ toward its own side. A figure W px wide
// with a gutter of G px draws a dial d = min(240, W − 2G) with (W − d) / 2 beside it. On a ±135°
// sweep the dial's radius covers d / 2 · (1 − |x|) of the reach. An inside ruler's labels take the
// same bounds, each reading inward on a 16 px line, their anchors and the center's box scaled in with
// a track drawn at 1, 0.94, 0.92 or 0.86 of the dial's radius, and insideRulerReadings prints a
// domain's ends with every fraction digit its format allows and their trailing zeros, and a compact
// format's widest readings in each decade at its own rounding. chart.css's rules must reproduce
// RULER_FIGURE_WIDTHS, INSIDE_RULER_FIGURE_WIDTHS, GAUGE_POLAR_SIZE, GAUGE_CENTER_HALF,
// GAUGE_CENTER_TEXT and GAUGE_TRACKS.
import fc from "fast-check";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import type { ValueFormat } from "../format/value-format";
import {
  bandPath,
  dotRings,
  GAUGE_CENTER_HALF,
  GAUGE_CENTER_TEXT,
  GAUGE_POLAR_SIZE,
  GAUGE_TRACKS,
  gaugeOffset,
  gaugePlace,
  INSIDE_RULER_FIGURE_WIDTHS,
  insideRulerLabelFit,
  insideRulerReadings,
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

  it("keeps a long label's gutter above a figure where the ruler's own gutter holds a label", () => {
    // A 10° to 100° sweep's box spans 0 to 1 across. −10,000,000.0000 at 25°, 119 px wide, reaches
    // 0.2887 · 119 − 1.7 = 32.7 px before its anchor and 0.7113 · 119 + 1.7 = 86.3 px past it. A
    // 160 px figure's own 2.25 rem gutter gives 36 + 88 · 0.4226 = 73.2 px and 36 + 88 · 0.5774 =
    // 86.8 px. A 7 rem gutter, capped at 44.8 px, gives 44.8 + 70.4 · 0.5774 = 85.4 px, too few, so
    // the label shows from 160 px only where the gutter drops back below 200 px.
    const ticks = [
      tick(0, "−15,000,000.0000"),
      tick(15, "−10,000,000.0000"),
      tick(30, "−5,000,000.0000"),
      tick(45, "0.0000"),
      tick(60, "5,000,000.0000"),
      tick(75, "10,000,000.0000"),
      tick(90, "15,000,000.0000"),
    ];
    expect(fit(ticks, sweepOf(10, 100)).shownFrom[1]).toBe(160);
  });

  it("drops the gutter below the narrowest figure that shows a label asking for it", () => {
    // A −90° to 0° sweep's box spans −1 to 0 across. 200,000,000,000.00 at 0°, 128 px wide, reaches
    // 64 px past the dial on either side, so it needs a gutter of 64 px, which a 7 rem gutter capped
    // at 0.28 of the figure gives from 240 px. The labels between asking for the gutter show from
    // 240 px or wider. 150,000,000,000.00 at −22.5°, 128 px wide, reaches 90.0 px before its anchor.
    // A 160 px figure's own gutter gives 36 + 88 · 0.6173 = 90.3 px, and the capped 44.8 px gutter
    // gives 44.8 + 70.4 · 0.6173 = 88.3 px, so it shows from 160 px under the ruler's own gutter.
    const labels = [
      "0.00",
      "25,000,000,000.00",
      "50,000,000,000.00",
      "75,000,000,000.00",
      "100,000,000,000.00",
      "125,000,000,000.00",
      "150,000,000,000.00",
      "175,000,000,000.00",
      "200,000,000,000.00",
    ];
    const fitted = fit(
      labels.map((text, index) => tick(index * 11.25, text)),
      sweepOf(-90, 0)
    );
    expect([fitted.roomFrom, fitted.shownFrom[6]]).toEqual([240, 160]);
  });
});

describe("an inside ruler's labels", () => {
  // Each label sits 0.7 of the radius in, reads inward 4 px off its anchor, and takes the label
  // bound's width and a 16 px line. A figure W px wide draws the dial min(240, W) wide. The center's
  // box spans 0.48 of the radius each side and 0.34 above and below, kept to the sweep's box. Its
  // value's font is 22% of that box's shorter side, from 12 to 20 px, on a line 1.2 of it, with
  // 0.25 em before a 12 px unit on a 16 px line. A box 64 px wide or more allows a 16 px caption.
  // The anchors and the center's box scale in with the track, which a ProgressRing draws at 0.94 of
  // the radius, a Zone at 0.92 and both at 0.86, and a label shows only where it clears on each.
  /** Each tick's first figure, by index, for the majors' labels in order. */
  const fit = (
    domain: { min: number; max: number },
    sweep: ReturnType<typeof sweepOf>,
    labels: readonly string[],
    readings: readonly { before: string; number: string; after: string }[],
    spacing = rulerSpacing(domain)
  ) => {
    const marks = rulerTicks(domain, sweep, spacing);
    const majors = marks.filter((mark) => mark.major);
    const shown = insideRulerLabelFit(
      sweep,
      marks,
      (mark) => labels[majors.indexOf(mark)] ?? "",
      0.7,
      readings
    );
    return shown.flatMap((from, index) => (from === undefined ? [] : [[index, from]]));
  };

  it("thins NOK 0 to 200,000,000 on a semicircle to the top, clear of the wrapped value", () => {
    // Majors each 50,000,000, at −90°, −45°, 0°, 45° and 90°, on a radius of 120 px in a 240 px
    // dial. The center's box spans −57.6 to 57.6 and −40.8 to 0, 115.2 px wide, so the value takes
    // 12 px. "NOK 200,000,000.00" needs 29 + 3 + 100 = 132 px, so "NOK" wraps onto a line above
    // the number and the value takes the whole 115.2 px. Its 14.4 and 16 px lines and a caption's
    // 16 px fill the box's height. "0.00", 28 px, reads right from −84 + 4 = −80 to −52 on the row
    // from −8 to 8, and meets the value. "200,000,000.00", 100 px, reads left from 80 to −20 and
    // meets it too. "50,000,000.00", 92 px, spans −70.0 to 22.0 and "150,000,000.00", 100 px,
    // spans −28.8 to 71.2, both on the row from −58.9 to −42.9, so a stride of 2 keeps
    // "100,000,000.00" alone, from −50 to 50 and −80 to −64. In a 140 px figure on the 0.86 track,
    // a radius of 60.2 px, it spans −38.1 to −22.1, above the wrapped value's 30.4 px kept to the
    // center's box from −20.5, and on the full track −45.0 to −29.0, above the box and caption from
    // −23.8. In a 120 px figure on the 0.92 track it spans −34.6 to −18.6, and meets the wrapped
    // value kept to the center's box from −18.8.
    const labels = ["0.00", "50,000,000.00", "100,000,000.00", "150,000,000.00", "200,000,000.00"];
    const readings = [
      { before: "NOK\u00a0", number: "0.00", after: "" },
      { before: "NOK\u00a0", number: "200,000,000.00", after: "" },
    ];
    expect(fit({ min: 0, max: 200_000_000 }, sweepOf(-90, 90), labels, readings)).toEqual([[10, 140]]);
  });

  it("keeps every label of 0 to 5 kWh on the default sweep from a 140 px figure, clear of 0.0 to 5.0 kWh", () => {
    // The widest reading, "5.0 kWh", takes 8 + 4 + 8 + 3 + 27 = 50 px on a 16 px line. In a 140 px
    // figure the 0.86 track has a radius of 60.2 px and a center's box 57.8 px wide, too narrow for
    // a caption, so the value spans −25 to 25 and −8 to 8. "0" at −135° spans −28.1 to −20.1 and
    // 13.3 to 29.3, below it. "1" at −81° spans −37.7 to −29.7, left of it. "2" at −27° spans −19.5
    // to −11.5 and −34.9 to −18.9, above it. "3", "4" and "5" mirror them. The 0.92 and 0.94 tracks
    // place each label farther out about the same value. On the full track, a radius of 70 px, a
    // caption takes the value's box to −16 and 16, and "0" starts at 18.2, "1" ends at −36.5 and
    // "2" at −25.0. In a 120 px figure the 0.86 track's center's box is 49.5 px wide, so "kWh" wraps
    // under the number, the value takes −24.8 to 24.8 and −15.2 to 15.2, and "0", from 9.1 down,
    // "1", from −31.8 to −23.8 and −11.8 to 4.2, and "2", to −13.5, each meet it.
    expect(
      fit(
        KWH,
        GAUGE,
        ["0", "1", "2", "3", "4", "5"],
        [
          { before: "", number: "0.0", after: "\u00a0kWh" },
          { before: "", number: "5.0", after: "\u00a0kWh" },
        ]
      )
    ).toEqual([
      [0, 140],
      [5, 140],
      [10, 140],
      [15, 140],
      [20, 140],
      [25, 140],
    ]);
  });

  it("shows 0.2 and 0.8 of 0 to 1 kWh from a 200 px figure, where 0.0 to 1.0 kWh clears them", () => {
    // Majors each 0.2, a tick each 0.05. "0.2" and "0.8" take 20 px, and the widest reading,
    // "1.0 kWh", takes 50 px. In a 160 px figure the 0.86 track has a radius of 68.8 px and a
    // center's box 66.0 px wide, which allows a caption, so the value and the caption take −25 to 25
    // and −16 to 16. "0.2" at −81° spans −43.7 to −23.7 and −13.7 to 2.3, and meets them. In a 200 px
    // figure it spans −55.6 to −35.6 on that track, left of the value, and farther left on the
    // others. In a 140 px figure the 0.86 track's center's box, 57.8 px wide, holds no caption, so
    // the value takes −25 to 25 and −8 to 8. "0" at −135° spans −28.1 to −20.1 and 13.3 to 29.3,
    // below it. "0.4" at −27° spans −22.8 to −2.8 and −34.9 to −18.9, above it, and "0.6" mirrors
    // it. On the full track a caption takes the box to −16 and 16, "0" starts at 18.2 and "0.4"
    // ends at −25.0. In a 120 px figure the 0.86 track's value wraps and takes −24.8 to 24.8 and
    // −15.2 to 15.2, which "0", from 9.1 down, meets.
    expect(
      fit(
        { min: 0, max: 1 },
        GAUGE,
        ["0", "0.2", "0.4", "0.6", "0.8", "1"],
        [
          { before: "", number: "0.0", after: "\u00a0kWh" },
          { before: "", number: "1.0", after: "\u00a0kWh" },
        ]
      )
    ).toEqual([
      [0, 140],
      [4, 200],
      [8, 140],
      [12, 140],
      [16, 200],
      [20, 140],
    ]);
  });

  it("shows a label below 120 px only from the figure that holds it on every track", () => {
    // A full turn, 0.00 to 5.00 in five intervals, each label 28 px, at −180°, −108°, −36°, 36° and
    // 108°. "5.00" takes 28 px on a 14.4 px line, −14 to 14 and −7.2 to 7.2, and a caption where
    // the center's box is 64 px wide. In an 80 px figure "0.00" at the bottom spans 8.0 to 24.0 on
    // the full track and clears the value, but 6.3 to 22.3 on the 0.94 track and meets it. In a
    // 100 px figure it starts at 10.1 on the 0.86 track. There "2.00" spans −21.1 to 6.9 and −22.6
    // to −6.6 and meets the value, and in a 120 px figure it spans −24.7 to 3.3 and −27.5 to −11.5,
    // clear of it. "3.00" mirrors it from −3.3, so the two overlap, but in a 140 px figure they span
    // −28.2 to −0.2 and 0.2 to 28.2. "1.00" spans −43.5 to −15.5 on the full track in a 140 px
    // figure, left of the value and its caption, −14 to 14, but −40.7 to −12.7 and 2.5 to 18.5 on
    // the 0.94 track, whose box holds no caption, and meets the value. In a 160 px figure it spans
    // −42.7 to −14.7 on the 0.86 track, left of it.
    expect(
      fit(
        { min: 0, max: 5 },
        sweepOf(-180, 180),
        ["0.00", "1.00", "2.00", "3.00", "4.00"],
        [
          { before: "", number: "0.00", after: "" },
          { before: "", number: "5.00", after: "" },
        ],
        { ticks: 5, majorEvery: 1 }
      )
    ).toEqual([
      [0, 100],
      [1, 160],
      [2, 120],
      [3, 140],
      [4, 160],
    ]);
  });

  it("hides the last label where the two ends overlap, and keeps a clear label between them", () => {
    // −1,000,000 to 1,000,000 kWh on the default sweep, majors each 500,000. In a 240 px figure the
    // radius is 120 px, the value's font 18 px, and "−1,000,000.00 kWh" wraps, so the value and a
    // caption take the center's 115.2 px and 53.5 px of its height, −26.8 to 26.8. "−1,000,000",
    // 75 px, spans −67.6 to 7.5 and 42.9 to 58.9, and "1,000,000", 64 px, spans 1.9 to 65.9 on that
    // row, so the last one hides. "−500,000" and "500,000" span −35.6 to −19.6 and meet the value.
    // "0" at the top spans −4 to 4 and −80 to −64, clear of the first. On the 0.86 track, a radius
    // of 103.2 px, "−1,000,000" starts at 26.1 and "0" ends at −40.2 in a 200 px figure, clear of the
    // value's −23.7 to 23.7. In a 160 px figure the value and the caption take −23.2 to 23.2 and
    // "−1,000,000" starts at 23.1 on the full track. In a 120 px figure "0" ends at −16.1 on the 0.86
    // track, above the value from −15.2. In a 100 px figure the value takes the center's box from
    // −15.2 on the full track, and "0" spans −31 to −15.
    expect(
      fit(
        { min: -1_000_000, max: 1_000_000 },
        GAUGE,
        ["−1,000,000", "−500,000", "0", "500,000", "1,000,000"],
        [
          { before: "", number: "−1,000,000.00", after: "\u00a0kWh" },
          { before: "", number: "1,000,000.00", after: "\u00a0kWh" },
        ]
      )
    ).toEqual([
      [0, 200],
      [10, 120],
    ]);
  });
  it("names the narrowest figure for a label it holds, so a narrower one hides it", () => {
    // 0 to 5 in one interval, "0" at −135° and "5" at 135°, each 8 px, about a value of "0" or "5",
    // 8 px on a 14.4 px line, −4 to 4 and −7.2 to 7.2. In an 80 px figure "0" spans −18.1 to −10.1
    // and 3.3 to 19.3 on the full track and −15.4 to −7.4 and 0.5 to 16.5 on the 0.86 track, left of
    // the value and inside the figure's −40, and "5" mirrors it.
    expect(
      fit(
        KWH,
        GAUGE,
        ["0", "5"],
        [
          { before: "", number: "0", after: "" },
          { before: "", number: "5", after: "" },
        ],
        { ticks: 1, majorEvery: 1 }
      )
    ).toEqual([
      [0, 80],
      [1, 80],
    ]);
  });

  it("keeps the last label of an open sweep where it clears the first, past every label between", () => {
    // −100.00 to 100.00 on a sweep from −45° to 135°, fifteen intervals, each a major. The sweep's
    // box spans −0.707 to 1 across, so a 120 px figure draws 70.3 px a unit and its edges sit at
    // −49.7 and 70.3. The value takes "−100.00", 55 px, −27.5 to 27.5, on a 14.4 px line, with a
    // caption only on the full track, −15.2 to 15.2, and −7.2 to 7.2 on the others. "−100.00" at
    // −45° spans −40.0 to 15.0 and −34.3 to −18.3 on the full track and down to −13.4 on the 0.86
    // track, above the value. "100.00", 44 px, at 135° spans −5.6 to 38.4 and 18.3 to 34.3 on the
    // full track and from 13.4 down on the 0.86 track, below the value and clear of "−100.00".
    const domain = { min: -100, max: 100 };
    const sweep = sweepOf(-45, 135);
    const marks = rulerTicks(domain, sweep, { ticks: 15, majorEvery: 1 });
    const two = (value: number) => `${value < 0 ? "\u2212" : ""}${Math.abs(value).toFixed(2)}`;
    const shown = insideRulerLabelFit(sweep, marks, (mark) => two(mark.value), 0.7, [
      { before: "", number: "\u2212100.00", after: "" },
      { before: "", number: "100.00", after: "" },
    ]);
    expect(shown[0]).toBeLessThanOrEqual(120);
    expect(shown[15]).toBeLessThanOrEqual(120);
  });

  it("hides a label that a smaller track pulls past a side of the figure", () => {
    // 0 to 200,000,000 on a sweep from 0° to 90°, whose box spans 0 to 1 across, so a 120 px figure
    // draws 120 px a unit with its left side at the dial's center. "200,000,000", 80 px, at 90°
    // reads left from 4 px inside its anchor at 0.7 of the track's radius: from 84 − 84 = 0 on the
    // full track, and from 77.3 − 84 = −6.7 on the 0.92 track, past the left side.
    const domain = { min: 0, max: 200_000_000 };
    const sweep = sweepOf(0, 90);
    const marks = rulerTicks(domain, sweep, rulerSpacing(domain));
    const labels = ["0", "50,000,000", "100,000,000", "150,000,000", "200,000,000"];
    const majors = marks.filter((mark) => mark.major);
    const shown = insideRulerLabelFit(sweep, marks, (mark) => labels[majors.indexOf(mark)] ?? "", 0.7, [
      { before: "", number: "0", after: "" },
      { before: "", number: "200,000,000", after: "" },
    ]);
    expect(shown[20]).toBeGreaterThan(120);
  });

  it("keeps a label clear of a center value whose unit wraps onto two lines", () => {
    // 0 to 10,000 on a sweep from −108° to 150°, whose box spans −1 to 1 across, about
    // "10,000.00 New Zealand dollars". In a 240 px figure the 0.86 track has a radius of 103.2 px and
    // a center's box 99.1 px wide and 70.2 px tall, so the value's font is 15.4 px on an 18.5 px line.
    // The unit wraps under the number and, wider than the box, breaks after "New" onto a second
    // line, so the number, two unit lines and a caption take 66.5 px, from −33.3 down. "2,000.00",
    // 48 px, at −56.4° spans −60.8 to −12.8 and −41.3 to −25.3, and meets it. On one unit line the
    // value would start at −25.3, and the label would clear it.
    const unit = "\u00a0New\u00a0Zealand\u00a0dollars";
    const shown = fit(
      { min: 0, max: 10_000 },
      sweepOf(-108, 150),
      ["0.00", "2,000.00", "4,000.00", "6,000.00", "8,000.00", "10,000.00"],
      [
        { before: "", number: "0.00", after: unit },
        { before: "", number: "10,000.00", after: unit },
      ]
    );
    expect(shown.filter(([index]) => index === 4)).toEqual([]);
  });

  it("keeps the ends of a unit price whose prefix shares the number's line and whose caption drops", () => {
    // 0 to 5 on the default sweep, majors each 1, about "NOK 5.00/kWh incl. VAT". In a 200 px figure
    // the 0.94 track's center box is 90.24 px wide and 63.92 px tall, so the value's font is 14.06 px
    // on a 16.9 px line. "NOK", 29 px, a 3.5 px gap and "5.00", 32.8 px, share one line. The suffix,
    // 93 px, takes a line of its own and breaks onto a second, so the value is 16.9 + 32 = 48.9 px
    // tall. With a caption's 16 px it would be 64.9 px, past the box, so the fit guard drops the
    // caption and the value spans −24.5 to 24.5. "0.00" and "5.00" start at 30.0 and clear it.
    const shown = fit(
      { min: 0, max: 5 },
      GAUGE,
      ["0.00", "1.00", "2.00", "3.00", "4.00", "5.00"],
      [
        { before: "NOK\u00a0", number: "0.00", after: "/kWh incl. VAT" },
        { before: "NOK\u00a0", number: "5.00", after: "/kWh incl. VAT" },
      ]
    );
    expect(shown.filter(([index]) => index === 0 || index === 25)).toEqual([
      [0, 200],
      [25, 200],
    ]);
  });

  it("hides two labels that meet on a Zone's track, though they clear on the full one", () => {
    // 0 to 200,000,000 on the default sweep, majors each 50,000,000, about a value of
    // "200,000,000.000". "50,000,000", 72 px, at −67.5° and "150,000,000", 80 px, at 67.5° share a
    // row. In a 240 px figure on the full track they span −76.7 to −4.7 and −3.0 to 77.0, 1.7 px
    // apart, and on the 0.92 track −70.4 to 1.6 and −9.3 to 70.7, which overlap by 10.9 px. Every
    // wider figure draws the same 240 px dial.
    const shown = fit(
      { min: 0, max: 200_000_000 },
      GAUGE,
      ["0", "50,000,000", "100,000,000", "150,000,000", "200,000,000"],
      [
        { before: "", number: "0.000", after: "" },
        { before: "", number: "200,000,000.000", after: "" },
      ]
    );
    expect(shown.filter(([index]) => index === 5 || index === 15)).toEqual([]);
  });
});

describe("a gauge center's widest reading", () => {
  // Unit under test: insideRulerReadings. Oracle: each end of the domain written by hand with as
  // many fraction digits as the format prints at most.
  const printed = (run: { before: string; number: string; after: string }) =>
    `${run.before}${run.number}${run.after}`;
  it("prints both ends with every fraction digit the format allows", () => {
    expect(insideRulerReadings("en-US", { min: 0, max: 500 }, {}).map(printed)).toEqual(["0.000", "500.000"]);
    expect(
      insideRulerReadings(
        "en-US",
        { min: 0, max: 1 },
        { style: "currency", currency: "NOK", minimumFractionDigits: 0, maximumFractionDigits: 3 }
      ).map(printed)
    ).toEqual(["NOK\u00a00.000", "NOK\u00a01.000"]);
    expect(
      insideRulerReadings(
        "nb-NO",
        { min: 0, max: 5 },
        { preset: "energy", unit: "kWh", maximumFractionDigits: 1 }
      ).map(printed)
    ).toEqual(["0,0\u00a0kWh", "5,0\u00a0kWh"]);
  });

  it("keeps the trailing zeros a format strips, and counts digits in any numbering system and beside an exponent", () => {
    expect(
      insideRulerReadings(
        "en-US",
        { min: 0, max: 500 },
        { maximumFractionDigits: 3, trailingZeroDisplay: "stripIfInteger" }
      ).map(printed)
    ).toEqual(["0.000", "500.000"]);
    expect(
      insideRulerReadings(
        "en-US",
        { min: 0, max: 1 },
        {
          style: "currency",
          currency: "NOK",
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
          trailingZeroDisplay: "stripIfInteger",
        }
      ).map(printed)
    ).toEqual(["NOK\u00a00.00", "NOK\u00a01.00"]);
    // Arabic-Indic digits, U+0660 to U+0669, with U+066B as the decimal separator.
    expect(
      insideRulerReadings(
        "en-US",
        { min: 0, max: 500 },
        { maximumFractionDigits: 3, numberingSystem: "arab" }
      ).map(printed)
    ).toEqual(["\u0660\u066b\u0660\u0660\u0660", "\u0665\u0660\u0660\u066b\u0660\u0660\u0660"]);
    // Scientific notation prints up to three fraction digits by default.
    expect(
      insideRulerReadings("en-US", { min: 0, max: 500 }, { notation: "scientific" }).map(printed)
    ).toEqual(["0.000E0", "5.000E2"]);
  });

  it("keeps a compact format's own rounding, which prints a reading inside a step with a fraction digit", () => {
    // Compact notation rounds to two significant digits, so 8,900 prints "8.9K", as wide as a
    // reading of "1.2K". A domain that ends inside a step, or below 1, holds such a reading too:
    // 7,900 prints "7.9K", and 0.99 prints "0.99".
    const compact = (min: number, max: number) =>
      insideRulerReadings("en-US", { min, max }, { notation: "compact" }).map(printed);
    expect(compact(1000, 9000)).toContain("8.9K");
    expect(compact(2000, 8000)).toContain("7.9K");
    expect(compact(0, 1)).toContain("0.99");
  });

  it("samples a compact domain smaller than a tenth at its own scale", () => {
    // 0.0499 is 0.05 less a hundredth of its decade, and prints "4.99%", as wide as "4.89%".
    expect(
      insideRulerReadings(
        "en-US",
        { min: 0, max: 0.05 },
        { notation: "compact", style: "percent", maximumFractionDigits: 2 }
      ).map(printed)
    ).toContain("4.99%");
  });

  it("adds the compact reading just below each step, at the format's own significant digits", () => {
    // At two significant digits 990,000,000 prints "990M", while 999,000,000 rounds up to "1B". By
    // default compact notation keeps every integer digit, so 999,000 prints "999K".
    const compact = (max: number, format: ValueFormat) =>
      insideRulerReadings("en-US", { min: 0, max }, format).map(printed);
    expect(compact(1_000_000_000, { notation: "compact", maximumSignificantDigits: 2 })).toContain("990M");
    expect(compact(1_000_000, { notation: "compact" })).toContain("999K");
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

  // Unit under test: chart.css's gauge center box. Oracle: GAUGE_CENTER_HALF, which the inside
  // ruler's fit keeps its labels clear of.
  it("sizes a gauge's center by GAUGE_CENTER_HALF", () => {
    const css = readFileSync(new URL("../chart.css", import.meta.url), "utf8");
    const half =
      /--_half-w: calc\(([\d.]+) \* var\(--_gauge-track\)\);\s*--_half-h: calc\(([\d.]+) \* var\(--_gauge-track\)\);/u.exec(
        css
      );
    expect({ width: Number(half?.[1]), height: Number(half?.[2]) }).toEqual(GAUGE_CENTER_HALF);
  });

  // Unit under test: chart.css's gauge center text. Oracle: GAUGE_CENTER_TEXT, which sizes the box
  // the inside ruler's fit keeps its labels clear of, in px at a 16 px root.
  it("sets a gauge's center text by GAUGE_CENTER_TEXT", () => {
    const css = readFileSync(new URL("../chart.css", import.meta.url), "utf8");
    const value =
      /\[data-slot="gauge-chart-center-value"\]\) \{\s*font-size: clamp\(([\d.]+)rem, ([\d.]+)cqmin, var\(--heading-4-size, ([\d.]+)rem\)\);\s*font-weight: [^;]+;\s*line-height: ([\d.]+);/u.exec(
        css
      );
    const gap = /\[data-slot="gauge-chart-center-value"\],[^{]*\) \{[^}]*column-gap: ([\d.]+)em;/u.exec(css);
    const caption =
      /\[data-slot="gauge-chart-center-label"\] \{\s*font-size: 0\.75rem;\s*line-height: ([\d.]+)rem;/u.exec(
        css
      );
    const hides =
      /@container \(width < ([\d.]+)rem\) \{\s*:is\([^)]*\[data-slot="gauge-chart-center-label"\]\s*\) \{\s*display: none;/u.exec(
        css
      );
    expect({
      least: Number(value?.[1]) * 16,
      share: Number(value?.[2]) / 100,
      most: Number(value?.[3]) * 16,
      line: Number(value?.[4]),
      gap: Number(gap?.[1]),
      caption: Number(caption?.[1]) * 16,
      captionFrom: Number(hides?.[1]) * 16,
    }).toEqual(GAUGE_CENTER_TEXT);
  });
});

describe("a gauge's track sizes", () => {
  // Unit under test: chart.css's track scale, --_gauge-track. Oracle: GAUGE_TRACKS, the shares the
  // inside ruler's fit checks its labels on, which must be every share an inside ruler's track can
  // take: the whole, less a ProgressRing's rim, a Zone's, or both, and never an outside ruler's.
  it("draws an inside ruler's track at each share in GAUGE_TRACKS", () => {
    const css = readFileSync(new URL("../chart.css", import.meta.url), "utf8");
    const rims =
      /--_gauge-zone: calc\(1 - var\(--_gauge-rim-ruler\) \* ([\d.]+)\);\s*--_gauge-ring: calc\(var\(--_gauge-zone\) - var\(--_gauge-rim-zone\) \* ([\d.]+)\);\s*--_gauge-close: 1;\s*--_gauge-track: calc\(\(var\(--_gauge-ring\) - var\(--_gauge-rim-ring\) \* ([\d.]+)\) \* var\(--_gauge-close\)\);/u.exec(
        css
      );
    const ruler = /([^{}]*)\{\s*--_gauge-rim-ruler: 1;/u.exec(css)?.[1] ?? "";
    const [rulerRim = 0, zoneRim = 0, ringRim = 0] = [rims?.[1], rims?.[2], rims?.[3]].map(Number);
    // The pattern reads the outside ruler's rim to match the whole rule, and only an outside ruler
    // sets it.
    expect([rulerRim, zoneRim, ringRim].every((rim) => rim > 0)).toBe(true);
    expect(ruler).toContain('[data-slot="gauge-chart-ruler"][data-variant="outside"]');
    const shares = [0, 1].flatMap((zone) => [0, 1].map((ring) => 1 - zone * zoneRim - ring * ringRim));
    const descending = (a: number, b: number) => b - a;
    expect([...GAUGE_TRACKS].sort(descending)).toEqual(
      shares.map((share) => Number(share.toFixed(10))).sort(descending)
    );
  });
});

describe("chart.css's ruler figure rules", () => {
  // Unit under test: chart.css's polar-figure container rules for ruler labels. Oracles:
  // RULER_FIGURE_WIDTHS and INSIDE_RULER_FIGURE_WIDTHS. Each width either list names, in rem at a
  // 16 px root, holds a rule that hides the labels naming it below that width. Each width of
  // RULER_FIGURE_WIDTHS also drops the gutter of a ruler naming it to the ruler's own.
  const css = readFileSync(new URL("../chart.css", import.meta.url), "utf8");
  const blocks = [...css.matchAll(/@container polar-figure \(width < ([\d.]+)rem\) \{([^@]*)/gu)];

  it("holds one rem rule per width that hides its labels", () => {
    const hides = blocks.flatMap((match) => {
      const named = /\[data-slot="gauge-chart-ruler-label"\]\[data-min="(\d+)"\] \{\s*display: none;/u.exec(
        match[2] ?? ""
      );
      return named === null ? [] : [[Number(match[1]) * 16, Number(named[1])]];
    });
    const widths = [...new Set([...RULER_FIGURE_WIDTHS, ...INSIDE_RULER_FIGURE_WIDTHS])].toSorted(
      (a, b) => a - b
    );
    expect(hides).toEqual(widths.map((width) => [width, width]));
  });

  it("drops the gutter only at an outside ruler's widths", () => {
    const drops = blocks.flatMap((match) => {
      const named =
        /\[data-slot="gauge-chart"\] > \[data-slot="chart-polar-frame"\]:has\(> \[data-room-from="(\d+)"\]\) \{\s*--_label-room: 0rem;/u.exec(
          match[2] ?? ""
        );
      return named === null ? [] : [[Number(match[1]) * 16, Number(named[1])]];
    });
    expect(drops).toEqual(RULER_FIGURE_WIDTHS.map((width) => [width, width]));
  });
});
