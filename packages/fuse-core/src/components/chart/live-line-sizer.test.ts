// A live line sizer's scope. Unit under test: liveSizerScope. Oracle: sameFormat, which reads two
// formats as one when they name the same options in any key order, with an option set to undefined
// read as left out. The scope follows those two rules, so each pair below that sameFormat calls one
// format shares a scope, and each pair it tells apart does not. Two locales never share a scope. The
// pairs and the verdict each group expects are written by hand.
import { describe, expect, it } from "vitest";

import type { ValueFormat } from "./chart-types";
import { formatValue, sameFormat, valueTickStep } from "./format/value-format";
import { liveValueScale } from "./layout/live-window";
import { createLiveSizer, initialLiveFit, liveSizerScope } from "./live-line-sizer";

describe("liveSizerScope", () => {
  it("gives two formats the same scope when sameFormat calls them one", () => {
    const pairs: readonly (readonly [ValueFormat, ValueFormat])[] = [
      [
        { minimumFractionDigits: 0, maximumFractionDigits: 0 },
        { maximumFractionDigits: 0, minimumFractionDigits: 0 },
      ],
      [{ maximumFractionDigits: 1, style: undefined }, { maximumFractionDigits: 1 }],
      [
        { preset: "unit-price", currency: "NOK", vat: "included", minor: true },
        { minor: true, vat: "included", currency: "NOK", preset: "unit-price" },
      ],
    ];
    for (const [a, b] of pairs) {
      expect(sameFormat(a, b)).toBe(true);
      expect(liveSizerScope("nb-NO", a)).toBe(liveSizerScope("nb-NO", b));
    }
  });

  it("gives two formats different scopes when sameFormat tells them apart", () => {
    const pairs: readonly (readonly [ValueFormat, ValueFormat])[] = [
      [{ maximumFractionDigits: 0 }, { maximumFractionDigits: 1 }],
      [{ maximumFractionDigits: 0 }, { maximumFractionDigits: 0, useGrouping: false }],
      [
        { preset: "energy", unit: "kWh" },
        { preset: "energy", unit: "MWh" },
      ],
    ];
    for (const [a, b] of pairs) {
      expect(sameFormat(a, b)).toBe(false);
      expect(liveSizerScope("nb-NO", a)).not.toBe(liveSizerScope("nb-NO", b));
    }
  });

  it("gives one format different scopes in two locales", () => {
    const format: ValueFormat = { maximumFractionDigits: 1 };
    expect(liveSizerScope("nb-NO", format)).not.toBe(liveSizerScope("en-US", format));
  });
});

describe("createLiveSizer", () => {
  it("treats readings closer than a safe tick index allows as flat", () => {
    const feed = {
      points: [
        { time: 0, value: 1.9 },
        { time: 1_000, value: 1.900000000000001 },
      ],
      tip: 1.900000000000001,
      duration: 30_000,
      finestStep: 0,
    };
    const format = { maximumSignificantDigits: 3 };
    expect(createLiveSizer("en-US", format)(initialLiveFit(feed))).toEqual(["1.8", "1.9", "2"]);
  });

  it("sizes a whole-number axis two whole steps either side of a flat 7 once the clock takes its step", () => {
    // Root's tenths alone leave 6.8 to 7.2, where the axis prints only 7. Once the axis registers,
    // the clock's domain takes its whole step, two of them either side, to 5 to 9.
    const feed = { points: [{ time: 0, value: 7 }], tip: 7, duration: 30_000, finestStep: 1 };
    expect(createLiveSizer("en-US", { maximumFractionDigits: 0 })(initialLiveFit(feed))).toEqual([
      "5",
      "6",
      "7",
      "8",
      "9",
    ]);
  });

  it("sizes the tenths axis from the labels the clock's widened domain draws", () => {
    // A whole-number YAxis and a tenths YAxis on one chart over a flat 0.2. The clock's domain takes
    // the whole axis's step, so the tenths axis draws −1.0 to 2.0, and its gutter must hold them.
    const root = { minimumFractionDigits: 1, maximumFractionDigits: 1 } as const;
    const whole = { maximumFractionDigits: 0 } as const;
    const clockStep = Math.max(valueTickStep(root), valueTickStep(whole));
    const feed = { points: [{ time: 0, value: 0.2 }], tip: 0.2, duration: 30_000, finestStep: clockStep };
    const fit = initialLiveFit(feed);
    const drawn = liveValueScale(fit.fit, clockStep)
      .ticks(valueTickStep(root))
      .map((value) => formatValue("en-US", value, root, "tick").text);
    const sized = createLiveSizer("en-US", root)(fit);
    // The gutter is as wide as the widest sized label, so every drawn label must be among the sized ones.
    expect(sized).toEqual(expect.arrayContaining(drawn));
    expect(drawn).toEqual(["\u22121.0", "0.0", "1.0", "2.0"]);
  });
});
