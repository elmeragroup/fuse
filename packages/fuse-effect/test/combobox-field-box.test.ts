import { describe, expect, it } from "vitest";

import { inputGroupRootVariants } from "@elmeragroup/fuse-core/components/input-group/input-group-variants";

import { THROUGH_FORM_SPAN } from "../src/internal/combobox-field-box";

// Unit under test: the field box's literal classes that read its control through the kit's form
// span. Oracle: InputGroup's recipe in core, whose direct-child classes each must appear with
// `>span` in front of the control, so a change to the recipe that the list misses fails here.

/** The recipe's classes that read the group's control or its input as a direct child. */
const directChildClasses = (size: "sm" | "default"): ReadonlyArray<string> =>
  inputGroupRootVariants({ size })
    .split(" ")
    .filter((token) => token.includes(">[data-focus-ring-control]") || token.includes("[&>input]"));

describe("the combobox field box through the kit's form span", () => {
  it.each(["default", "sm"] as const)("mirrors every direct-child class of the %s recipe", (size) => {
    const expected = directChildClasses(size).map((token) =>
      token
        .replace(">[data-focus-ring-control]", ">span>[data-focus-ring-control]")
        .replace("[&>input]", "[&>span>input]")
    );
    expect(expected.length).toBeGreaterThan(0);
    expect(THROUGH_FORM_SPAN.split(" ").sort()).toEqual([...expected].sort());
  });
});
