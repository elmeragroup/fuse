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
