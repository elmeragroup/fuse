import { describe, expect, it } from "vitest";

import {
  affineLength,
  canonicalCss,
  sameCssValue,
  evaluateLength,
  evaluateNumber,
  evaluatePercentage,
  inFont,
  isInfiniteLength,
  makeVariableIndex,
  readColor,
  readNumber,
  readShadows,
  substituteVars,
} from "./css-values";

const primary = { collection: "Fuse tokens", name: "primary" };
const ring = { collection: "Fuse tokens", name: "ring" };
const outlineWidth = { collection: "Fuse tokens", name: "button-outline-width" };
const radiusMd = { collection: "Fuse tokens", name: "radius-md" };
const primary80 = { collection: "Fuse tokens", name: "primary/80" };
const index = makeVariableIndex([
  { ref: primary, webSyntax: "var(--primary)" },
  { ref: primary80, webSyntax: "color-mix(in oklab, var(--primary) 80%, transparent)" },
  { ref: ring, webSyntax: "var(--ring)" },
  { ref: outlineWidth, webSyntax: "var(--button-outline-width)" },
  { ref: radiusMd, webSyntax: "calc(var(--radius) - var(--radius-step, 0px))" },
]);

describe("makeVariableIndex", () => {
  it("finds a variable by its code syntax, ignoring whitespace and a var() fallback", () => {
    expect(index.lookup("var(--primary)")).toEqual(primary);
    expect(index.lookup("var(--button-outline-width,1px)")).toEqual(outlineWidth);
    expect(index.lookup("calc(var(--radius) - var(--radius-step,0px))")).toEqual(radiusMd);
    expect(index.lookup("var(--muted)")).toBeUndefined();
    expect(index.owns("--primary")).toBe(true);
    expect(index.owns("--tw-ring-color")).toBe(false);
  });

  // CSS function names are ASCII case-insensitive, so `ROUND()` type-checks its arguments as
  // `round()` does: Chromium computes `ROUND(0px, 2px)` and rejects `ROUND(0, 2px)`.
  it("keeps a zero length apart from a unitless zero inside an upper-case math function", () => {
    const step = { collection: "Fuse tokens", name: "step" };
    const rounded = makeVariableIndex([{ ref: step, webSyntax: "ROUND(0px, 2px)" }]);
    expect(rounded.lookup("ROUND(0px,2px)")).toEqual(step);
    expect(rounded.lookup("ROUND(0, 2px)")).toBeUndefined();
  });
});

describe("substituteVars", () => {
  const values = new Map([
    ["--tw-ring-color", "var(--ring)"],
    ["--tw-ring-offset-width", "0px"],
  ]);

  it("replaces known variables, keeps synced ones and falls back for unset ones", () => {
    const read = new Set<string>();
    const ringShadow =
      "var(--tw-ring-inset,) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color, currentcolor)";
    const declared = (name: string) => {
      const value = values.get(name);
      return value === undefined ? undefined : { value, computed: false };
    };
    expect(substituteVars(ringShadow, declared, index.owns, read)).toBe(" 0 0 0 calc(2px + 0px) var(--ring)");
    expect([...read]).toEqual(["--tw-ring-offset-width", "--tw-ring-color"]);
  });

  it("reports a variable with no value and no fallback", () => {
    expect(substituteVars("var(--unset)", () => undefined, index.owns, new Set())).toBeUndefined();
  });

  it.each([false, true] as const)(
    "reads a variable set to initial as guaranteed-invalid and takes the fallback (computed: %s)",
    (computed) => {
      const initial = () => ({ value: " initial", computed });
      expect(substituteVars("var(--field-h,2.25rem)", initial, index.owns, new Set())).toBe("2.25rem");
      expect(substituteVars("var(--field-h)", initial, index.owns, new Set())).toBeUndefined();
    }
  );
});

describe("evaluateNumber", () => {
  it("evaluates lengths in pixels at a 16px root", () => {
    expect(evaluateNumber("0px")).toBe(0);
    expect(evaluateNumber("0.875rem")).toBe(14);
    expect(evaluateNumber("calc(0.25rem * 4)")).toBe(16);
    expect(evaluateNumber("calc(2px + 0px)")).toBe(2);
    expect(evaluateNumber("max(0px, 4px - 2px)")).toBe(2);
    expect(evaluateNumber("calc(1.25 / 0.875)")).toBeCloseTo(1.428_571, 5);
    expect(evaluateNumber("50%")).toBe(0.5);
    expect(evaluateNumber("500")).toBe(500);
  });

  it("rounds by each round() strategy, as Chromium computes Timeline's lane and lead", () => {
    // CSS Values 4 §10.7.1: nearest breaks a tie toward positive infinity.
    expect(evaluateNumber("round(27px, 2px)")).toBe(28);
    expect(evaluateNumber("round(nearest, 12.375px, 1px)")).toBe(12);
    expect(evaluateNumber("round(up, max(12.375px, 8.5px), 1px)")).toBe(13);
    expect(evaluateNumber("round(down, 12.75px, 1px)")).toBe(12);
    expect(evaluateNumber("round(to-zero, calc(0px - 2.5px), 1px)")).toBe(-2);
    expect(affineLength("round(up, calc(24.75px / 2), 1px)")?.constant).toBe(13);
    // §10.3: a negative step rounds by its absolute value, so `up` still rounds toward +infinity.
    expect(evaluateNumber("round(up, 5px, -2px)")).toBe(6);
    expect(affineLength("round(up, 5px, -2px)")?.constant).toBe(6);
    // A step of 0 or a missing step computes no value.
    expect(["round(5px, 0px)", "round(5px)"].map(evaluateNumber)).toEqual([undefined, undefined]);
    // `max()` over a length and a number has no type, so the round over it computes none either.
    expect(affineLength("round(max(10px, 11), 2px)")).toBeUndefined();
  });

  // Chromium gives a width whose round() has a trailing comma its initial value, since an empty
  // argument makes the function invalid, in a nested `max()` too. Without a basis a percentage is
  // no length and no number.
  it("computes no round() with an empty argument, a percentage, or operands of two units", () => {
    const invalid = [
      "round(5px, 2px,)",
      "round(,5px, 2px)",
      "round(up,,5px, 2px)",
      "round(max(5px,), 2px)",
      "round(50%, 2px)",
      "round(50%, 2%)",
      "round(5px, 2)",
    ];
    expect(invalid.map(evaluateNumber)).toEqual(invalid.map(() => undefined));
    expect(invalid.map(affineLength)).toEqual(invalid.map(() => undefined));
    expect(evaluateNumber("round(5, 2)")).toBe(6);
  });

  it("refuses anything that still references a variable", () => {
    expect(evaluateNumber("calc(2px - var(--x))")).toBeUndefined();
    expect(affineLength("round(var(--x), 2px)")).toBeUndefined();
    expect(evaluateNumber("auto")).toBeUndefined();
  });
});

describe("isInfiniteLength", () => {
  it("reads both lengths Lightning CSS writes for an infinite radius as infinite", () => {
    expect(["3.40282e38px", "2147483647px"].map(isInfiniteLength)).toEqual([true, true]);
  });

  it("reads a large finite length as finite", () => {
    expect(["2147483646px", "3.4e38px", "9999px"].map(isInfiniteLength)).toEqual([false, false, false]);
  });
});

describe("inFont", () => {
  it("takes an em as the font size, inside max() and beside px", () => {
    expect(evaluateLength(inFont("0.2em", 16))).toBeCloseTo(3.2);
    expect(evaluateLength(inFont("max(1px, 0.0625em)", 10))).toBe(1);
    expect(evaluateLength(inFont("max(1px,0.0625em)", 32))).toBe(2);
    expect(evaluateLength(inFont("calc(0.5em + 2px)", 20))).toBe(12);
  });

  it("leaves rem at the 16px root and px as they are", () => {
    expect(evaluateLength(inFont("0.5rem", 40))).toBe(8);
    expect(evaluateLength(inFont("3px", 40))).toBe(3);
  });

  it("evaluates no percentage or keyword", () => {
    expect(evaluateLength(inFont("10%", 16))).toBeUndefined();
    expect(evaluateLength(inFont("auto", 16))).toBeUndefined();
  });
});

describe("readNumber", () => {
  it("binds a synced variable and evaluates a literal", () => {
    expect(readNumber("var(--button-outline-width,1px)", index)).toEqual({
      kind: "variable",
      variable: outlineWidth,
    });
    expect(readNumber("calc(0.25rem * 4)", index)).toEqual({ kind: "literal", value: 16 });
    expect(readNumber("max(0px, 4px - 2 * var(--button-outline-width, 1px))", index)).toBeUndefined();
  });
});

describe("readNumber with a target floor", () => {
  const controlHXs = { collection: "Fuse density", name: "control-h-xs" };
  const indexWithMinimum = (minimum: number) =>
    makeVariableIndex([{ ref: controlHXs, webSyntax: "var(--control-h-xs)", minimum }]);

  it("binds the variable when it never falls below the floor in any mode", () => {
    expect(readNumber("max(var(--control-h-xs), 24px)", indexWithMinimum(24))).toEqual({
      kind: "variable",
      variable: controlHXs,
    });
    expect(readNumber("max(24px,var(--control-h-xs))", indexWithMinimum(32))).toEqual({
      kind: "variable",
      variable: controlHXs,
    });
  });

  it("leaves the max() unmapped when some mode falls below the floor", () => {
    expect(readNumber("max(var(--control-h-xs), 24px)", indexWithMinimum(20))).toBeUndefined();
  });

  // Oracle: CSS Values 4 `max()`, which picks the larger argument. A variable between 24px and
  // 32px in every mode never beats 32px, so the max() is 32px in every mode.
  it("reads the length when the variable never rises above it in any mode", () => {
    const index = makeVariableIndex([
      { ref: controlHXs, webSyntax: "var(--control-h-xs)", minimum: 24, maximum: 32 },
    ]);
    expect(readNumber("max(calc(0.25rem * 8), var(--control-h-xs))", index)).toEqual({
      kind: "literal",
      value: 32,
    });
    expect(readNumber("max(calc(0.25rem * 7), var(--control-h-xs))", index)).toBeUndefined();
  });

  // The Sidebar group label's height, `--spacing(8)` floored at the xs control square, itself
  // floored at 24px, and the collapsed rail's margin that pulls the rows up by that height.
  it("settles a floor of a floor, inside a calc() too", () => {
    const index = makeVariableIndex([
      { ref: controlHXs, webSyntax: "var(--control-h-xs)", minimum: 24, maximum: 32 },
    ]);
    const height = "max(calc(0.25rem * 8), max(var(--control-h-xs), 24px))";
    expect(readNumber(height, index)).toEqual({ kind: "literal", value: 32 });
    expect(readNumber(`calc(${height} * -1)`, index)).toEqual({ kind: "literal", value: -32 });
    expect(readNumber("max(var(--control-h-xs), max(24px, 1rem))", index)).toEqual({
      kind: "variable",
      variable: controlHXs,
    });
  });

  // Oracle: the Figma variable model, where a FLOAT holds a length in px and an opacity in percent.
  // An opacity of 0.2 to 0.4 syncs as 20 to 40, which says nothing about CSS's `max()` with 0.5.
  it("leaves a max() of a variable and a unitless number as it is", () => {
    const opacity = { collection: "Fuse", name: "opacity/muted" };
    const index = makeVariableIndex([
      { ref: opacity, webSyntax: "var(--opacity-muted)", minimum: 20, maximum: 40 },
    ]);
    expect(readNumber("max(var(--opacity-muted), 0.5)", index)).toBeUndefined();
  });

  // Oracle: CSS Values 4, where a percentage resolves against the containing block, so a floor of
  // `100%` is not a length the variable can be compared with.
  it("leaves a percentage floor unmapped", () => {
    expect(readNumber("max(var(--control-h-xs), 100%)", indexWithMinimum(24))).toBeUndefined();
  });

  // Oracle: CSS Values 4, where an empty argument makes a math function invalid, so the browser
  // drops the whole declaration however the variable's extremes settle the max().
  it("leaves a max() with an empty argument unmapped", () => {
    const index = makeVariableIndex([{ ref: controlHXs, webSyntax: "var(--control-h-xs)", maximum: 4 }]);
    expect(readNumber("round(max(var(--control-h-xs), 5px), 2px)", index)).toEqual({
      kind: "literal",
      value: 6,
    });
    expect(readNumber("round(max(var(--control-h-xs), 5px,), 2px)", index)).toBeUndefined();
  });
});

// Oracle: CSS Values 4 "mixing percentages", under which a sum, product, `min()` or `max()` with a
// percentage operand depends on the containing block whatever the operand order, which a Figma
// number field cannot hold.
describe("readNumber over a percentage", () => {
  it.each(["100%", "calc(4px + 100%)", "calc(100% + 4px)", "min(100%, 4px)", "max(4px, 100%)"])(
    "refuses %s",
    (value) => {
      expect(readNumber(value, index)).toBeUndefined();
    }
  );
});

// Oracle: CSS Values 4. `calc(1 / 2 * 100%)`, which `top-1/2` compiles to, is half the containing
// block, and multiplying it by -1 negates the share. A sum with a length, such as
// `calc(-100% + 0.5px)`, is no share of the block, though its numbers add up to -0.5.
describe("evaluatePercentage", () => {
  it.each([
    ["50%", 0.5],
    ["calc(1 / 2 * 100%)", 0.5],
    ["calc(calc(1 / 2 * 100%) * -1)", -0.5],
  ])("reads %s as %d", (value, share) => {
    expect(evaluatePercentage(value)).toBe(share);
  });

  it.each(["calc(-100% + 0.5px)", "8px", "0.5"])("refuses %s", (value) => {
    expect(evaluatePercentage(value)).toBeUndefined();
  });
});

describe("readColor", () => {
  it("binds a variable or a role tint, reads literals, and leaves a mix without a tint unmapped", () => {
    expect(readColor("var(--primary)", index)).toEqual({ kind: "variable", variable: primary });
    expect(readColor("color-mix(in oklab,var(--primary) 80%,transparent)", index)).toEqual({
      kind: "variable",
      variable: primary80,
    });
    expect(readColor("transparent", index)).toEqual({ kind: "literal", color: { r: 0, g: 0, b: 0, a: 0 } });
    expect(readColor("#ff0000", index)).toEqual({ kind: "literal", color: { r: 1, g: 0, b: 0, a: 1 } });
    expect(readColor("color-mix(in oklab, var(--muted) 50%, transparent)", index)).toBeUndefined();
  });

  // Oracle: CSS Color 5 §2.4, where a mix interpolates premultiplied colors, so a mix toward
  // `transparent`, all zeros premultiplied, keeps the color's channels in any space and scales its
  // alpha, as `outline-black/10` paints black at 10%.
  it.each(["color-mix(in oklab, #000 10%, transparent)", "color-mix(in srgb,#000000 10%,transparent)"])(
    "reads %s as the color at that share of its alpha",
    (value) => {
      expect(readColor(value, index)).toEqual({ kind: "literal", color: { r: 0, g: 0, b: 0, a: 0.1 } });
    }
  );

  // Oracle: CSS Color 5 §2.1, whose `color-mix()` grammar takes a percentage from 0% to 100%, so a
  // share past 100% is no color, and no paint takes an alpha above 1.
  it("leaves a mix whose share lies outside 0% to 100% unmapped", () => {
    expect(readColor("color-mix(in oklab, #000 200%, transparent)", index)).toBeUndefined();
  });
});

describe("readShadows", () => {
  it("drops Tailwind's empty layers and reads a ring as a spread shadow", () => {
    expect(readShadows("0 0 #0000, 0 0 #0000, 0 0 0 calc(2px + 0px) var(--ring), 0 0 #0000", index)).toEqual([
      {
        color: { kind: "variable", variable: ring },
        offsetX: 0,
        offsetY: 0,
        radius: { kind: "literal", value: 0 },
        spread: { kind: "literal", value: 2 },
      },
    ]);
    expect(readShadows("0 1px 2px 0 rgba(0, 0, 0, 0.05)", index)).toEqual([
      {
        color: { kind: "literal", color: { r: 0, g: 0, b: 0, a: 0.05 } },
        offsetX: 0,
        offsetY: 1,
        radius: { kind: "literal", value: 2 },
        spread: { kind: "literal", value: 0 },
      },
    ]);
  });

  it("binds a blur and spread that spell a synced length's code syntax", () => {
    const blur = { collection: "Fuse tokens", name: "button-outline-shadow-blur" };
    const spread = { collection: "Fuse tokens", name: "button-outline-shadow-spread" };
    const withLengths = makeVariableIndex([
      { ref: outlineWidth, webSyntax: "var(--button-outline-width)" },
      { ref: blur, webSyntax: "max(0px, 4px - 2 * var(--button-outline-width, 1px))" },
      { ref: spread, webSyntax: "min(0px, 2px - 2 * var(--button-outline-width, 1px))" },
    ]);
    // Tailwind's compiled outline shadow once its own variables are substituted, which drops the
    // fallback of the synced `--button-outline-width`.
    expect(
      readShadows(
        "0 1px max(0px, 4px - 2 * var(--button-outline-width)) min(0px, 2px - 2 * var(--button-outline-width)) rgb(0 0 0/0.05)",
        withLengths
      )
    ).toEqual([
      {
        color: { kind: "literal", color: { r: 0, g: 0, b: 0, a: 0.05 } },
        offsetX: 0,
        offsetY: 1,
        radius: { kind: "variable", variable: blur },
        spread: { kind: "variable", variable: spread },
      },
    ]);
  });

  it("refuses inset shadows", () => {
    expect(readShadows("inset 0 0 0 1px var(--ring)", index)).toBeUndefined();
  });
});

describe("canonicalCss", () => {
  it("spells notation-only differences alike, as a minifier rewrites them", () => {
    expect(canonicalCss("0.25rem")).toBe("0.25rem");
    expect(canonicalCss(".25rem")).toBe("0.25rem");
    expect(canonicalCss("200ms")).toBe("0.2s");
    expect(canonicalCss(".2s")).toBe("0.2s");
    expect(canonicalCss("0px")).toBe("0");
    expect(canonicalCss("calc( 0.5 * 100% )")).toBe("calc(0.5 * 100%)");
    expect(canonicalCss("translate(-.5rem,0px)")).toBe("translate(-0.5rem,0)");
  });

  it("keeps values apart that differ in meaning", () => {
    expect(canonicalCss("1rem")).toBe("1rem");
    expect(canonicalCss("0%")).toBe("0%");
    expect(canonicalCss("#0000000d")).toBe("#0000000d");
    expect(canonicalCss("var(--spacing-04)")).toBe("var(--spacing-04)");
    expect(canonicalCss("2ms")).toBe("0.002s");
  });

  // CSS Values 4 §10.1: a `calc()` filling a math function's argument reads as parentheses, and a
  // zero length added or taken last leaves a length sum as it is. So the gutter Frame's bar inset,
  // its text inset less a 0px overhang, is the text inset a framed Table's edge head pads with.
  it("spells a length sum alike with a zero length taken from it", () => {
    const inset = { collection: "Fuse density", name: "frame-bar-inset" } as const;
    const frame = makeVariableIndex([
      { ref: inset, webSyntax: "calc(calc(1px + var(--surface-pad-lg)) - 0px)" },
    ]);
    expect(frame.lookup("calc(1px + var(--surface-pad-lg))")).toEqual(inset);
    expect(frame.lookup("calc(1px + var(--surface-pad-lg) - 1px)")).toBeUndefined();
    expect(canonicalCss("calc(4px * 0)")).toBe("calc(4px * 0)");
  });

  // Chromium rejects a sum of a length and a unitless number, so `padding-left:
  // calc(1px + var(--surface-pad-lg) + 0)` computes to 0px, not to the 17px the bar inset holds.
  it("keeps a unitless zero, or a zero length beside a number, in its sum", () => {
    const inset = { collection: "Fuse density", name: "frame-bar-inset" } as const;
    const frame = makeVariableIndex([
      { ref: inset, webSyntax: "calc(calc(1px + var(--surface-pad-lg)) - 0px)" },
    ]);
    expect(frame.lookup("calc(1px + var(--surface-pad-lg) + 0)")).toBeUndefined();
    expect(canonicalCss("calc(4px + 0)")).toBe("calc(4px + 0)");
    expect(canonicalCss("calc(2 + 0px)")).not.toBe("calc(2)");
    expect(canonicalCss("calc(4px + 0deg)")).toBe("calc(4px + 0deg)");
  });

  // Chromium type-checks a math function (CSS Values 4 §10.9). With --radius 16px and
  // --surface-pad-md 4px, `max(0, calc(<radius> - <pad>))` mixes a number with a length and computes
  // to 0px, not the 12px the corner holds. `max(calc(0px, <radius> - <pad>))` holds a `calc()` of two
  // arguments, which is invalid. `opacity: calc(min(0.4, 0.5) + 0px)` adds a length to a number and
  // computes to 1, not to the 0.4 its sum would without the zero.
  const innerCorner = { collection: "Fuse density", name: "radius-inner/lg-pad-md" } as const;
  const corners = makeVariableIndex([
    { ref: innerCorner, webSyntax: "max(0px, var(--radius) - var(--surface-pad-md))" },
  ]);

  it("binds a corner whose `calc()` fills a `max()` argument", () => {
    expect(corners.lookup("max(0px, calc(var(--radius) - var(--surface-pad-md)))")).toEqual(innerCorner);
  });

  it.each([
    ["a unitless zero beside a length", "max(0, calc(var(--radius) - var(--surface-pad-md)))"],
    ["a `calc()` of two arguments", "max(calc(0px, var(--radius) - var(--surface-pad-md)))"],
  ])("binds no corner through %s", (_case, value) => {
    expect(corners.lookup(value)).toBeUndefined();
  });

  it("keeps a zero length added to a number", () => {
    expect(canonicalCss("calc(min(0.4, 0.5) + 0px)")).not.toBe(canonicalCss("calc(min(0.4, 0.5))"));
  });

  // Chromium accepts `width: clamp(none, 10px, 20px)`, whose `none` lifts the lower bound, and rejects
  // `width: clamp(calc(none), 10px, 20px)`: `none` is no term of a `calc()` sum.
  it("keeps a `calc()` that holds no numeric expression", () => {
    expect(canonicalCss("clamp(calc(none), 10px, 20px)")).not.toBe(canonicalCss("clamp(none, 10px, 20px)"));
  });

  // With `--bound: none`, Chromium gives `width: clamp(var(--bound), 10px, 20px)` 10px and
  // `width: clamp(calc(var(--bound)), 10px, 20px)` the available width: the `calc()` turns the
  // substituted `none` invalid at computed-value time.
  it("keeps a `calc()` that holds only a `var()`", () => {
    expect(canonicalCss("clamp(calc(var(--bound)), 10px, 20px)")).not.toBe(
      canonicalCss("clamp(var(--bound), 10px, 20px)")
    );
  });
});

describe("sameCssValue", () => {
  it("reads values that evaluate alike as the same", () => {
    expect(sameCssValue("width", "calc(0.25rem * 4)", "1rem")).toBe(true);
    expect(sameCssValue("border-color", "transparent", "#0000")).toBe(true);
    expect(sameCssValue("opacity", "50%", ".5")).toBe(true);
    expect(sameCssValue("top", "calc(1 / 2 * 100%)", "50%")).toBe(true);
  });

  it("keeps values apart that differ in meaning", () => {
    expect(sameCssValue("width", "calc(0.25rem * 4)", "15px")).toBe(false);
    expect(sameCssValue("color", "rgb(0 0 0 / 0.05)", "#0000000d")).toBe(false);
    expect(sameCssValue("width", "50%", ".5")).toBe(false);
  });

  // `round()` type-checks its arguments as `max()` does (CSS Values 4 §10.9): `round(0, 2px)` rounds
  // a number by a length and computes no value, so it is not the 0px `round(0px, 2px)` computes.
  it("keeps a zero length apart from a unitless zero inside round()", () => {
    expect(sameCssValue("width", "round(0px, 2px)", "round(0, 2px)")).toBe(false);
    expect(sameCssValue("width", "round(0px, 2px)", "round(0px,2px)")).toBe(true);
  });

  // With `--value: up, 4px` Chromium computes `round(var(--value) + 1px, 2px)` as 6px and gives
  // `round(calc(var(--value) + 1px), 2px)` its initial value: the `calc()` keeps the variable's
  // comma inside one argument, so the wrapper is no parenthesis there.
  it("keeps a calc() that fills a round() argument apart from its bare sum", () => {
    expect(
      sameCssValue("width", "round(calc(var(--value) + 1px), 2px)", "round(var(--value) + 1px, 2px)")
    ).toBe(false);
  });
});
