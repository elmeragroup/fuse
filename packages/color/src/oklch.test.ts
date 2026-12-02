import * as fc from "fast-check";
import { describe, expect, it } from "vitest";

import * as Hex from "./hex.ts";
import { oklch } from "./oklch.arbitrary.ts";
import * as Oklch from "./oklch.ts";
import { getOrThrow } from "./result.ts";
import { srgb } from "./srgb.arbitrary.ts";
import * as SrgbColor from "./srgb.ts";
import type { Srgb } from "./srgb.ts";

function parsed(input: string): Oklch.Oklch {
  const result = Oklch.parse(input);
  if (result._tag === "err") {
    throw new Error(`expected ${input} to parse: ${result.error.message}`);
  }
  return result.value;
}

function components(color: Oklch.Oklch): readonly [number, number, number, number] {
  return [color.l, color.c, color.h, color.alpha];
}

/** The angle between two hues in degrees, so 359.9 and 0 are 0.1 apart. */
function hueDistance(left: number, right: number): number {
  const difference = Math.abs(left - right) % 360;
  return Math.min(difference, 360 - difference);
}

describe("parse", () => {
  it("reads the token spellings, with an alpha as a number or a percentage", () => {
    expect(components(parsed("oklch(0.47471 0.07313 217.18)"))).toEqual([0.47471, 0.07313, 217.18, 1]);
    expect(components(parsed("oklch(0.3209 0.10325 38.8 / 0.7)"))).toEqual([0.3209, 0.10325, 38.8, 0.7]);
    expect(components(parsed("oklch(1 0 0 / 40%)"))).toEqual([1, 0, 0, 0.4]);
  });

  // Oracle: CSS Color 4 §9.4, where an `oklch()` lightness is a number or a percentage and 100% is 1.
  it("reads a percentage lightness as its share of 1, with or without an alpha", () => {
    expect(components(parsed("oklch(0% 0 0)"))).toEqual([0, 0, 0, 1]);
    expect(components(parsed("oklch(0% 0 0 / 50%)"))).toEqual([0, 0, 0, 0.5]);
    expect(components(parsed("oklch(50% 0.1 30)"))).toEqual([0.5, 0.1, 30, 1]);
    expect(components(parsed("oklch(50% 0.1 30 / 0.7)"))).toEqual([0.5, 0.1, 30, 0.7]);
    expect(components(parsed("oklch(100% 0 0)"))).toEqual([1, 0, 0, 1]);
    expect(components(parsed("OKLCH(100% 0 0 / 40%)"))).toEqual([1, 0, 0, 0.4]);
  });

  it("reads any letter case, CSS whitespace and exponent notation", () => {
    expect(components(parsed("OKLCH(0.5 0.1 30)"))).toEqual([0.5, 0.1, 30, 1]);
    expect(parsed("oklch( 0.5   0.1\t30 /50% )").alpha).toBe(0.5);
    expect(components(parsed("oklch(.5 1e-1 3e1)"))).toEqual([0.5, 0.1, 30, 1]);
  });

  it("clamps and wraps out-of-range components as CSS does at parse time, even past a double", () => {
    expect(components(parsed("oklch(1.2 -0.1 -30 / 2)"))).toEqual([1, 0, 330, 1]);
    expect(components(parsed("oklch(-0.5 0.1 720 / -10%)"))).toEqual([0, 0.1, 0, 0]);
    expect(components(parsed("oklch(120% 0.1 30)"))).toEqual([1, 0.1, 30, 1]);
    expect(components(parsed("oklch(-10% 0.1 30)"))).toEqual([0, 0.1, 30, 1]);
    expect(components(parsed("oklch(1e2% 0.1 30)"))).toEqual([1, 0.1, 30, 1]);
    expect(components(parsed("oklch(-1e400% 0.1 30)"))).toEqual([0, 0.1, 30, 1]);
    // A lightness, negative chroma or alpha too large for a double clamps to its end.
    expect(components(parsed("oklch(1e400 -1e400 30 / 1e400%)"))).toEqual([1, 0, 30, 1]);
    expect(components(parsed("oklch(-1e400 0.1 30 / -1e400)"))).toEqual([0, 0.1, 30, 0]);
    // A hue of exactly 360 and a negative zero hue wrap to 0.
    expect(parsed("oklch(0.5 0.1 360)").h).toBe(0);
    // Object.is tells -0 from 0, so this pins the positive zero.
    expect(Object.is(parsed("oklch(0.5 0.1 -0)").h, 0)).toBe(true);
  });

  it("refuses malformed text, other notations and components with no end to clamp to", () => {
    for (const input of [
      "oklch(0.5 0.1)",
      "oklch(0.5, 0.1, 30)",
      "oklch(0.5 0.1 30 / )",
      "oklch(0.5 0.1 none)",
      "oklch(0.5 0.1 30)x",
      " oklch(0.5 0.1 30)",
      "oklch(0.5 25% 30)",
      "oklch(1.% 0.1 30)",
      "oklch(0.5 0.1 30deg)",
      "oklch(0.5 0.1 0.5turn)",
      "oklab(0.5 0.1 0.1)",
      "#ffffff",
      "",
      // A chroma above 1e6 and a hue too large for a double have no end to clamp to.
      "oklch(0.5 1e200 30)",
      "oklch(0.5 1000001 30)",
      "oklch(0.5 1e400 30)",
      "oklch(0.5 0.1 1e400)",
      "oklch(0.5 0.1 -1e400)",
    ]) {
      expect(Oklch.parse(input)._tag === "err", input).toBe(true);
    }
    expect(parsed("oklch(0.5 1e6 30)").c).toBe(1e6);
  });

  it("names the notation, quotes at most 64 characters of the input and keeps no copy of it on the error", () => {
    const result = Oklch.parse("oklch(0.5 0.1)");
    expect(result._tag === "err" && result.error).toMatchObject({
      _tag: "InvalidColor",
      notation: "oklch",
      message: 'Expected an oklch() color, received "oklch(0.5 0.1)"',
    });
    // 64 characters: "oklch(" is 6, plus 58 nines.
    const atLimit = `oklch(${"9".repeat(58)}`;
    const pastLimit = `oklch(${"9".repeat(59)}`;
    const long = `oklch(${"9".repeat(500)}`;
    const failure = (input: string) => {
      const result = Oklch.parse(input);
      if (result._tag === "ok") throw new Error(`expected ${input} to fail`);
      return result.error;
    };
    expect(failure(atLimit).message).toBe(`Expected an oklch() color, received "oklch(${"9".repeat(58)}"`);
    expect(failure(pastLimit).message).toBe(`Expected an oklch() color, received "oklch(${"9".repeat(58)}"…`);
    const error = failure(long);
    expect(error.message).toBe(`Expected an oklch() color, received "oklch(${"9".repeat(58)}"…`);
    // Every own property, enumerable or not (stack, message, name, _tag, notation). V8 installs
    // `stack` as an accessor, whose descriptor has no `value`, so the getter is called instead.
    // (`Reflect.get` would do the same, but lint bans it.)
    for (const key of Reflect.ownKeys(error)) {
      const descriptor = Object.getOwnPropertyDescriptor(error, key);
      const value: unknown = descriptor?.get === undefined ? descriptor?.value : descriptor.get.call(error);
      expect(String(value).includes(long), String(key)).toBe(false);
    }
  });
});

describe("make", () => {
  it("refuses components outside their ranges, naming the component", () => {
    expect(Oklch.make({ l: 0.5, c: 0.1, h: 360, alpha: 1 })).toMatchObject({
      _tag: "err",
      error: {
        _tag: "OutOfRange",
        quantity: "Oklch h",
        message: "Oklch h must be a finite number in 0..360 exclusive, received 360",
      },
    });
    expect(Oklch.make({ l: 0.5, c: Infinity, h: 0, alpha: 1 })).toMatchObject({
      error: {
        quantity: "Oklch c",
        message: "Oklch c must be a finite number in 0..1000000, received Infinity",
      },
    });
    expect(Oklch.make({ l: 0.5, c: 0.1, h: 30, alpha: Number.NaN })).toMatchObject({
      error: { quantity: "Oklch alpha" },
    });
  });

  it("brands a color so a spread copy with forged components is not an Oklch", () => {
    const valid = getOrThrow(Oklch.make({ l: 0.5, c: 0.1, h: 30, alpha: 1 }));
    // @ts-expect-error A spread copies the public fields but not the private brand field.
    // oxlint-disable-next-line typescript/no-misused-spread -- The test spreads a color on purpose, to show the copy is not an Oklch.
    const forged: Oklch.Oklch = { ...valid, h: 720, alpha: 3 };
    // The checked constructor refuses the components the spread tried to smuggle in.
    expect(Oklch.make({ l: forged.l, c: forged.c, h: forged.h, alpha: forged.alpha })._tag).toBe("err");
  });
});

describe("format", () => {
  it.each([
    {
      case: "up to seven decimals without trailing zeros",
      color: { l: 0.929, c: 0.000205, h: 2.4655, alpha: 1 },
      text: "oklch(0.929 0.000205 2.4655)",
    },
    {
      case: "alpha only when translucent",
      color: { l: 0.4, c: 0.1, h: 30, alpha: 0.75 },
      text: "oklch(0.4 0.1 30 / 0.75)",
    },
    {
      case: "a rounded repeating decimal",
      color: { l: 1 / 3, c: 1e-9, h: 0, alpha: 1 },
      text: "oklch(0.3333333 0 0)",
    },
    {
      case: "a hue that rounds up to 360 as 0, the same angle",
      color: { l: 0.5, c: 0.1, h: 359.99999996, alpha: 1 },
      text: "oklch(0.5 0.1 0)",
    },
    {
      case: "an alpha that rounds to 1 in the opaque form",
      color: { l: 0.5, c: 0, h: 0, alpha: 0.95 + 0.05 - 1e-12 },
      text: "oklch(0.5 0 0)",
    },
  ])("writes $case", ({ color, text }) => {
    expect(Oklch.format(getOrThrow(Oklch.make(color)))).toBe(text);
  });

  it("returns every token literal's own spelling", () => {
    for (const literal of [
      "oklch(0.1749487 0.003804 164.5613)",
      "oklch(0.30579 0.03693 215.45 / 0.7)",
      "oklch(1 0 0 / 0.4)",
    ]) {
      expect(Oklch.format(parsed(literal))).toBe(literal);
    }
  });

  it("reads back what it writes to seven-decimal precision", () => {
    // Rounding to seven decimals moves a component at most half a step, 5e-8, plus the
    // representation error of the decimal the parser reads back.
    const halfStep = 5e-8 + 1e-15;
    fc.assert(
      fc.property(oklch, (color) => {
        const reread = parsed(Oklch.format(color));
        expect(Math.abs(reread.l - color.l)).toBeLessThanOrEqual(halfStep);
        expect(Math.abs(reread.c - color.c)).toBeLessThanOrEqual(halfStep);
        expect(hueDistance(reread.h, color.h)).toBeLessThanOrEqual(halfStep);
        expect(Math.abs(reread.alpha - color.alpha)).toBeLessThanOrEqual(halfStep);
        expect(Oklch.format(reread)).toBe(Oklch.format(color));
      })
    );
  });
});

// Each expectation follows by hand from the CSS Color 4 interpolation rules (premultiplied
// lightness and chroma, shorter-arc hue). Chromium's `color-mix(in oklch, …)` serializes the
// same values for these inputs.
describe("mix", () => {
  const mixed = (from: string, to: string, weight: number): string =>
    Oklch.format(Oklch.mix(parsed(from), parsed(to), getOrThrow(Oklch.makeMixWeight(weight))));

  it.each([
    {
      // L 0.97 * 0.95 + 0.15 * 0.05 = 0.929; C 0.0041 * 0.05 = 0.000205; H 49.31 * 0.05 = 2.4655.
      case: "moves 5% toward the second color, interpolating a hue written with zero chroma",
      mixes: [["oklch(0.97 0 0)", "oklch(0.15 0.0041 49.31)", 0.05, "oklch(0.929 0.000205 2.4655)"]],
    },
    {
      // L 0.269 * 0.95 + 0.985 * 0.05 = 0.3048.
      case: "keeps two achromatic colors achromatic",
      mixes: [["oklch(0.269 0 0)", "oklch(0.985 0 0)", 0.05, "oklch(0.3048 0 0)"]],
    },
    {
      // 300 - 20 = 280 > 180, so 20 becomes 380: 380 * 0.75 + 300 * 0.25 = 360, which is 0.
      // 10 - 350 = -340 < -180, so 10 becomes 370: 350 * 0.5 + 370 * 0.5 = 360, which is 0.
      case: "interpolates hue along the shorter arc across 0 degrees",
      mixes: [
        ["oklch(0.6 0.2 20)", "oklch(0.4 0.1 300)", 0.25, "oklch(0.55 0.175 0)"],
        ["oklch(0.5 0.1 350)", "oklch(0.5 0.1 10)", 0.5, "oklch(0.5 0.1 0)"],
      ],
    },
    {
      // alpha 0.5 * 0.5 + 1 * 0.5 = 0.75; L (0.8 * 0.5 * 0.5 + 0.2 * 0.5) / 0.75 = 0.4;
      // C (0.1 * 0.5 * 0.5 + 0.1 * 0.5) / 0.75 = 0.1.
      case: "premultiplies lightness and chroma by alpha",
      mixes: [["oklch(0.8 0.1 30 / 0.5)", "oklch(0.2 0.1 30)", 0.5, "oklch(0.4 0.1 30 / 0.75)"]],
    },
    {
      // alpha 0 * 0.5 + 1 * 0.5 = 0.5; L (0 * 0 * 0.5 + 0.8 * 1 * 0.5) / 0.5 = 0.8, and likewise
      // C = 0.2. Hue is not premultiplied: the shorter arc from 0 to 120 at 0.5 is 60.
      case: "takes lightness and chroma from the opaque side when one endpoint is transparent",
      mixes: [["oklch(0 0 0 / 0)", "oklch(0.8 0.2 120)", 0.5, "oklch(0.8 0.2 60 / 0.5)"]],
    },
    {
      // CSS Color 4 adjusts only a difference strictly above 180 or below -180, so both orders
      // interpolate straight between 0 and 180: 90.
      case: "leaves a 180° hue difference unadjusted, as the shorter-arc rule does",
      mixes: [
        ["oklch(0.5 0.1 0)", "oklch(0.5 0.1 180)", 0.5, "oklch(0.5 0.1 90)"],
        ["oklch(0.5 0.1 180)", "oklch(0.5 0.1 0)", 0.5, "oklch(0.5 0.1 90)"],
      ],
    },
    {
      case: "mixes two transparent colors to transparent without dividing by zero",
      mixes: [["oklch(0.8 0.1 30 / 0)", "oklch(0.2 0.1 90 / 0)", 0.5, "oklch(0 0 60 / 0)"]],
    },
  ] as const)("$case", ({ mixes }) => {
    for (const [from, to, weight, expected] of mixes) {
      expect(mixed(from, to, weight)).toBe(expected);
    }
  });

  it("returns an endpoint at weight 0 and 1, and a visible color mixed with itself", () => {
    // Premultiplying by alpha and dividing it back out can move a component by a rounding
    // step, so the comparison allows float error. A fully transparent mix has no color to
    // keep, so the self-mix property takes colors with some alpha.
    const expectSameColor = (actual: Oklch.Oklch, expected: Oklch.Oklch): void => {
      expect(actual.l).toBeCloseTo(expected.l, 12);
      expect(actual.c).toBeCloseTo(expected.c, 12);
      expect(hueDistance(actual.h, expected.h)).toBeLessThan(1e-9);
      expect(actual.alpha).toBeCloseTo(expected.alpha, 12);
    };
    const visible = oklch.filter((color) => color.alpha >= 0.001);
    fc.assert(
      fc.property(visible, visible, (from, to) => {
        expectSameColor(Oklch.mix(from, to, getOrThrow(Oklch.makeMixWeight(0))), from);
        expectSameColor(Oklch.mix(from, to, getOrThrow(Oklch.makeMixWeight(1))), to);
        expectSameColor(Oklch.mix(from, from, getOrThrow(Oklch.makeMixWeight(0.37))), from);
      })
    );
  });

  it("keeps a mix of two maximum-chroma colors within the chroma bound", () => {
    // Premultiplying by alpha can land a rounding step above the endpoints; the bound holds.
    const unitAlpha = fc.double({ min: 0.001, max: 1, noNaN: true, noDefaultInfinity: true });
    const weight = fc.double({ min: 0, max: 1, noNaN: true, noDefaultInfinity: true });
    fc.assert(
      fc.property(unitAlpha, unitAlpha, weight, (fromAlpha, toAlpha, share) => {
        const from = getOrThrow(Oklch.make({ l: 0.5, c: 1e6, h: 30, alpha: fromAlpha }));
        const to = getOrThrow(Oklch.make({ l: 0.5, c: 1e6, h: 90, alpha: toAlpha }));
        expect(Oklch.mix(from, to, getOrThrow(Oklch.makeMixWeight(share))).c).toBeCloseTo(1e6, 3);
      })
    );
  });

  it("refuses a weight outside 0..1", () => {
    for (const weight of [5, -0.01, Number.NaN]) {
      const result = Oklch.makeMixWeight(weight);
      expect(result._tag === "err" && result.error).toMatchObject({
        _tag: "OutOfRange",
        quantity: "MixWeight weight",
      });
    }
  });
});

// Reference points from CSS Color 4: the sRGB primaries' published OKLCH coordinates.
const SRGB_RED = "oklch(0.627955 0.257683 29.2339)";
const SRGB_BLUE = "oklch(0.452014 0.313214 264.052)";

describe("toSrgb", () => {
  it("matches reference linear sRGB inside and outside the gamut", () => {
    // colorjs.io 0.5.2 `to("srgb-linear")`, cross-checked with culori 4.0.1.
    const references = [
      ["oklch(0.4848 0.16637 35.92)", [0.3915711, 0.025188, -0.0000028]],
      ["oklch(0.7 0.1 200)", [0.0516122, 0.4398431, 0.4726739]],
      ["oklch(0.5 0.15 280)", [0.0915861, 0.0891842, 0.4652323]],
      ["oklch(0.9 0.3 140)", [0.0696449, 1.0954845, -0.0189763]],
    ] as const;
    for (const [input, [r, g, b]] of references) {
      const linear = Oklch.toLinearSrgb(parsed(input));
      expect(linear.r, `${input} r`).toBeCloseTo(r, 5);
      expect(linear.g, `${input} g`).toBeCloseTo(g, 5);
      expect(linear.b, `${input} b`).toBeCloseTo(b, 5);
    }
  });

  it("maps the achromatic endpoints to sRGB black and white and recovers the primaries' published coordinates", () => {
    const white = Oklch.toSrgb(parsed("oklch(1 0 0)"));
    const black = Oklch.toSrgb(parsed("oklch(0 0 0)"));
    for (const channel of [white.r, white.g, white.b]) {
      expect(channel).toBeCloseTo(1, 5);
    }
    expect([black.r, black.g, black.b]).toEqual([0, 0, 0]);
    const red = Oklch.toSrgb(parsed(SRGB_RED));
    expect([red.r, red.g, red.b].map((channel) => Number(channel.toFixed(3)))).toEqual([1, 0, 0]);
    const blue = Oklch.toSrgb(parsed(SRGB_BLUE));
    expect([blue.r, blue.g, blue.b].map((channel) => Number(channel.toFixed(3)))).toEqual([0, 0, 1]);
  });

  it("keeps the alpha", () => {
    expect(Oklch.toSrgb(parsed("oklch(0.3209 0.10325 38.8 / 0.7)")).alpha).toBe(0.7);
    expect(Oklch.toSrgb(parsed("oklch(1 0 0 / 10%)")).alpha).toBe(0.1);
  });

  it("clips an out-of-gamut color's channels into 0..1, where linear sRGB keeps them", () => {
    const vivid = parsed("oklch(0.9 0.4 150)");
    expect(Oklch.toLinearSrgb(vivid).g).toBeGreaterThan(1);
    expect(Oklch.toLinearSrgb(vivid).r).toBeLessThan(0);
    const clipped = Oklch.toSrgb(vivid);
    expect([clipped.r, clipped.g]).toEqual([0, 1]);
  });
});

/** True when every linear channel sits in `0..1`, within the rounding of the conversion. */
function inSrgbGamut(color: Oklch.Oklch): boolean {
  const { r, g, b } = Oklch.toLinearSrgb(color);
  return [r, g, b].every((channel) => channel >= -1e-6 && channel <= 1 + 1e-6);
}

describe("clampChromaToSrgb", () => {
  it("returns a color inside the sRGB gamut unchanged", () => {
    const inside = parsed("oklch(0.4816 0.0908 240.16)");
    expect(inSrgbGamut(inside)).toBe(true);
    expect(components(Oklch.clampChromaToSrgb(inside))).toEqual(components(inside));
  });

  it("lowers an out-of-gamut color's chroma to the gamut edge, keeping lightness, hue and alpha", () => {
    const vivid = parsed("oklch(0.9 0.4 150 / 0.5)");
    expect(inSrgbGamut(vivid)).toBe(false);
    const clamped = Oklch.clampChromaToSrgb(vivid);
    expect([clamped.l, clamped.h, clamped.alpha]).toEqual([0.9, 150, 0.5]);
    expect(inSrgbGamut(clamped)).toBe(true);
    const past = getOrThrow(Oklch.make({ l: 0.9, c: clamped.c + 0.001, h: 150, alpha: 0.5 }));
    expect(inSrgbGamut(past)).toBe(false);
  });

  it("lands every color inside the gamut with at most its chroma", () => {
    fc.assert(
      fc.property(oklch, (color) => {
        const clamped = Oklch.clampChromaToSrgb(color);
        expect(inSrgbGamut(clamped)).toBe(true);
        expect(clamped.c).toBeLessThanOrEqual(color.c);
        expect([clamped.l, clamped.h, clamped.alpha]).toEqual([color.l, color.h, color.alpha]);
      })
    );
  });
});

describe("fromSrgb", () => {
  it("writes Ottosson's published primaries in polar form", () => {
    // Red is OKLab 0.62796 0.22486 0.12585 and blue 0.45201 -0.03246 -0.31153, so their chroma
    // and hue are the hypotenuse and the angle of the a and b axes. CSS Color 4's examples give
    // the same red as oklch(62.8% 0.2577 29.23).
    const red = Oklch.fromSrgb(getOrThrow(Hex.parse("#ff0000")));
    expect([red.l, red.c, red.h].map((value) => Number(value.toFixed(3)))).toEqual([0.628, 0.258, 29.234]);
    const blue = Oklch.fromSrgb(getOrThrow(Hex.parse("#0000ff")));
    expect([blue.l, blue.c, blue.h].map((value) => Number(value.toFixed(3)))).toEqual([
      0.452, 0.313, 264.052,
    ]);
  });

  it("reads every sRGB color back through toSrgb within 1e-6, alpha included", () => {
    const roundTrip = (color: Srgb) => {
      const back = Oklch.toSrgb(Oklch.fromSrgb(color));
      expect(Math.abs(back.r - color.r)).toBeLessThan(1e-6);
      expect(Math.abs(back.g - color.g)).toBeLessThan(1e-6);
      expect(Math.abs(back.b - color.b)).toBeLessThan(1e-6);
      expect(back.alpha).toBe(color.alpha);
    };
    // A blue channel a step or two above 0 next to full red and green, where a forward matrix that
    // is not the exact inverse of the backward one once missed by more than 1e-6.
    for (const input of ["#FFFF01", "#FFFF0D"]) {
      roundTrip(getOrThrow(Hex.parse(input)));
    }
    // A subnormal blue channel, which once left the lightness at -7e-111.
    roundTrip(getOrThrow(SrgbColor.make({ r: 0, g: 0, b: 3.5e-323, alpha: 1 })));
    fc.assert(fc.property(srgb, roundTrip), { numRuns: 10_000 });
  });
});
