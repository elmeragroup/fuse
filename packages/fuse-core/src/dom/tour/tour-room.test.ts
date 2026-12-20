// Unit under test: `tourPopupHasRoom`, the decision that switches a tour step to a shifted side.
// Oracle: the positioner's room on each side, worked by hand: the element's edge less the 12px gap
// and the collision padding, 5px by default and 0 on a side a partial padding leaves out, against
// the popup's height above or below the element and its width beside it.
import { describe, expect, it } from "vitest";

import { tourPopupHasRoom } from "./tour-room";
import type { TourRoomInput } from "./tour-room";

/** #1570's element at `position: fixed; inset: 32px 12px` in a 375 by 667 viewport. */
const FULL = { top: 32, right: 363, bottom: 635, left: 12 };
const PHONE = { width: 375, height: 667 };
/** The popup at 200% text: 343px wide, and its 64px floor when it scrolls. */
const POPUP = { width: 343, height: 64 };

const input = (overrides: Partial<TourRoomInput>): TourRoomInput => ({
  anchor: FULL,
  viewport: PHONE,
  popup: POPUP,
  gap: () => 12,
  padding: undefined,
  ...overrides,
});

describe("tourPopupHasRoom", () => {
  it.each([
    { name: "no side of #1570's element", overrides: {}, expected: false },
    // 150 - 12 - 5 = 133px above, enough for the 64px floor of a popup that scrolls.
    {
      name: "above a tall element with 133px of room",
      overrides: { anchor: { ...FULL, top: 150 } },
      expected: true,
    },
    // 81 - 12 - 5 = 64px below, exactly the popup's height.
    {
      name: "below, where the room equals the height",
      overrides: { anchor: { ...FULL, bottom: 586 } },
      expected: true,
    },
    { name: "below, a pixel short", overrides: { anchor: { ...FULL, bottom: 587 } }, expected: false },
    // 1280 - 400 - 12 - 5 = 863px to the right, past the 343px width, though no row fits above or below.
    {
      name: "to the right in a wide viewport",
      overrides: { viewport: { width: 1280, height: 667 }, anchor: { ...FULL, right: 400 } },
      expected: true,
    },
    // A partial padding leaves the other sides at 0: 76 - 12 = 64px below, where 5px of padding would leave 59px.
    {
      name: "below once a partial padding leaves the bottom out",
      overrides: { anchor: { ...FULL, bottom: 591 }, padding: { top: 64 } },
      expected: true,
    },
    // 100 - 12 - 40 = 48px above, short of 64px.
    {
      name: "above a padding that takes the room",
      overrides: { anchor: { ...FULL, top: 100 }, padding: { top: 40, bottom: 40, left: 40, right: 40 } },
      expected: false,
    },
  ])("finds room $name: $expected", ({ overrides, expected }) => {
    expect(tourPopupHasRoom(input(overrides))).toBe(expected);
  });
});
