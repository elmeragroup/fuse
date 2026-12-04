import { describe, expect, it } from "vitest";

import { comboboxChipsVariants } from "@elmeragroup/fuse-core/components/combobox/combobox-variants";
import { inputGroupRootVariants } from "@elmeragroup/fuse-core/components/input-group/input-group-variants";

import {
  ADDON_PADDING_THROUGH_FORM_SPAN,
  STATES_THROUGH_FORM_SPAN,
} from "../src/internal/combobox-field-box";

// Unit under test: the literal classes that read a combobox input through the kit's form span.
// Oracles: InputGroup's recipe and the chips box's recipe in core. Each of a recipe's direct-child
// classes must appear with `>span` in front of the control, so a change to either recipe that the
// lists miss fails here.

/** The recipe's classes that read the box's control or its input as a direct child. */
const directChildClasses = (classes: string): ReadonlyArray<string> =>
  classes
    .split(" ")
    .filter((token) => token.includes(">[data-focus-ring-control]") || token.includes("[&>input]"))
    .map((token) =>
      token
        .replace(">[data-focus-ring-control]", ">span>[data-focus-ring-control]")
        .replace("[&>input]", "[&>span>input]")
    )
    .sort();

const tokens = (...lists: ReadonlyArray<string>) => lists.flatMap((list) => list.split(" ")).sort();

describe("the combobox boxes through the kit's form span", () => {
  it.each(["default", "sm"] as const)(
    "mirror every direct-child class of the %s InputGroup recipe",
    (size) => {
      const expected = directChildClasses(inputGroupRootVariants({ size }));
      expect(expected.length).toBeGreaterThan(0);
      expect(tokens(STATES_THROUGH_FORM_SPAN, ADDON_PADDING_THROUGH_FORM_SPAN)).toEqual(expected);
    }
  );

  it.each(["default", "sm"] as const)("mirror every direct-child class of the %s chips recipe", (size) => {
    const expected = directChildClasses(comboboxChipsVariants({ size }).chips());
    expect(expected.length).toBeGreaterThan(0);
    expect(tokens(STATES_THROUGH_FORM_SPAN)).toEqual(expected);
  });
});
