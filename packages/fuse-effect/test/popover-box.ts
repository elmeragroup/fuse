import { expect } from "vitest";

/**
 * Expects `positioner`, an open manual popover, to have none of the box the browser gives a
 * popover: a border, a canvas background and `overflow: auto`, which would clip an arrow. The
 * expectations are the reset values, written out by hand.
 *
 * @param positioner - The overlay's positioner.
 */
export function expectPopoverBoxReset(positioner: Element): void {
  expect(positioner.matches(":popover-open"), "the positioner is an open popover").toBe(true);
  const style = getComputedStyle(positioner);
  expect(
    [style.borderTopWidth, style.borderRightWidth, style.borderBottomWidth, style.borderLeftWidth],
    "the positioner's border"
  ).toEqual(["0px", "0px", "0px", "0px"]);
  expect(style.backgroundColor, "the positioner's background").toBe("rgba(0, 0, 0, 0)");
  expect(style.overflow, "the positioner's overflow").toBe("visible");
}
