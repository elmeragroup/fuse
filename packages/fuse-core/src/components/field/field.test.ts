import { describe, expect, it } from "vitest";

import { fieldVariants } from "./field-variants";

function rootTokens(orientation: "vertical" | "horizontal" | "responsive"): string[] {
  return fieldVariants({ orientation }).root().split(/\s+/).filter(Boolean);
}

describe("fieldVariants orientation", () => {
  it("builds responsive from vertical below the field-group md width and horizontal above it", () => {
    // Unit under test: the hand-written responsive literal. Oracle: the vertical and
    // horizontal outputs. Tailwind cannot build the literal from them, so only this check
    // keeps a change to horizontal from skipping responsive.
    const vertical = rootTokens("vertical");
    // The md row resets each child to its own width, so it leaves out the horizontal sizing beside
    // a message.
    const horizontalSizing = [
      "has-[>:is([data-slot=field-error],[data-slot=field-description])]:has-[>:is([data-slot=input],[data-slot=input-group],[data-slot=textarea],textarea[data-slot=field-control]):where(.w-full)]:*:data-field-heading:flex-initial",
      "has-[>:is([data-slot=field-error],[data-slot=field-description])]:[&>:is([data-slot=input],[data-slot=input-group]:not(:has(>textarea))):where(.w-full)]:flex-[1_1_max-content]",
      "has-[>:is([data-slot=field-error],[data-slot=field-description])]:[&>:is([data-slot=textarea],textarea[data-slot=field-control],[data-slot=input-group]:has(>textarea)):where(.w-full)]:flex-[1_1_12rem]",
    ];
    const horizontal = rootTokens("horizontal").filter((token) => !horizontalSizing.includes(token));
    const verticalOnly = vertical.filter((token) => !horizontal.includes(token));
    const horizontalOnly = horizontal.filter((token) => !vertical.includes(token));
    const shared = vertical.filter((token) => horizontal.includes(token));
    // The md row resets vertical's child stretch through the stretch's own selector, so Tailwind
    // emits the reset after the stretch.
    const mdResets = vertical
      .filter((token) => token.endsWith(":w-full"))
      .map((token) => `@md/field-group:${token.replace(/:w-full$/, ":w-auto")}`);
    const expected = [
      ...shared,
      ...verticalOnly,
      ...horizontalOnly.map((token) => `@md/field-group:${token}`),
      ...mdResets,
    ];
    expect(rootTokens("responsive").toSorted()).toEqual(expected.toSorted());
  });
});
