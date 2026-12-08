// DataTableFilter's keys that only WebKit sends. Safari ends an input method's composition with an
// Enter whose `isComposing` is false and whose `keyCode` is 229. Unit under test: the add menu's
// value search. Oracle: React Fuse's `DataTableFilter`, whose search leaves that Enter to the input
// method and picks no value, and the browser's own default, which stays.
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";

import { nextFrames } from "../../fuse/test/animation-frames";
import { roleNamed } from "../../fuse/test/role-named.ts";
import "../dist/styles.css";
import { columnFilters, focusIs, mountSuiteOrders, openMenu } from "./data-table-filter-suite-fixture";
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
