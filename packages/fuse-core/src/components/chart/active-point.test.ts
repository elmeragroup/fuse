import { describe, expect, it } from "vitest";

import * as Point from "./active-point";

describe("a default that the chart resolves at read time", () => {
  const pending = { source: null, defaultPending: true, dismissed: null };

  it("ends the wait when a dismissal clears the first slot with no change of stored source", () => {
    const patch = Point.dismiss({ active: 0, pinned: false });
    expect.assert(patch !== null);
    expect(Point.derive(pending, patch)).toEqual({ source: null, defaultPending: false, dismissed: 0 });
  });

  it("keeps waiting through a series update and an empty dismissal until the source changes", () => {
    expect(Point.dismiss({ active: null, pinned: false })).toBeNull();
    expect(Point.derive(pending, { near: 0 }).defaultPending).toBe(true);
    expect(Point.derive(pending, { source: "pointer" }).defaultPending).toBe(false);
  });

  it("follows a committed default by item only on a polar chart", () => {
    const committed = { source: "default", defaultPending: false } as const;
    expect(Point.defaultApplies(committed, "follow")).toBe(true);
    expect(Point.defaultApplies(committed, "pending")).toBe(false);
  });
});

describe("a dismissed slot", () => {
  const closed = { source: null, dismissed: 0, defaultPending: false, pinned: false };

  it("survives a write of the same index until the keyboard or another slot takes over", () => {
    expect(Point.derive(closed, { active: 0 }).dismissed).toBe(0);
    expect(Point.derive(closed, { active: 1 }).dismissed).toBeNull();
    expect(Point.derive(closed, Point.focus(0, -1))).toEqual({
      source: "keyboard",
      dismissed: null,
      defaultPending: false,
    });
  });

  it("reopens when a press pins it", () => {
    const patch = Point.press({ active: null, pinned: false }, 0, "plot");
    expect.assert(patch !== null);
    expect(Point.derive(closed, patch).dismissed).toBeNull();
  });

  it("ignores a hover on the same slot even when the nearest series changes", () => {
    expect(Point.hover(closed, { slot: 0, near: 1 })).toBeNull();
    expect(Point.hover(closed, { slot: 1, near: 0 })).toEqual({ active: 1, source: "pointer", near: 0 });
  });

  it("ends the dismissal on a tap that moves focus without clearing the point again", () => {
    expect(Point.blur(closed, { tapped: true })).toStrictEqual({ dismissed: null });
  });
});

it("pins an unpinned polar option from the keyboard with the keyboard as its source", () => {
  expect(Point.press({ active: null, pinned: false }, 0, "keyboard")).toStrictEqual({
    active: 0,
    source: "keyboard",
    pinned: true,
  });
});

it("clears an unpinned pointer's point when the pointer is over no slot", () => {
  expect(
    Point.hover({ source: "pointer", pinned: false, dismissed: null }, { slot: null, near: null })
  ).toStrictEqual({ active: null, source: null, near: null });
});

it("clears the previous series on entry at all series and releases keyboard focus without a pin", () => {
  expect(Point.focus(2, -1)).toStrictEqual({ active: 2, source: "keyboard", near: null });
  expect(Point.focus(2, 0)).toStrictEqual({ active: 2, source: "keyboard", near: 0 });
  expect(Point.blur({ source: "keyboard", pinned: false, dismissed: null }, { tapped: false })).toStrictEqual(
    {
      active: null,
      source: null,
      near: null,
      pinned: false,
    }
  );
});

describe("a pinned point", () => {
  const pinned = { active: 0, source: "pointer", dismissed: null, pinned: true } as const;

  it("keeps the series when moving the pin or toggling it, and clears it on a second polar press", () => {
    expect(Point.press(pinned, 1, "plot")).toStrictEqual({ active: 1, source: "pointer", pinned: true });
    expect(Point.togglePin(pinned, 0)).toStrictEqual({ active: 0, source: "keyboard", pinned: false });
    expect(Point.press(pinned, 0, "keyboard")).toStrictEqual({
      active: null,
      source: null,
      near: null,
      pinned: false,
      dismissed: 0,
    });
  });

  it("releases on blur unless a tap moved focus", () => {
    expect(Point.blur(pinned, { tapped: true })).toBeNull();
    expect(Point.blur(pinned, { tapped: false })).toStrictEqual({
      active: null,
      source: null,
      near: null,
      pinned: false,
    });
  });

  it("releases a pin even when the slot has disappeared", () => {
    expect(Point.dismiss({ active: null, pinned: true })).toStrictEqual({
      active: null,
      source: null,
      near: null,
      pinned: false,
      dismissed: null,
    });
  });

  it("ignores hover and pointer exit while pinned and leaves a keyboard point alone after unpinning", () => {
    expect(Point.hover(pinned, { slot: 1, near: null })).toBeNull();
    expect(Point.leave(pinned)).toBeNull();
    expect(
      Point.hover({ source: "keyboard", pinned: false, dismissed: null }, { slot: null, near: null })
    ).toBeNull();
    expect(Point.leave({ source: "pointer", pinned: false })).toStrictEqual({
      active: null,
      source: null,
      near: null,
    });
  });
});
