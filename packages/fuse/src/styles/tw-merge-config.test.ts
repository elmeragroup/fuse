import { extendTailwindMerge } from "tailwind-merge";
// oxlint-disable-next-line no-restricted-imports -- the test builds tailwind-variants' bundled merger with its default font-size conflict cleared
import { createTV } from "tailwind-variants";
import { describe, expect, it } from "vitest";

import { twMergeConfig } from "./tw-merge-config";

// Unit under test: the extension in `twMergeConfig`, which `cn` and `tv` share. Its oracle is the
// control type contract in `control-size-md.ts`. The expected class strings below spell it out.
// Each engine here starts from Tailwind v4's default, where a font size leaves `leading-*` alone,
// so this test fails on any tailwind-merge version if the extension drops the conflict.
// tailwind-variants bundles its own merge engine, so the test checks it too.
const config = { override: { conflictingClassGroups: { "font-size": [] } }, extend: twMergeConfig.extend };

const twMerge = extendTailwindMerge(config);
const tv = createTV({ twMergeConfig: config });

const engines = [
  ["tailwind-merge", (recipe: string, consumer: string) => twMerge(recipe, consumer)],
  ["tailwind-variants", (recipe: string, consumer: string) => tv({ base: recipe })({ class: consumer })],
] as const;

describe.each(engines)("the Fuse merge extension in %s", (_engine, merge) => {
  it("lets a consumer text-sm remove the recipe's size and line height", () => {
    expect(merge("text-(length:--control-text) leading-(--control-leading)", "text-sm")).toBe("text-sm");
  });

  it("keeps a recipe's text-sm beside a later leading-5", () => {
    expect(merge("text-sm", "leading-5")).toBe("text-sm leading-5");
  });
});
