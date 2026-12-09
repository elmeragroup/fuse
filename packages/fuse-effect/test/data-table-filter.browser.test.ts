import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import { nextFrames } from "../../fuse/test/animation-frames";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { whilePointerPressed } from "../../fuse/test/pointer-press.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import * as DataTableFilter from "../src/data-table-filter";
import { User } from "../src/icons";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's data-table-filter.browser.test.tsx and the docs' Toggle demo,
// narrowed to its "My orders" toggle: the bar a toolbar named by its label, the Trigger named
// "Filter", the toggle's chip a group named "My orders filter" with only its name and its Remove,
// "Remove My orders filter", which drops the filter, and the add menu's checkbox row, which ticks it
// on again with the menu open. Of the twelve orders, every third is the user's, so the count reads
// 4 with the toggle on and 12 without it. The strip's wheel case takes core's `strip-wheel`
// contract as its oracle: a vertical turn scrolls the strip sideways until it reaches an end, then
// scrolls the page. The strip's focus cases take React Fuse's `DataTableFilter.Chips` as their
// oracle: a control that keyboard focus reaches under the strip's end fade scrolls clear of the
// strip's scroll padding, and one that a pointer press focuses stays where it was. The removal
// focus cases take React Fuse's Root as their oracle: a removal that takes the focused Remove moves
// focus to the chip now in its place, and focus that has left the bar stays where it went.

type Order = { readonly id: string; readonly mine: boolean };

const ORDERS: ReadonlyArray<Order> = Array.from({ length: 12 }, (_, index) => ({
  id: `ORD-${String(4001 + index)}`,
  mine: index % 3 === 0,
}));

const FIELDS = DataTableFilter.fields<Order>()({
  mine: { kind: "boolean", label: "My orders", icon: User, toggle: true },
});

/** Eight toggles with long names, which overflow a narrow strip. */
const MANY_FIELDS = DataTableFilter.fields<Order>()(
  Object.fromEntries(
    Array.from({ length: 8 }, (_, index) => [
      `scope${String(index)}`,
      {
        kind: "boolean",
        label: `Orders in scope number ${String(index)}`,
        toggle: true,
        accessor: (order: Order) => order.mine,
      },
    ])
  )
);

/** Four toggles, A to D, each on. */
const FOUR_FIELDS = DataTableFilter.fields<Order>()(
  Object.fromEntries(
    ["A", "B", "C", "D"].map((label) => [
      label.toLowerCase(),
      { kind: "boolean", label, toggle: true, accessor: (order: Order) => order.mine },
    ])
  )
);

const MINE = { id: "mine", value: { kind: "boolean", operator: "is", values: [true] } } as const;

const Scenario = Schema.Literals(["toggle", "restored", "many", "four"]);
type Scenario = typeof Scenario.Type;

/** A scenario's fields and its first filters, written as a decoded model holds them. */
const scenarioOf = (scenario: Scenario) => {
  switch (scenario) {
    case "toggle":
      return { fields: FIELDS, filters: [MINE] };
    case "restored":
      // A model restored from storage, which no parser has read: the toggle twice, and an entry
      // whose id is an `Object.prototype` member rather than a field.
      return { fields: FIELDS, filters: [MINE, MINE, { ...MINE, id: "toString" }] };
    case "many":
      return {
        fields: MANY_FIELDS,
        filters: Object.keys(MANY_FIELDS).map((id) => ({ ...MINE, id })),
      };
    case "four":
      return { fields: FOUR_FIELDS, filters: Object.keys(FOUR_FIELDS).map((id) => ({ ...MINE, id })) };
  }
};

const FilterMessage = UiSchema.TaggedEnum({ Filter: { intent: DataTableFilter.Intent } });

const Orders = Html.component({
  name: "DataTableFilterHarness",
  props: Schema.Struct({ scenario: Scenario }),
  model: Schema.Struct({ filter: DataTableFilter.State }),
  message: FilterMessage,
}).make({
  init: ({ props }) => ({ filter: { filters: scenarioOf(props.scenario).filters, open: null } }),
  update: {
    Filter: ($, { intent }) =>
      $.evolve({
        filter: DataTableFilter.update(scenarioOf($.props.scenario).fields, $.model.filter, intent).state,
      }),
  },
  view: (h, model) => {
    const { fields } = scenarioOf(h.props.scenario);
    const { rows, facets } = DataTableFilter.derive(fields, ORDERS, model.filter);
    return h.div.class(h.props.scenario === "many" ? "w-80" : "").children(
      DataTableFilter.view(
        h,
        { fields, state: model.filter, facets, toMsg: (intent) => FilterMessage.Filter({ intent }) },
        (parts) => parts.bar({ label: "Order filters" })
      ),
      h.output
        .attr("aria-label", "Orders shown")
        .children(`${String(rows.length)} of ${String(ORDERS.length)} orders`),
      // The app clears the filters from a press on text that takes no focus.
      h.div
        .on("click", FilterMessage.Filter({ intent: DataTableFilter.Intent.Cleared() }))
        .children("Reset view"),
      // The app drops a filter of its own accord, and a button outside the bar takes focus.
      ...["a", "b", "c"].map((fieldId) =>
        h.div
          .key(fieldId)
          .on("click", FilterMessage.Filter({ intent: DataTableFilter.Intent.Removed({ fieldId }) }))
          .children(`Drop ${fieldId.toUpperCase()}`)
      ),
      h.button.attr("type", "button").children("Elsewhere")
    );
  },
});

const mount = (scenario: Scenario = "toggle") =>
  mountEffect((container, key) => BrowserHost.mount(Orders, { scenario }, container, { key }));

const shown = () => page.getByRole("status", { name: "Orders shown" });

const trigger = () => page.getByRole("button", { name: "Filter", exact: true });

const htmlElement = (element: Element | null, what: string): HTMLElement => {
  if (!(element instanceof HTMLElement)) throw new Error(`expected ${what}`);
  return element;
};

describe("DataTableFilter toggle", () => {
  it("draws the toggle's chip as its name and Remove in a named toolbar, and passes axe", async () => {
    const { host } = mount();
    await expect.element(page.getByRole("toolbar", { name: "Order filters" })).toBeInTheDocument();
    await expect.element(shown()).toHaveTextContent("4 of 12 orders");
    const chip = page.getByRole("group", { name: "My orders filter" });
    await expect.element(chip).toHaveTextContent("My orders");
    expect(
      chip
        .getByRole("button")
        .elements()
        .map((button) => button.getAttribute("aria-label"))
    ).toEqual(["Remove My orders filter"]);
    expect(
      page.getByRole("button", { name: "Filter", exact: true }).element().getAttribute("data-slot")
    ).toBe("data-table-filter-trigger");
    await assertNoAxeViolations(host);
  });

  it("removes the toggle from its chip, then ticks it on again from the add menu", async () => {
    mount();
    await expect.element(shown()).toHaveTextContent("4 of 12 orders");

    await userEvent.click(page.getByRole("button", { name: "Remove My orders filter" }));
    await expect.element(shown()).toHaveTextContent("12 of 12 orders");
    expect(page.getByRole("group", { name: "My orders filter" }).query()).toBeNull();
    expect(page.getByRole("button", { name: "Clear filters" }).query()).toBeNull();

    await userEvent.click(page.getByRole("button", { name: "Filter", exact: true }));
    const row = page.getByRole("menuitemcheckbox", { name: "My orders" });
    await expect.element(row).toHaveAttribute("aria-checked", "false");
    await expect.element(row).toHaveTextContent("My orders4");
    await userEvent.click(row);
    await expect.element(shown()).toHaveTextContent("4 of 12 orders");
    await expect.element(row).toHaveAttribute("aria-checked", "true");
    await expect.element(page.getByRole("group", { name: "My orders filter" })).toBeInTheDocument();
  });

  it("opens the add menu from the keyboard after roving the bar, below its Trigger, and returns focus to it on Escape", async () => {
    mount();
    await expect.element(shown()).toHaveTextContent("4 of 12 orders");
    const button = htmlElement(trigger().element(), "the Trigger");
    button.focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect.element(page.getByRole("button", { name: "Remove My orders filter" })).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect.element(trigger()).toHaveFocus();

    await userEvent.keyboard("{Enter}");
    const menu = page.getByRole("dialog", { name: "Add filter" });
    await expect.element(menu).toBeVisible();
    await expect.element(trigger()).toHaveAttribute("aria-expanded", "true");
    // The popup opens just below the Trigger, as React Fuse's does, once its open motion settles:
    // nearer to it than the Trigger is tall.
    const { bottom, height } = button.getBoundingClientRect();
    const gap = () =>
      htmlElement(
        document.querySelector('[data-slot="data-table-filter-content"]'),
        "the menu"
      ).getBoundingClientRect().top - bottom;
    await expect.poll(gap).toBeGreaterThanOrEqual(0);
    expect(gap()).toBeLessThan(height);

    await userEvent.keyboard("{Escape}");
    await expect.element(menu).not.toBeInTheDocument();
    await expect.element(trigger()).toHaveFocus();
  });

  it("removes the chip on Delete from its Remove and clears every filter from Clear, each moving focus to the Trigger", async () => {
    mount();
    await expect.element(shown()).toHaveTextContent("4 of 12 orders");
    htmlElement(page.getByRole("button", { name: "Remove My orders filter" }).element(), "Remove").focus();
    await userEvent.keyboard("{Delete}");
    await expect.element(shown()).toHaveTextContent("12 of 12 orders");
    await expect.element(trigger()).toHaveFocus();

    await userEvent.click(page.getByRole("button", { name: "Filter", exact: true }));
    await userEvent.click(page.getByRole("menuitemcheckbox", { name: "My orders" }));
    await userEvent.keyboard("{Escape}");
    await userEvent.click(page.getByRole("button", { name: "Clear filters" }));
    await expect.element(shown()).toHaveTextContent("12 of 12 orders");
    await expect.element(trigger()).toHaveFocus();
  });

  it("leaves focus on the page when a press outside the bar ends with the app clearing the filters", async () => {
    mount();
    await expect.element(shown()).toHaveTextContent("4 of 12 orders");
    htmlElement(page.getByRole("button", { name: "Remove My orders filter" }).element(), "Remove").focus();

    await userEvent.click(page.getByText("Reset view"));
    await expect.element(shown()).toHaveTextContent("12 of 12 orders");
    expect(document.activeElement).toBe(document.body);
  });
});

describe("DataTableFilter focus after the app removes chips", () => {
  /** A press on the app's text that moves no focus. */
  const drop = (label: string) => htmlElement(page.getByText(`Drop ${label}`).element(), label).click();

  const remove = (label: string) => page.getByRole("button", { name: `Remove ${label} filter` });

  it("moves focus to the chip after the removed one, counted after the app's own removal", async () => {
    mount("four");
    await expect.element(remove("D")).toBeInTheDocument();
    htmlElement(remove("B").element(), "Remove B").focus();
    drop("A");
    await expect.element(remove("A")).not.toBeInTheDocument();
    await expect.element(remove("B")).toHaveFocus();

    await userEvent.keyboard("{Delete}");
    await expect.element(remove("B")).not.toBeInTheDocument();
    await expect.element(remove("C")).toHaveFocus();
  });

  it("leaves focus where it went outside the bar, though the focused chip goes in the same task", async () => {
    mount("four");
    await expect.element(remove("D")).toBeInTheDocument();
    htmlElement(remove("B").element(), "Remove B").focus();
    const elsewhere = htmlElement(page.getByRole("button", { name: "Elsewhere" }).element(), "Elsewhere");
    elsewhere.focus();
    drop("B");
    await expect.element(remove("B")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(elsewhere);

    elsewhere.blur();
    drop("C");
    await expect.element(remove("C")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(document.body);
  });
});

describe("DataTableFilter restored state", () => {
  it("draws one chip for a field the filters name twice, and none for an id that is not a field", async () => {
    mount("restored");
    await expect.element(page.getByRole("group", { name: "My orders filter" })).toBeInTheDocument();
    expect(page.getByRole("group").elements()).toHaveLength(1);
    await expect.element(shown()).toHaveTextContent("4 of 12 orders");
  });
});

/** How far into the strip's end fade `fadedRemove` puts the second chip's Remove. */
const UNDER_FADE_PX = 8;

/**
 * The "many" bar with focus on the first chip's Remove, and the strip scrolled so the second chip's
 * Remove shows in full but ends `UNDER_FADE_PX` before the strip's end, under its fade and inside its
 * scroll padding. `focus()` scrolls only a control that does not show in full, so it leaves this one
 * where it is.
 */
const fadedRemove = async () => {
  mount("many");
  const remove = (index: number) =>
    htmlElement(
      page.getByRole("button", { name: `Remove Orders in scope number ${String(index)} filter` }).element(),
      `Remove ${String(index)}`
    );
  await expect
    .element(page.getByRole("group", { name: "Orders in scope number 7 filter" }))
    .toBeInTheDocument();
  const strip = htmlElement(document.querySelector('[data-slot="data-table-filter-chips"]'), "the strip");
  remove(0).focus({ preventScroll: true });
  await nextFrames(2);
  const faded = remove(1);
  strip.scrollLeft +=
    faded.getBoundingClientRect().right - (strip.getBoundingClientRect().right - UNDER_FADE_PX);
  await nextFrames(2);
  const padding = Number.parseFloat(getComputedStyle(strip).scrollPaddingInlineEnd);
  expect(padding).toBeGreaterThan(UNDER_FADE_PX);
  expect(faded.getBoundingClientRect().right).toBeCloseTo(
    strip.getBoundingClientRect().right - UNDER_FADE_PX,
    0
  );
  return { strip, faded, padding };
};

describe("DataTableFilter chip strip", () => {
  it("scrolls a control that the keyboard focuses under the strip's end fade clear of its scroll padding", async () => {
    const { strip, faded, padding } = await fadedRemove();
    await userEvent.keyboard("{ArrowRight}");
    await expect.element(faded).toHaveFocus();
    await expect
      .poll(() => faded.getBoundingClientRect().right)
      .toBeLessThanOrEqual(strip.getBoundingClientRect().right - padding + 1);
  });

  it("leaves the strip where it is for a control that a pointer press focuses", async () => {
    const { strip, faded } = await fadedRemove();
    const scrollLeft = strip.scrollLeft;
    const box = faded.getBoundingClientRect();
    await commands.movePointerTo(box.left + box.width / 2, box.top + box.height / 2);
    // The strip is read while the button is down, three frames after a scroll on the press would draw,
    // since the release's click removes the chip.
    const pressed = await whilePointerPressed(async () => {
      await nextFrames(3);
      return { focused: document.activeElement === faded, scrollLeft: strip.scrollLeft };
    });
    expect(pressed).toEqual({ focused: true, scrollLeft });
  });

  it("scrolls sideways on a vertical wheel turn until it reaches its end, then leaves the turn to the page", async () => {
    mount("many");
    await expect
      .element(page.getByRole("group", { name: "Orders in scope number 7 filter" }))
      .toBeInTheDocument();
    const strip = htmlElement(document.querySelector('[data-slot="data-table-filter-chips"]'), "the strip");
    expect(strip.scrollWidth).toBeGreaterThan(strip.clientWidth);
    const turn = (): boolean => {
      const wheel = new WheelEvent("wheel", { deltaY: 100, bubbles: true, cancelable: true });
      strip.dispatchEvent(wheel);
      return wheel.defaultPrevented;
    };

    expect(turn()).toBe(true);
    await expect.poll(() => strip.scrollLeft).toBeGreaterThan(0);

    strip.scrollLeft = strip.scrollWidth;
    await expect.poll(() => strip.scrollLeft).toBe(strip.scrollWidth - strip.clientWidth);
    expect(turn()).toBe(false);
  });
});

// The editors, the add menu, the value popover and the values footer, ported from React Fuse's
// data-table-filter, data-table-filter-editors and data-table-filter-values-footer browser suites.
// Their expectations are React Fuse's, written out by hand from the suites' six orders.
