// DataTableFilter's keys that only WebKit sends. Safari ends an input method's composition with an
// Enter whose `isComposing` is false and whose `keyCode` is 229. Unit under test: the add menu's
// value search. Oracle: React Fuse's `DataTableFilter`, whose search leaves that Enter to the input
// method and picks no value, and the browser's own default, which stays.
import { describe, expect, it, vi } from "vitest";
import { commands, userEvent } from "vitest/browser";

import { nextFrames, pendingTimeout, pollFrames, useFakeTimeouts } from "../../fuse/test/animation-frames";
import { hoverHeld } from "../../fuse/test/clock-neutral-input";
import { finishMotion } from "../../fuse/test/document-motion";
import { whilePointerPressed } from "../../fuse/test/pointer-press";
import { roleNamed } from "../../fuse/test/role-named.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import {
  columnFilters,
  focusIs,
  htmlElement,
  menuOpen,
  mountSuiteOrders,
  openMenu,
  settleOpen,
  visibleOrders,
} from "./data-table-filter-suite-fixture";
import "./mount";

/** Safari's keydown for the Enter that confirms an input method's text. */
const compositionEnd = () => {
  const event = new KeyboardEvent("keydown", {
    key: "Enter",
    bubbles: true,
    cancelable: true,
    composed: true,
  });
  // Set on the event itself, so the value does not depend on how an engine reads the init dictionary.
  Object.defineProperty(event, "keyCode", { value: 229 });
  return event;
};

describe("DataTableFilter input method keys", () => {
  it("leaves the Enter that ends a composition in a value search to the input method", async () => {
    mountSuiteOrders();
    await openMenu();
    await userEvent.click(roleNamed("menuitem", "Status"));
    await expect.poll(() => focusIs("searchbox", "Search Status")).toBe(true);
    await userEvent.keyboard("Pa");
    const search = roleNamed("searchbox", "Search Status");
    const paid = roleNamed("menuitemcheckbox", "Paid");
    await expect.poll(() => search.getAttribute("aria-activedescendant")).toBe(paid.id);
    const enter = compositionEnd();
    expect([enter.key, enter.keyCode, enter.isComposing]).toEqual(["Enter", 229, false]);
    expect(search.dispatchEvent(enter)).toBe(true);
    await nextFrames(2);
    expect(columnFilters()).toEqual([]);
    expect(paid.getAttribute("aria-checked")).toBe("false");
  });
});

// A click can arrive without a hover opening the submenu. Leave the mouse on the field while
// Escape closes its submenu, then press and release without moving it.
const leaveMouseOnStatus = async () => {
  mountSuiteOrders();
  await openMenu();
  const status = roleNamed("menuitem", "Status");
  await userEvent.hover(status);
  await expect.poll(() => focusIs("searchbox", "Search Status")).toBe(true);
  await userEvent.keyboard("{Escape}");
  await expect.poll(() => focusIs("searchbox", "Search fields")).toBe(true);
  expect(status.getAttribute("aria-expanded")).toBe("false");
  return status;
};

it("opens a field on a direct click without a fresh hover", async () => {
  const status = await leaveMouseOnStatus();
  await commands.pointerDown();
  await commands.pointerUp();
  await expect.poll(() => status.getAttribute("aria-expanded")).toBe("true");
  await settleOpen();
  await userEvent.click(roleNamed("menuitemcheckbox", "Paid"));
  await expect.poll(visibleOrders).toBe("1 3");
});

// The kit opens a hovered submenu after 100 ms. Hold the mouse button across that deadline.
it("keeps the original hover deadline when the mouse presses a field", async () => {
  mountSuiteOrders();
  await openMenu();
  await finishMotion();
  const status = roleNamed("menuitem", "Status");
  useFakeTimeouts();
  await hoverHeld(status);
  await pendingTimeout();
  await vi.advanceTimersByTimeAsync(60);
  await whilePointerPressed(async () => {
    await vi.advanceTimersByTimeAsync(60);
    await pollFrames(() => status.getAttribute("aria-expanded"), "true");
  });
});

it.each([
  ["Escape", "Filter"],
  ["Tab", "After the bar"],
] as const)("leaves Filter closed after %s during a pending submenu open", async (key, name) => {
  const status = await leaveMouseOnStatus();
  await finishMotion();
  const trigger = roleNamed("button", "Filter");
  const dialog = roleNamed("dialog", "Add filter");
  const popup = htmlElement(dialog.closest("[data-menu-popup]"), "the add menu's popup");
  // The kit waits for the popup's own finite animations. Keep the row mounted through
  // the hover deadline even if the keyboard command outlasts the CSS exit.
  const hold = popup.animate([{ opacity: 1 }, { opacity: 0.99 }], { duration: 1000 });
  hold.pause();
  useFakeTimeouts();
  await commands.pointerDown();
  await commands.pointerUp();
  await pendingTimeout();
  await userEvent.keyboard(`{${key}}`);
  await pollFrames(() => trigger.getAttribute("aria-expanded"), "false");
  await vi.advanceTimersByTimeAsync(100);
  expect(status.isConnected).toBe(true);
  expect(status.getAttribute("aria-expanded")).toBe("false");
  hold.finish();
  await finishMotion();
  // Finishing the animations lets the kit send FinishedTransition. Its render removes the popup.
  await pollFrames(() => dialog.isConnected, false);
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  expect(menuOpen()).toBe(false);
  expect(focusIs("button", name)).toBe(true);
});
