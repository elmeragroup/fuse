import { extendTailwindMerge } from "tailwind-merge";
import { describe, expect, it } from "vitest";

import { twMergeConfig } from "./tw-merge-config";

// Unit under test: the extension in `twMergeConfig`, behind the merge `cn` and `tv` share. Its oracle
// is the control type contract in `control-size-md.ts`. The expected class strings below spell it
// out. The engine here starts from Tailwind v4's default, where a font size leaves `leading-*`
// alone, so this test fails on any tailwind-merge version if the extension drops the conflict.
const twMerge = extendTailwindMerge({
  override: { conflictingClassGroups: { "font-size": [] } },
  extend: twMergeConfig.extend,
});

describe("the Fuse merge extension", () => {
  it("lets a consumer text-sm remove the recipe's size and line height", () => {
    expect(twMerge("text-(length:--control-text) leading-(--control-leading)", "text-sm")).toBe("text-sm");
  });

  it("keeps a recipe's text-sm beside a later leading-5", () => {
    expect(twMerge("text-sm", "leading-5")).toBe("text-sm leading-5");
  });
});

// Oracle: the `h-button` and `whitespace-button` comments in fuse.css. A consumer's height, `size-*`
// or white space replaces Button's line-mode utility.
describe("Button's line-mode utilities", () => {
  it.each([
    ["h-button", "h-6", "h-6"],
    ["h-button", "size-6", "size-6"],
    ["whitespace-button", "whitespace-normal", "whitespace-normal"],
  ])("merges %s with a consumer %s into %s", (recipe, consumer, merged) => {
    expect(twMerge(recipe, consumer)).toBe(merged);
  });
});
