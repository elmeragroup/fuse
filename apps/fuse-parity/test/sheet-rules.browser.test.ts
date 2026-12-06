import { describe, expect, it } from "vitest";

import { expectSameRules, sheetRules } from "./looks/sheet-rules";

// Unit under test: the looks run's standalone sheet check. Oracle: the cascade, where two equally
// specific rules apply in sheet order within a layer and in layer order across layers, so an element
// with both `p-2` and `p-4` takes the later one or the one in the later layer.

const BOTH = { react: new Set(["p-2", "p-4"]), effect: new Set(["p-2", "p-4"]) };
const IN_ORDER = ".p-2 { padding: 8px; }\n.p-4 { padding: 16px; }";
const SWAPPED = ".p-4 { padding: 16px; }\n.p-2 { padding: 8px; }";

/** The padding an element with both classes takes under `css`. */
function paddingUnder(css: string): string {
  const style = document.createElement("style");
  style.textContent = css;
  const element = document.createElement("div");
  element.className = "p-2 p-4";
  document.head.append(style);
  document.body.append(element);
  const padding = getComputedStyle(element).paddingTop;
  element.remove();
  style.remove();
  return padding;
}

describe("the looks run's sheet check", () => {
  it("fails when two utilities an element carries swap their order between the sheets", () => {
    expect(paddingUnder(IN_ORDER)).not.toBe(paddingUnder(SWAPPED));
    expect(() =>
      expectSameRules("swap", { react: sheetRules(IN_ORDER), effect: sheetRules(SWAPPED) }, BOTH)
    ).toThrow(/classes both carry/u);
  });

  it("passes when the sheets differ only in rules for classes one side lacks", () => {
    const extra = `${IN_ORDER}\n.w-4 { width: 16px; }`;
    expect(() =>
      expectSameRules("extra", { react: sheetRules(IN_ORDER), effect: sheetRules(extra) }, BOTH)
    ).not.toThrow();
  });

  it("fails when a layer statement reverses the precedence of the layers that hold the rules", () => {
    const rules = "@layer base { .p-2 { padding: 8px; } } @layer utilities { .p-4 { padding: 16px; } }";
    const forward = `@layer base, utilities; ${rules}`;
    const reversed = `@layer utilities, base; ${rules}`;
    expect(paddingUnder(forward)).not.toBe(paddingUnder(reversed));
    expect(() =>
      expectSameRules("layers", { react: sheetRules(forward), effect: sheetRules(reversed) }, BOTH)
    ).toThrow(/precedence of the layers/u);
  });

  it("passes when only a layer that holds none of the shared rules moves", () => {
    const rules = "@layer base { .p-2 { padding: 8px; } } @layer utilities { .p-4 { padding: 16px; } }";
    expect(() =>
      expectSameRules(
        "unrelated layer",
        {
          react: sheetRules(`@layer theme, base, utilities; ${rules}`),
          effect: sheetRules(`@layer base, utilities, theme; ${rules}`),
        },
        BOTH
      )
    ).not.toThrow();
  });
});
