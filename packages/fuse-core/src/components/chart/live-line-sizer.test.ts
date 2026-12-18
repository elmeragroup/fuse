// A live line sizer's scope. Unit under test: liveSizerScope. Oracle: sameFormat, which reads two
// formats as one when they name the same options in any key order, with an option set to undefined
// read as left out. The scope follows those two rules, so each pair below that sameFormat calls one
// format shares a scope, and each pair it tells apart does not. Two locales never share a scope. The
// pairs and the verdict each group expects are written by hand.
import { describe, expect, it } from "vitest";

import type { ValueFormat } from "./chart-types";
import { sameFormat } from "./format/value-format";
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
    expect(createLiveSizer("en-US", format, format)(initialLiveFit(feed))).toEqual(["1.8", "1.9", "2"]);
  });

  it("sizes a whole-number axis inside Root's decimal domain around 7", () => {
    const feed = { points: [{ time: 0, value: 7 }], tip: 7, duration: 30_000, finestStep: 0.1 };
    expect(
      createLiveSizer(
        "en-US",
        { maximumFractionDigits: 0 },
        { maximumFractionDigits: 1 }
      )(initialLiveFit(feed))
    ).toEqual(["7"]);
  });
});
