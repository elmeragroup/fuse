import { describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { nextFrames, pollFrames } from "../../fuse/test/animation-frames";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { finishMotion } from "../../fuse/test/document-motion.ts";
import { expectWholeOnFirstLine } from "../../fuse/test/first-line.ts";
import { roleNamed } from "../../fuse/test/role-named.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Calendar } from "../src/calendar";
import * as DataTableFilter from "../src/data-table-filter";
import {
  CalendarBlank,
  Circle,
  CurrencyCircleDollar,
  ListChecks,
  Money,
  Package,
  Receipt,
  User,
} from "../src/icons";
import { RangeCalendar } from "../src/range-calendar";
import { filterDemos } from "./data-table-filter-fixture";
import {
  active,
  chipValue,
  columnFilters,
  CUSTOMER_NORD,
  dropPaidFromCode,
  editFromCode,
  focusIs,
  htmlElement,
  menuOpen,
  mountSuiteOrders,
  openMenu,
  popoverOpen,
  reverseStatusFromCode,
  settleOpen,
  STATUS_DRAFT,
  STATUS_PAID,
  STATUS_THREE,
  switchLocaleFromCode,
  tapCenter,
  visibleOrders,
} from "./data-table-filter-suite-fixture";
import "./mount";

/**
 * Presses Tab while focus stays on `input` with the menu open, up to eight times, and returns how
 * many stops focus took there, the first included.
 */
const tabsWithin = async (input: Element) => {
  let stops = 1;
  for (; stops <= 8; stops += 1) {
    expect(menuOpen()).toBe(true);
    await userEvent.keyboard("{Tab}");
    await nextFrames(2);
    if (active() !== input) return stops;
  }
  return stops;
};

const { mountFilterDemo } = filterDemos({
  DataTableFilter,
  Calendar,
  RangeCalendar,
  icons: { CalendarBlank, Circle, CurrencyCircleDollar, ListChecks, Money, Package, Receipt, User },
});

// Ports of React Fuse's `data-table-filter.browser.test.tsx`, `-values-footer` and `-editors`
// suites, on the same six orders and fields: each test's expectations are React Fuse's for the same
// presses and keys, except where DataTableFilter's compatibility record says otherwise.

describe("DataTableFilter add menu", () => {
  it("keeps the search input, its focus and its selection when the locale renames it", async () => {
    mountSuiteOrders();
    await openMenu();
    const search = page.getByRole("searchbox", { name: "Search fields" }).element();
    if (!(search instanceof HTMLInputElement)) throw new Error("expected the field search input");
    await userEvent.keyboard("stat");
    search.setSelectionRange(1, 3);

    switchLocaleFromCode();
    await expect.poll(() => search.getAttribute("aria-label")).not.toBe("Search fields");
    expect({
      connected: search.isConnected,
      focused: active() === search,
      selection: [search.selectionStart, search.selectionEnd],
    }).toEqual({ connected: true, focused: true, selection: [1, 3] });
  });

  it("opens a dialog of field rows in config order, and ticks values live with the menu open", async () => {
    mountSuiteOrders();
    await openMenu();
    const button = roleNamed("button", "Filter");
    expect(button.getAttribute("aria-haspopup")).toBe("dialog");
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(
      page
        .getByRole("menuitem")
        .elements()
        .map((row) => row.textContent)
    ).toEqual(["Status", "Tags", "Customer", "Amount", "Created"]);
    expect(roleNamed("menuitem", "Status").getAttribute("aria-haspopup")).toBe("dialog");

    await userEvent.click(roleNamed("menuitem", "Status"));
    await expect.poll(() => popoverOpen("Status")).toBe(true);
    await settleOpen();
    await userEvent.click(page.getByRole("menuitemcheckbox", { name: "Paid" }));
    await expect.poll(visibleOrders).toBe("1 3");
    expect(roleNamed("menuitemcheckbox", "Paid").getAttribute("aria-checked")).toBe("true");
    expect(menuOpen()).toBe(true);
  });

  it("applies a date preset and closes the menu with focus on the Trigger", async () => {
    vi.setSystemTime(new Date("2026-10-12T12:00:00Z"));
    onTestFinished(() => {
      vi.useRealTimers();
    });
    mountSuiteOrders();
    await openMenu();
    await userEvent.click(roleNamed("menuitem", "Created"));
    await userEvent.click(page.getByRole("button", { name: "Last 30 days" }));
    // The menu's dialog stays until its exit ends, some frames after the press or key, so each
    // close waits on frames.
    await pollFrames(menuOpen, false);
    await expect.poll(() => focusIs("button", "Filter")).toBe(true);
    // The 30 days through 2026-10-12, written out.
    expect(columnFilters()).toEqual([
      { id: "created", value: { kind: "date", operator: "isBetween", values: ["2026-09-13", "2026-10-12"] } },
    ]);
  });

  it("highlights a value submenu's first value when ArrowRight opens it, so Enter ticks that value", async () => {
    mountSuiteOrders();
    await openMenu();
    await userEvent.keyboard("Sta");
    await expect
      .element(page.getByRole("menuitem", { name: "Status", exact: true }))
      .toHaveAttribute("data-highlighted");
    await userEvent.keyboard("{ArrowRight}");
    await expect.element(page.getByRole("searchbox", { name: "Search Status" })).toHaveFocus();
    const draft = roleNamed("menuitemcheckbox", "Draft");
    expect(page.getByRole("menuitemcheckbox").elements()[0]).toBe(draft);
    await expect.poll(() => draft.hasAttribute("data-highlighted")).toBe(true);
    await userEvent.keyboard("{Enter}");
    await expect.poll(() => draft.getAttribute("aria-checked")).toBe("true");
    expect(columnFilters()).toEqual([
      { id: "status", value: { kind: "option", operator: "is", values: ["draft"] } },
    ]);
  });

  it("keeps ArrowRight, Home and End in the search when a pointer open highlights nothing", async () => {
    mountSuiteOrders();
    await openMenu();
    for (const key of ["{ArrowRight}", "{Home}", "{End}"]) {
      await userEvent.keyboard(key);
      expect(active(), key).toBe(roleNamed("searchbox", "Search fields"));
      expect(menuOpen(), key).toBe(true);
    }
  });

  it("closes on Tab past the bar and on Shift+Tab back to the Trigger", async () => {
    mountSuiteOrders();
    await openMenu();
    await userEvent.keyboard("{Tab}");
    await pollFrames(menuOpen, false);
    await expect.poll(() => focusIs("button", "After the bar")).toBe(true);
    await openMenu();
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    await pollFrames(menuOpen, false);
    await expect.poll(() => focusIs("button", "Filter")).toBe(true);
  });

  it("moves Tab between a drilled editor's controls, and closes the menu past its last", async () => {
    mountSuiteOrders();
    await openMenu();
    await userEvent.click(roleNamed("menuitem", "Created"));
    await expect.poll(() => focusIs("button", "Today")).toBe(true);
    await userEvent.keyboard("{Tab}");
    await expect.poll(active).toBe(page.getByLabelText("From", { exact: true }).element());
    expect(menuOpen()).toBe(true);
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    await expect.poll(() => focusIs("button", "Today")).toBe(true);
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    await expect.poll(() => focusIs("combobox", "Created operator")).toBe(true);
    expect(menuOpen()).toBe(true);
    // The text editor's input is its last control, so Tab from it leaves the menu.
    await userEvent.click(roleNamed("button", "Back to fields"));
    await userEvent.click(roleNamed("menuitem", "Customer"));
    await expect.poll(() => focusIs("textbox", "Customer")).toBe(true);
    await userEvent.keyboard("{Tab}");
    await pollFrames(menuOpen, false);
  });

  it("walks Tab through each segment of a drilled date editor's inputs, and closes the menu past the last", async () => {
    mountSuiteOrders();
    await openMenu();
    await userEvent.click(roleNamed("menuitem", "Created"));
    await expect.poll(() => focusIs("button", "Today")).toBe(true);
    // React Fuse's popup keeps Tab in an input through its date segments, and then moves on.
    for (const label of ["From", "To"]) {
      const input = page.getByLabelText(label, { exact: true }).element();
      await userEvent.keyboard("{Tab}");
      await expect.poll(active).toBe(input);
      expect(await tabsWithin(input)).toBeGreaterThan(1);
    }
    await pollFrames(menuOpen, false);
    await expect.poll(() => focusIs("button", "After the bar")).toBe(true);
  });

  it.each(["Customer", "Created"])(
    "closes the menu on Tab past %s's last control where no control follows the filter",
    async (field) => {
      mountFilterDemo("default");
      await openMenu();
      await userEvent.click(roleNamed("menuitem", field));
      await expect.poll(() => page.getByRole("group", { name: field }).query()).not.toBeNull();
      if (field === "Created") {
        await userEvent.keyboard("{Tab}");
        await tabsWithin(page.getByLabelText("From", { exact: true }).element());
        await tabsWithin(page.getByLabelText("To", { exact: true }).element());
      } else {
        await expect.poll(() => focusIs("textbox", field)).toBe(true);
        await userEvent.keyboard("{Tab}");
      }
      await pollFrames(menuOpen, false);
    }
  );

  it("moves Tab from a preset to the app's own editable date control, with the menu open", async () => {
    mountSuiteOrders({ customDate: true });
    await openMenu();
    await userEvent.click(roleNamed("menuitem", "Created"));
    await expect.poll(() => focusIs("button", "Today")).toBe(true);
    await userEvent.keyboard("{Tab}");
    await expect.poll(() => focusIs("textbox", "Custom range")).toBe(true);
    expect(menuOpen()).toBe(true);
  });

  it("runs the app's own Tab handler in a drilled editor, which keeps focus where it cancels the key", async () => {
    mountSuiteOrders({ customDate: true });
    await openMenu();
    await userEvent.click(roleNamed("menuitem", "Created"));
    await expect.poll(() => focusIs("button", "Today")).toBe(true);
    await userEvent.keyboard("{Tab}");
    await expect.poll(() => focusIs("textbox", "Custom range")).toBe(true);
    await userEvent.keyboard("{Tab}");
    await expect.element(page.getByRole("status", { name: "Held Tabs" })).toHaveTextContent("1");
    await nextFrames(2);
    expect(focusIs("textbox", "Custom range")).toBe(true);
    expect(menuOpen()).toBe(true);
    // Its handler leaves Shift+Tab alone, so focus goes back to the preset.
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    await expect.poll(() => focusIs("button", "Today")).toBe(true);
    expect(menuOpen()).toBe(true);
  });

  it.each([
    ["{Shift>}{Tab}{/Shift}", "combobox", "Created operator"],
    ["{Tab}", "button", "Today"],
  ] as const)(
    "leaves %s in a drilled editor's open operator list to the list, which closes and focuses %s %s",
    async (key, role, name) => {
      mountSuiteOrders();
      await openMenu();
      await userEvent.click(roleNamed("menuitem", "Created"));
      await expect.poll(() => focusIs("button", "Today")).toBe(true);
      await userEvent.click(roleNamed("combobox", "Created operator"));
      await expect.poll(() => page.getByRole("listbox").query()).not.toBeNull();
      await userEvent.keyboard(key);
      await expect.poll(() => focusIs(role, name)).toBe(true);
      await expect.poll(() => page.getByRole("listbox").query()).toBeNull();
      expect(menuOpen()).toBe(true);
      expect(focusIs(role, name)).toBe(true);
    }
  );

  it("opens the menu and a value submenu on a tap without focusing a search, until a tap on it", async () => {
    mountSuiteOrders();
    await tapCenter(roleNamed("button", "Filter"));
    await expect.poll(menuOpen).toBe(true);
    await settleOpen();
    // React Fuse's tapped menu leaves focus on the Trigger, so the on-screen keyboard stays down.
    expect(focusIs("button", "Filter")).toBe(true);
    await tapCenter(roleNamed("menuitem", "Status"));
    await expect.poll(() => popoverOpen("Status")).toBe(true);
    await settleOpen();
    expect(focusIs("searchbox", "Search Status")).toBe(false);
    expect(focusIs("searchbox", "Search fields")).toBe(false);
    // A tapped tick keeps the keyboard down too.
    await tapCenter(roleNamed("menuitemcheckbox", "Paid"));
    await expect.poll(columnFilters).toEqual(STATUS_PAID);
    await finishMotion();
    expect(popoverOpen("Status")).toBe(true);
    expect(focusIs("searchbox", "Search Status")).toBe(false);
    expect(focusIs("searchbox", "Search fields")).toBe(false);
    await tapCenter(roleNamed("searchbox", "Search Status"));
    await expect.poll(() => focusIs("searchbox", "Search Status")).toBe(true);
  });

  it("routes a pick to its own field when field ids hold a colon", async () => {
    mountSuiteOrders({ fields: "colons" });
    await openMenu();
    await userEvent.keyboard("Pai");
    await userEvent.click(roleNamed("menuitemcheckbox", "Order status Paid"));
    await expect
      .poll(columnFilters)
      .toEqual([{ id: "order:status", value: { kind: "option", operator: "is", values: ["paid"] } }]);
    await userEvent.clear(roleNamed("searchbox", "Search fields"));
    await userEvent.click(roleNamed("menuitem", "Meta customer"));
    await expect.poll(() => focusIs("textbox", "Meta customer")).toBe(true);
  });

  it("submits no surrounding form on Enter with no match in the field search or a value search", async () => {
    mountSuiteOrders({ form: true });
    await openMenu();
    await userEvent.keyboard("zzz{Enter}");
    expect(roleNamed("status", "Submits").textContent).toBe("0");
    expect(menuOpen()).toBe(true);
    await userEvent.clear(roleNamed("searchbox", "Search fields"));
    await userEvent.click(roleNamed("menuitem", "Status"));
    await expect.poll(() => focusIs("searchbox", "Search Status")).toBe(true);
    await userEvent.keyboard("zzz{Enter}");
    expect(roleNamed("status", "Submits").textContent).toBe("0");
    expect(popoverOpen("Status")).toBe(true);
  });

  it("picks the first quick-search match on Enter, which the typed text brings in", async () => {
    mountSuiteOrders();
    await openMenu();
    // Quick search shows Status › Paid from two typed characters on.
    await userEvent.keyboard("Pa");
    await expect.poll(() => page.getByRole("group", { name: "Values" }).query()).not.toBeNull();
    await userEvent.keyboard("{Enter}");
    await expect.poll(columnFilters).toEqual(STATUS_PAID);
  });

  it("says a field has a filter and opens its submenu with the chip's values checked and pinned", async () => {
    mountSuiteOrders({ initial: STATUS_PAID });
    await openMenu();
    expect(roleNamed("menuitem", "Status").getAttribute("aria-description")).toBe("Has a filter");
    expect(roleNamed("menuitem", "Tags").hasAttribute("aria-description")).toBe(false);
    await userEvent.click(roleNamed("menuitem", "Status"));
    await expect.poll(() => page.getByRole("menuitemcheckbox").elements().length).toBe(5);
    expect(
      page
        .getByRole("menuitemcheckbox")
        .elements()
        .map((row) => row.textContent)
    ).toEqual(["Paid2", "Draft1", "Pending2", "Overdue1", "Canceled0"]);
    expect(roleNamed("menuitemcheckbox", "Paid").getAttribute("aria-checked")).toBe("true");
    expect(page.getByRole("separator").elements()).toHaveLength(1);
  });

  it("shows a long field name and value label whole in the menu and the option editor, with the icon, dot, caret, check and count on its first line", async () => {
    mountSuiteOrders({ fields: "longLabels", initial: STATUS_PAID });
    await openMenu();
    const field = roleNamed("menuitem", "Customer segment (enterprise onboarding cohort) 5");
    // The parts hidden from assistive technology, in the row's order. A check or an icon is
    // measured by the glyph it paints.
    const [fieldIcon, dot, caret] = field.querySelectorAll(":scope > [aria-hidden]");
    expectWholeOnFirstLine(field, [fieldIcon?.querySelector("svg"), dot, caret]);
    await userEvent.click(field);
    const value = "Vestland fylkeskommune – samferdselsavdelingen, kostnadssted 4010";
    await expect.poll(() => page.getByRole("menuitemcheckbox", { name: value }).query()).not.toBeNull();
    await settleOpen();
    const row = roleNamed("menuitemcheckbox", value);
    const [check, valueIcon, count] = row.querySelectorAll(":scope > [aria-hidden]");
    expectWholeOnFirstLine(row, [check?.querySelector("svg"), valueIcon?.querySelector("svg"), count]);
    await userEvent.keyboard("{Escape}");
    // An Escape that comes before the first one's render goes back a step again, so the second
    // waits for focus to reach the field search.
    await expect.poll(() => focusIs("searchbox", "Search fields")).toBe(true);
    await userEvent.keyboard("{Escape}");
    await pollFrames(menuOpen, false);
    await userEvent.click(chipValue("Customer segment (enterprise onboarding cohort) 5"));
    await expect.poll(() => page.getByRole("option", { name: value }).query()).not.toBeNull();
    await settleOpen();
    const option = roleNamed("option", value);
    const [optionIcon, optionCount, selected] = option.querySelectorAll(":scope > [aria-hidden]");
    expectWholeOnFirstLine(option, [
      optionIcon?.querySelector("svg"),
      optionCount,
      selected?.querySelector("svg"),
    ]);
  });

  it("keeps a value submenu open on an input method's Backspace in its empty search", async () => {
    mountSuiteOrders();
    await openMenu();
    await userEvent.click(roleNamed("menuitem", "Status"));
    await expect.poll(() => popoverOpen("Status")).toBe(true);
    const search = roleNamed("searchbox", "Search Status");
    if (!(search instanceof HTMLInputElement)) throw new Error("expected the Status search input");
    search.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Backspace", isComposing: true, bubbles: true, cancelable: true })
    );
    // The view takes the next key after that one, so once the search shows it, the Backspace has
    // had its turn.
    await userEvent.keyboard("p");
    await expect.poll(() => search.value).toBe("p");
    expect(popoverOpen("Status")).toBe(true);
  });

  it("drills into a text field in place, and goes back to the list with the search kept on Escape, Backspace and Back", async () => {
    mountSuiteOrders();
    await openMenu();
    await userEvent.keyboard("cus");
    await userEvent.click(roleNamed("menuitem", "Customer"));
    await expect.poll(() => focusIs("textbox", "Customer")).toBe(true);
    expect(page.getByRole("group", { name: "Customer" }).query()).not.toBeNull();

    await userEvent.keyboard("{Escape}");
    await expect.poll(() => focusIs("searchbox", "Search fields")).toBe(true);
    expect(roleNamed("searchbox", "Search fields")).toHaveProperty("value", "cus");
    expect(menuOpen()).toBe(true);

    await userEvent.click(roleNamed("menuitem", "Customer"));
    await expect.poll(() => focusIs("textbox", "Customer")).toBe(true);
    await userEvent.keyboard("{Backspace}");
    await expect.poll(() => focusIs("searchbox", "Search fields")).toBe(true);

    await userEvent.click(roleNamed("menuitem", "Customer"));
    await userEvent.click(roleNamed("button", "Back to fields"));
    await expect.poll(() => focusIs("searchbox", "Search fields")).toBe(true);
    expect(menuOpen()).toBe(true);
  });

  it("applies a drilled text field's value as it is typed, and the chip appears under the open menu", async () => {
    mountSuiteOrders();
    await openMenu();
    await userEvent.click(roleNamed("menuitem", "Customer"));
    await userEvent.fill(roleNamed("textbox", "Customer"), "nord");
    await expect.poll(visibleOrders).toBe("4 5");
    expect(menuOpen()).toBe(true);
    expect(page.getByRole("group", { name: "Customer filter" }).query()).not.toBeNull();
  });
});

/** The add menu's popup size on one sampled frame. */
type Size = { readonly width: number; readonly height: number };

const sizeOf = (element: Element): Size => {
  const { width, height } = element.getBoundingClientRect();
  return { width, height };
};

/** The step morph's transitions on the popup, the width's and the height's. */
const morphTransitions = (popup: HTMLElement) =>
  popup
    .getAnimations()
    .filter(
      (animation) =>
        animation instanceof CSSTransition &&
        (animation.transitionProperty === "width" || animation.transitionProperty === "height")
    );

/**
 * Samples the popup's size on every animation frame until its step is `step` and the morph has
 * ended, with no morph transition running and no size pinned. Each morph transition plays at a
 * tenth of its rate from the moment the morph starts it, so a loaded worker still paints frames
 * inside it. The duration and easing stay the popup's own.
 */
const sampleStepMorph = (popup: HTMLElement, step: string) =>
  new Promise<ReadonlyArray<Size>>((resolve) => {
    const frames: Array<Size> = [];
    const slow = new MutationObserver(() => {
      for (const transition of morphTransitions(popup)) transition.playbackRate = 0.1;
    });
    slow.observe(popup, { attributes: true, attributeFilter: ["style"] });
    const sample = () => {
      frames.push(sizeOf(popup));
      const ended =
        popup.getAttribute("data-step") === step &&
        morphTransitions(popup).length === 0 &&
        popup.style.width === "" &&
        popup.style.height === "";
      if (ended || frames.length >= 600) {
        slow.disconnect();
        resolve(frames);
      } else {
        requestAnimationFrame(sample);
      }
    };
    requestAnimationFrame(sample);
  });

describe("DataTableFilter add menu step morph", () => {
  // The date editor stands its presets beside the app's calendar from a 40rem viewport up, which
  // makes it wider than the field list as well as taller.
  it("grows the popup's width and height together from the field list to the date editor, never past the editor", async () => {
    await page.viewport(1024, 896);
    onTestFinished(async () => {
      await page.viewport(414, 896);
    });
    mountFilterDemo("calendar");
    await openMenu();
    const popup = htmlElement(
      document.querySelector('[data-slot="data-table-filter-content"]'),
      "the add menu's popup"
    );
    const transitioned = getComputedStyle(popup).transitionProperty.split(", ");
    expect(transitioned).toEqual(expect.arrayContaining(["width", "height"]));
    const fieldList = sizeOf(popup);

    const sampled = sampleStepMorph(popup, "editor");
    await userEvent.click(roleNamed("menuitem", "Created"));
    const frames = await sampled;
    await finishMotion();
    const editor = sizeOf(popup);

    expect(editor.width).toBeGreaterThan(fieldList.width + 1);
    expect(editor.height).toBeGreaterThan(fieldList.height + 1);
    const between = (value: number, from: number, to: number) => value > from + 0.5 && value < to - 0.5;
    expect(frames.some(({ width }) => between(width, fieldList.width, editor.width))).toBe(true);
    expect(frames.some(({ height }) => between(height, fieldList.height, editor.height))).toBe(true);
    expect(Math.max(...frames.map(({ height }) => height))).toBeLessThanOrEqual(editor.height + 1);
    const last = frames.at(-1);
    expect(last?.width).toBeCloseTo(editor.width, 0);
    expect(last?.height).toBeCloseTo(editor.height, 0);
  });
});

describe("DataTableFilter facets", () => {
  it("shows the server's counts for a field that has them, and the client's for the rest", async () => {
    mountSuiteOrders({ serverFacets: true });
    await openMenu();
    await userEvent.click(roleNamed("menuitem", "Status"));
    await expect.poll(() => page.getByRole("menuitemcheckbox").elements().length).toBe(5);
    expect(
      page
        .getByRole("menuitemcheckbox")
        .elements()
        .map((row) => row.textContent)
    ).toEqual(["Draft0", "Pending4", "Paid9", "Overdue0", "Canceled0"]);
    await userEvent.keyboard("{Escape}");
    await userEvent.click(roleNamed("menuitem", "Tags"));
    await expect.poll(() => page.getByRole("menuitemcheckbox").elements().length).toBe(3);
    // Orders 1, 3 and 6 are priority, 2 and 3 export, and 5 manual review.
    expect(
      page
        .getByRole("menuitemcheckbox")
        .elements()
        .map((row) => row.textContent)
    ).toEqual(["Priority3", "Export2", "Manual review1"]);
  });

  it("keeps an open list's order when its counts change, and shows the new counts", async () => {
    mountSuiteOrders({ fields: "byCount" });
    await openMenu();
    await userEvent.click(roleNamed("menuitem", "Status"));
    await expect.poll(() => page.getByRole("menuitemcheckbox").elements().length).toBe(5);
    const texts = () =>
      page
        .getByRole("menuitemcheckbox")
        .elements()
        .map((row) => row.textContent);
    // By count, equal counts in config order.
    expect(texts()).toEqual(["Pending2", "Paid2", "Draft1", "Overdue1", "Canceled0"]);
    dropPaidFromCode();
    await expect.poll(texts).toEqual(["Pending2", "Paid0", "Draft1", "Overdue1", "Canceled0"]);
  });

  it("keeps an open list's picked values in their place when the app sends its options in another order", async () => {
    mountSuiteOrders({
      initial: [{ id: "status", value: { kind: "option", operator: "isAnyOf", values: ["paid", "draft"] } }],
    });
    await openMenu();
    await userEvent.click(roleNamed("menuitem", "Status"));
    await expect.poll(() => page.getByRole("menuitemcheckbox").elements().length).toBe(5);
    const texts = () =>
      page
        .getByRole("menuitemcheckbox")
        .elements()
        .map((row) => row.textContent);
    // The picked values first, then the rest, each in config order.
    expect(texts()).toEqual(["Draft1", "Paid2", "Pending2", "Overdue1", "Canceled0"]);
    // The rows keep their places, with the labels the app sends now.
    reverseStatusFromCode();
    await expect.poll(texts).toEqual(["Draft1", "Paid2", "Pending2", "Overdue1", "Cancelled0"]);
  });

  it("keeps an open option editor's order when its counts change", async () => {
    mountSuiteOrders({
      fields: "byCount",
      initial: [{ id: "status", value: { kind: "option", operator: "is", values: ["pending"] } }],
    });
    await userEvent.click(chipValue("Status"));
    await expect.poll(() => page.getByRole("option").elements().length).toBe(5);
    const texts = () =>
      page
        .getByRole("option")
        .elements()
        .map((row) => row.textContent);
    // The picked value first, then the rest by count, equal counts in config order.
    expect(texts()).toEqual(["Pending2", "Paid2", "Draft1", "Overdue1", "Canceled0"]);
    dropPaidFromCode();
    await expect.poll(texts).toEqual(["Pending2", "Paid0", "Draft1", "Overdue1", "Canceled0"]);
  });

  it("shows no counts for a list field that neither the server nor the client counts", async () => {
    mountSuiteOrders({ serverFacets: true, clientFacets: false });
    await openMenu();
    await userEvent.click(roleNamed("menuitem", "Status"));
    await expect.poll(() => page.getByRole("menuitemcheckbox").elements().length).toBe(5);
    expect(
      page
        .getByRole("menuitemcheckbox")
        .elements()
        .map((row) => row.textContent)
    ).toEqual(["Draft0", "Pending4", "Paid9", "Overdue0", "Canceled0"]);
    await userEvent.keyboard("{Escape}");
    await userEvent.click(roleNamed("menuitem", "Tags"));
    await expect.poll(() => page.getByRole("menuitemcheckbox").elements().length).toBe(3);
    const rows = page.getByRole("menuitemcheckbox").elements();
    expect(rows.map((row) => row.textContent)).toEqual(["Priority", "Export", "Manual review"]);
    expect(rows.some((row) => row.querySelector('[data-slot="data-table-filter-count"]') !== null)).toBe(
      false
    );
  });

  it("shows the server's counts on the server demo's toggle and list", async () => {
    mountFilterDemo("server");
    await openMenu();
    // The server sends the toggle's count, so its row shows one.
    const row = roleNamed("menuitemcheckbox", "Large orders only");
    expect(row.querySelector('[data-slot="data-table-filter-count"]')).not.toBeNull();
    await userEvent.click(roleNamed("menuitem", "Status"));
    const submenu = page.getByRole("dialog", { name: "Status" });
    await expect.poll(() => submenu.getByRole("menuitemcheckbox").elements().length).toBe(4);
    // The server's counts over 120 orders, where every seven repeat paid, pending, paid, overdue,
    // draft, paid and pending: 17 whole runs and a last paid.
    expect(
      submenu
        .getByRole("menuitemcheckbox")
        .elements()
        .map((row) => row.textContent)
    ).toEqual(["Draft17", "Pending34", "Paid52", "Overdue17"]);
  });
});

describe("DataTableFilter long lists", () => {
  it("shows a value list's first 50 matches and asks for more typing", async () => {
    mountFilterDemo("high");
    await openMenu();
    await userEvent.click(roleNamed("menuitem", "Product"));
    await expect.poll(() => page.getByRole("menuitemcheckbox").elements().length).toBe(50);
    await expect
      .element(page.getByRole("status").filter({ hasText: "Type to narrow the list" }))
      .toBeVisible();
    await userEvent.keyboard("walnut lamp 1");
    // Walnut lamp at 100, 120 and 160 cm.
    await expect.poll(() => page.getByRole("menuitemcheckbox").elements().length).toBe(3);
  });

  it("picks the first value a pasted search shows on Enter, past the 50 rows shown before it", async () => {
    mountFilterDemo("high");
    await openMenu();
    await userEvent.click(roleNamed("menuitem", "Product"));
    await expect.poll(() => page.getByRole("menuitemcheckbox").elements().length).toBe(50);
    expect(
      page
        .getByRole("menuitemcheckbox")
        .elements()
        .some((row) => row.textContent.startsWith("Glass"))
    ).toBe(false);
    await userEvent.fill(roleNamed("searchbox", "Search Product"), "glass");
    await expect.poll(() => page.getByRole("menuitemcheckbox").elements()[0]?.textContent).toMatch(/^Glass/);
    const first = htmlElement(page.getByRole("menuitemcheckbox").elements()[0] ?? null, "the first value");
    await userEvent.keyboard("{Enter}");
    await expect.poll(() => first.getAttribute("aria-checked")).toBe("true");
  });

  it("lists matching option values across fields from two typed characters, capped at 50", async () => {
    mountFilterDemo("high");
    await openMenu();
    await userEvent.keyboard("o");
    expect(page.getByRole("group", { name: "Values" }).query()).toBeNull();
    await userEvent.keyboard("ak shelf");
    const values = page.getByRole("group", { name: "Values" });
    await expect.element(values).toBeInTheDocument();
    // Oak shelf at its ten sizes.
    expect(values.getByRole("menuitemcheckbox").elements()).toHaveLength(10);
    expect(roleNamed("menuitemcheckbox", "Product Oak shelf 20 cm")).toBeTruthy();
    await userEvent.clear(roleNamed("searchbox", "Search fields"));
    await userEvent.keyboard("oak");
    await expect.poll(() => values.getByRole("menuitemcheckbox").elements().length).toBe(50);
  });
});

describe.each(["menu", "popover"] as const)("DataTableFilter values footer in the %s", (surface) => {
  /** Opens Status's list on this surface, with focus in its search, and waits for it to rest. */
  const openStatus = async () => {
    if (surface === "menu") {
      await openMenu();
      await userEvent.click(roleNamed("menuitem", "Status"));
      await expect.poll(() => popoverOpen("Status")).toBe(true);
    } else {
      await userEvent.click(chipValue("Status"));
      await expect.poll(() => focusIs("combobox", "Search Status")).toBe(true);
    }
    await settleOpen();
  };

  const focusablyDisabled = (name: string): boolean => {
    const button = roleNamed("button", name);
    return button.getAttribute("aria-disabled") === "true" && !button.hasAttribute("disabled");
  };

  it("clears only its own field, keeps the list open and focus on Clear all, then starts again from Select all", async () => {
    mountSuiteOrders({ initial: [...STATUS_THREE, ...CUSTOMER_NORD], footer: true });
    await openStatus();
    await userEvent.keyboard("{Tab}{Tab}");
    await expect.poll(() => focusIs("button", "Clear all")).toBe(true);
    await userEvent.keyboard("{Enter}");
    await expect.poll(columnFilters).toEqual(CUSTOMER_NORD);
    // Nordlys Kafé and Café Nord.
    expect(visibleOrders()).toBe("4 5");
    await expect.poll(() => focusablyDisabled("Clear all")).toBe(true);
    expect(focusIs("button", "Clear all")).toBe(true);
    expect(popoverOpen("Status")).toBe(true);
    await userEvent.click(roleNamed("button", "Select all"));
    // The list's order, taken as it opened: the three picked then, in config order, then the rest.
    const statuses = {
      id: "status",
      value: {
        kind: "option",
        operator: "isAnyOf",
        values: ["pending", "paid", "overdue", "draft", "canceled"],
      },
    };
    await expect
      .poll(columnFilters)
      .toEqual(surface === "menu" ? [...CUSTOMER_NORD, statuses] : [statuses, ...CUSTOMER_NORD]);
  });

  it("keeps the search after Enter picks a match, so Select all stays disabled with every match picked", async () => {
    mountSuiteOrders({ initial: STATUS_PAID, footer: true });
    await openStatus();
    await userEvent.keyboard("over");
    await userEvent.keyboard("{Enter}");
    const picked = [
      { id: "status", value: { kind: "option", operator: "isAnyOf", values: ["paid", "overdue"] } },
    ];
    await expect.poll(columnFilters).toEqual(picked);
    const search = roleNamed(surface === "menu" ? "searchbox" : "combobox", "Search Status");
    if (!(search instanceof HTMLInputElement)) throw new Error("expected the Status search input");
    expect(search.value).toBe("over");
    await userEvent.keyboard("{Tab}");
    await expect.poll(() => focusIs("button", "Select all")).toBe(true);
    expect(focusablyDisabled("Select all")).toBe(true);
    await userEvent.keyboard("{Enter}");
    await nextFrames(2);
    expect(columnFilters()).toEqual(picked);
  });

  it("closes the list on Done and returns focus where its overlay sends it", async () => {
    mountSuiteOrders({ initial: STATUS_DRAFT, footer: true });
    await openStatus();
    await userEvent.click(roleNamed("button", "Done"));
    if (surface === "menu") {
      await pollFrames(menuOpen, false);
      await expect.poll(() => focusIs("button", "Filter")).toBe(true);
    } else {
      await pollFrames(() => popoverOpen("Status"), false);
      await expect.poll(active).toBe(chipValue("Status"));
    }
    expect(columnFilters()).toEqual(STATUS_DRAFT);
  });

  it("lets the app's listeners hear Enter on a footer button, which Enter and Space still press", async () => {
    mountSuiteOrders({ initial: [...STATUS_THREE, ...CUSTOMER_NORD], footer: true });
    await openStatus();
    await userEvent.keyboard("{Tab}{Tab}");
    await expect.poll(() => focusIs("button", "Clear all")).toBe(true);
    const heard: Array<string> = [];
    const onDocument = (event: KeyboardEvent) => {
      heard.push(`document ${event.key}`);
    };
    document.addEventListener("keydown", onDocument);
    onTestFinished(() => {
      document.removeEventListener("keydown", onDocument);
    });
    roleNamed("button", "Clear all").addEventListener("keydown", (event) => {
      heard.push(`button ${event.key}`);
    });

    await userEvent.keyboard("{Enter}");
    await expect.poll(columnFilters).toEqual(CUSTOMER_NORD);
    expect(heard).toEqual(["button Enter", "document Enter"]);
    await userEvent.keyboard("{Tab}");
    await expect.poll(() => focusIs("button", "Done")).toBe(true);
    await userEvent.keyboard(" ");
    await pollFrames(() => popoverOpen("Status"), false);
  });

  it("goes back from a footer button on Escape: to the field list in the menu, and out of the popover", async () => {
    mountSuiteOrders({ initial: STATUS_THREE, footer: true });
    await openStatus();
    await userEvent.keyboard("{Tab}");
    await expect.poll(() => focusIs("button", "Select all")).toBe(true);
    await userEvent.keyboard("{Escape}");
    await pollFrames(() => popoverOpen("Status"), false);
    // The kit's menu would close once the submenu's exit ends, so the check waits for it.
    await finishMotion();
    expect(menuOpen()).toBe(surface === "menu");
  });

  it("leaves Select all out on a single-select field and on a boolean field", async () => {
    mountSuiteOrders({
      fields: "single",
      initial: [...STATUS_DRAFT, { id: "rush", value: { kind: "boolean", operator: "is", values: [true] } }],
      footer: true,
    });
    await openStatus();
    expect(page.getByRole("button", { name: "Select all" }).query()).toBeNull();
    expect(page.getByRole("button", { name: "Clear all" }).query()).not.toBeNull();
    expect(page.getByRole("button", { name: "Done" }).query()).not.toBeNull();
  });
});

describe("DataTableFilter code, disabled bar and menu focus", () => {
  it("moves an open popover to the editor that code opens, with focus in it", async () => {
    mountSuiteOrders({
      initial: [
        { id: "amount", value: { kind: "number", operator: "isBetween", values: [120, 950] } },
        ...CUSTOMER_NORD,
      ],
    });
    await userEvent.click(roleNamed("button", "“nord”"));
    await expect.poll(() => focusIs("textbox", "Customer")).toBe(true);
    editFromCode("amount");
    await expect.poll(() => popoverOpen("Amount")).toBe(true);
    await expect.poll(() => focusIs("textbox", "Minimum")).toBe(true);
  });

  it.each(["Delete", "Backspace"])(
    "keeps a disabled bar's chip on %s and its Trigger from opening the menu",
    async (key) => {
      mountSuiteOrders({ initial: STATUS_PAID, disabled: true });
      const remove = roleNamed("button", "Remove Status filter");
      expect(remove.hasAttribute("disabled") || remove.getAttribute("aria-disabled") === "true").toBe(true);
      remove.focus();
      await userEvent.keyboard(`{${key}}`);
      expect(columnFilters()).toEqual(STATUS_PAID);
      await userEvent.click(roleNamed("button", "Filter"), { force: true });
      expect(menuOpen()).toBe(false);
    }
  );

  it("keeps focus in a value submenu's search after a pointer tick", async () => {
    mountSuiteOrders();
    await openMenu();
    await userEvent.click(roleNamed("menuitem", "Status"));
    await expect.poll(() => focusIs("searchbox", "Search Status")).toBe(true);
    await settleOpen();
    await userEvent.click(roleNamed("menuitemcheckbox", "Paid"));
    await expect.poll(visibleOrders).toBe("1 3");
    expect(focusIs("searchbox", "Search Status")).toBe(true);
  });

  it("goes back to the field list on Escape from the drilled editor's Back and its operator", async () => {
    mountSuiteOrders();
    await openMenu();
    await userEvent.click(roleNamed("menuitem", "Customer"));
    roleNamed("button", "Back to fields").focus();
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => focusIs("searchbox", "Search fields")).toBe(true);
    expect(menuOpen()).toBe(true);
    await userEvent.click(roleNamed("menuitem", "Customer"));
    roleNamed("combobox", "Customer operator").focus();
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => focusIs("searchbox", "Search fields")).toBe(true);
    expect(menuOpen()).toBe(true);
  });
});

describe("DataTableFilter overlays and axe", () => {
  it("passes axe with the add menu, a value submenu, a drilled editor and the value popover open", async () => {
    const { host } = mountSuiteOrders({ initial: STATUS_PAID });
    await openMenu();
    await assertNoAxeViolations(host);
    await userEvent.click(roleNamed("menuitem", "Status"));
    await expect.poll(() => popoverOpen("Status")).toBe(true);
    // The open row points at the dialog it advertises, and the menu owns only its rows.
    const dialogId = page.getByRole("dialog", { name: "Status" }).element().id;
    expect(roleNamed("menuitem", "Status").getAttribute("aria-controls")?.split(" ")[0]).toBe(dialogId);
    await assertNoAxeViolations(host);
    // Quick search's group joins the menu's rows.
    await expect.poll(() => focusIs("searchbox", "Search Status")).toBe(true);
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => focusIs("searchbox", "Search fields")).toBe(true);
    await userEvent.keyboard("Pai");
    await expect.poll(() => page.getByRole("group", { name: "Values" }).query()).not.toBeNull();
    await assertNoAxeViolations(host);
    await userEvent.clear(roleNamed("searchbox", "Search fields"));
    await userEvent.click(roleNamed("menuitem", "Amount"));
    await expect.poll(() => focusIs("textbox", "Minimum")).toBe(true);
    await assertNoAxeViolations(host);
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => focusIs("searchbox", "Search fields")).toBe(true);
    await userEvent.keyboard("{Escape}");
    await pollFrames(menuOpen, false);
    await userEvent.click(roleNamed("button", "Paid"));
    await expect.poll(() => focusIs("combobox", "Search Status")).toBe(true);
    await assertNoAxeViolations(host);
  });

  it("owns the add menu's field rows inside a labeled group around the filter, and passes axe", async () => {
    const { host } = mountSuiteOrders({ grouped: true });
    await openMenu();
    const owner = htmlElement(
      page.getByRole("dialog", { name: "Add filter" }).element().querySelector("[aria-owns]"),
      "the menu that owns the rows"
    );
    expect(owner.getAttribute("aria-owns")?.split(" ")).toEqual(
      page
        .getByRole("menuitem")
        .elements()
        .map((row) => row.id)
    );
    expect(page.getByRole("menuitem").elements()).toHaveLength(5);
    await assertNoAxeViolations(host);
  });
});
