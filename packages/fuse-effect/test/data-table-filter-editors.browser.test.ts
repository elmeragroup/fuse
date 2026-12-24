import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { pollFrames, useFakeTimeouts } from "../../fuse/test/animation-frames";
import { clickHeld, fillHeld } from "../../fuse/test/clock-neutral-input.ts";
import { finishMotion } from "../../fuse/test/document-motion.ts";
import { roleNamed } from "../../fuse/test/role-named.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Calendar } from "../src/calendar";
import * as DataTableFilter from "../src/data-table-filter";
import { Dialog } from "../src/dialog";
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
import { Popover } from "../src/popover";
import { RangeCalendar } from "../src/range-calendar";
import { filterDemos } from "./data-table-filter-fixture";
import {
  active,
  chipValue,
  columnFilters,
  CUSTOMER_BOLT,
  CUSTOMER_NORD,
  disableFromCode,
  focusIs,
  htmlElement,
  menuOpen,
  editFromCode,
  mountSuiteOrders,
  openMenu,
  popoverOpen,
  restoreFromCode,
  settleOpen,
  STATUS_PAID,
  STATUS_THREE,
  SUITE_FIELDS,
  switchLocaleFromCode,
  visibleOrders,
} from "./data-table-filter-suite-fixture";
import { mountEffect } from "./mount";

const { mountFilterDemo } = filterDemos({
  DataTableFilter,
  Calendar,
  RangeCalendar,
  icons: { CalendarBlank, Circle, CurrencyCircleDollar, ListChecks, Money, Package, Receipt, User },
});

const HelpMessage = UiSchema.TaggedEnum({
  Filter: { intent: DataTableFilter.Intent },
  HelpOpened: { open: Schema.Boolean },
});

/** The layers the app's date editor opens over the drilled Created editor. */
const HELP_LAYERS = [
  "Popover",
  "Popover in place",
  "Dialog in place",
  "native modal dialog",
  "auto popover",
] as const;

/**
 * The suites' fields, whose date editor is the app's own: a "Date help" trigger that opens one of
 * `HELP_LAYERS` with an "Inside help" button, its open state in the model.
 */
const DateHelp = Html.component({
  name: "DataTableFilterDateHelp",
  props: Schema.Struct({ layer: Schema.Literals(HELP_LAYERS) }),
  model: Schema.Struct({ filter: DataTableFilter.State, help: Schema.Boolean }),
  message: HelpMessage,
}).make({
  init: () => ({ filter: DataTableFilter.makeState(SUITE_FIELDS.base), help: false }),
  update: {
    Filter: ($, { intent }) =>
      $.evolve({ filter: DataTableFilter.update(SUITE_FIELDS.base, $.model.filter, intent).state }),
    HelpOpened: ($, { open }) => $.evolve({ help: open }),
  },
  view: (h, model) => {
    const emits = {
      RequestedOpen: () => HelpMessage.HelpOpened({ open: true }),
      RequestedClose: () => HelpMessage.HelpOpened({ open: false }),
      Settled: () => undefined,
    };
    const helpLayer = (hh: Html.H<typeof HelpMessage.Type>) => {
      const inside = hh.button.attr("type", "button").children("Inside help");
      const trigger = hh.button
        .attr("type", "button")
        .on("click", () => HelpMessage.HelpOpened({ open: true }))
        .children("Date help");
      switch (h.props.layer) {
        case "Popover":
        case "Popover in place":
          return Popover(hh, {
            props: { open: model.help, topLayer: h.props.layer === "Popover" },
            onEmit: emits,
            view: (parts) =>
              hh.div.children(
                parts.trigger({ element: hh.button.attr("type", "button") }).children("Date help"),
                parts.content({ label: "Date help" }, inside)
              ),
          });
        case "Dialog in place":
          return Dialog(hh, {
            props: { open: model.help, topLayer: false },
            onEmit: emits,
            view: (parts) =>
              hh.div.children(
                parts.trigger(hh.button.attr("type", "button")).children("Date help"),
                parts.content({}, parts.title(hh.h2).children("Date help"), inside)
              ),
          });
        case "native modal dialog":
          return hh.div.children(
            trigger,
            hh.dialog
              .attr("aria-label", "Date help")
              .modal(model.help)
              .on("cancel", () => HelpMessage.HelpOpened({ open: false }))
              .children(inside)
          );
        case "auto popover":
          return hh.div.children(
            trigger,
            hh.div
              .attrs({ role: "dialog", "aria-label": "Date help" })
              .popover("auto", model.help)
              .on("toggle", ({ open }) => HelpMessage.HelpOpened({ open }))
              .children(inside)
          );
      }
    };
    return DataTableFilter.view(
      h,
      {
        fields: SUITE_FIELDS.base,
        state: model.filter,
        toMsg: (intent) => HelpMessage.Filter({ intent }),
        dateEditor: helpLayer,
      },
      (parts) => parts.bar()
    );
  },
});

// Ports of React Fuse's `data-table-filter.browser.test.tsx` and `-editors` suites, on the same six
// orders and fields: each test's expectations are React Fuse's for the same presses and keys,
// except where DataTableFilter's compatibility record says otherwise.

describe("DataTableFilter bar segments", () => {
  it("names the toolbar, Trigger and chip segments, and roves them from one Tab stop with wrapping", async () => {
    mountSuiteOrders({ initial: [...STATUS_THREE, ...CUSTOMER_NORD] });
    await expect.element(page.getByRole("toolbar", { name: "Filters" })).toBeInTheDocument();
    await userEvent.keyboard("{Tab}");
    expect(active()).toBe(roleNamed("button", "Filter"));
    expect(roleNamed("group", "Status filter").contains(roleNamed("button", "Paid, Pending +1"))).toBe(true);
    // The count is a span of its own, so the space before it is a text node. The role query spaces
    // flex items itself and cannot catch a missing space, so this checks the text.
    expect(roleNamed("button", "Paid, Pending +1").textContent).toBe("Paid, Pending +1");
    const order = [
      roleNamed("combobox", "Status operator"),
      roleNamed("button", "Paid, Pending +1"),
      roleNamed("button", "Remove Status filter"),
      roleNamed("combobox", "Customer operator"),
      roleNamed("button", "“nord”"),
      roleNamed("button", "Remove Customer filter"),
      roleNamed("button", "Clear filters"),
    ];
    // The toolbar moves focus when it renders the key's step, so each check waits for it, and the
    // next key goes from where focus landed.
    for (const next of order) {
      await userEvent.keyboard("{ArrowRight}");
      await expect.poll(active).toBe(next);
    }
    await userEvent.keyboard("{ArrowRight}");
    await expect.poll(active).toBe(roleNamed("button", "Filter"));
    await userEvent.keyboard("{ArrowLeft}");
    await expect.poll(active).toBe(roleNamed("button", "Clear filters"));
    await userEvent.keyboard("{Tab}");
    expect(roleNamed("toolbar", "Filters").contains(active())).toBe(false);
  });

  it("roves only the segments a composed chip template draws, from one Tab stop, when it builds one it leaves out", async () => {
    mountSuiteOrders({ initial: STATUS_PAID, chips: "noOperator" });
    await userEvent.keyboard("{Tab}");
    expect(active()).toBe(roleNamed("button", "Filter"));
    const toolbar = page.getByRole("toolbar", { name: "Filters" }).element();
    expect(toolbar.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
    for (const next of ["Paid", "Remove Status filter", "Clear filters", "Filter"]) {
      await userEvent.keyboard("{ArrowRight}");
      await expect.poll(active).toBe(roleNamed("button", next));
    }
  });

  it("draws and roves a chip's Remove that the template passes through another component's slot", async () => {
    mountSuiteOrders({ initial: STATUS_PAID, chips: "slottedRemove" });
    const frame = page.getByTestId("slot-frame");
    await expect.element(frame.getByRole("button", { name: "Remove Status filter" })).toBeInTheDocument();
    const toolbar = page.getByRole("toolbar", { name: "Filters" }).element();
    expect(toolbar.querySelectorAll("span[hidden]")).toHaveLength(0);
    await userEvent.keyboard("{Tab}");
    expect(active()).toBe(roleNamed("button", "Filter"));
    for (const next of ["Status operator", "Paid", "Remove Status filter", "Clear filters"]) {
      await userEvent.keyboard("{ArrowRight}");
      await expect
        .poll(active)
        .toBe(
          page
            .getByRole(next === "Status operator" ? "combobox" : "button", { name: next, exact: true })
            .element()
        );
    }
  });

  it("draws a composed bar's chip template, which leaves out the Operator", async () => {
    mountFilterDemo("composed");
    const chip = page.getByRole("group", { name: "Status filter" });
    await expect.element(chip).toHaveTextContent("StatusPaid");
    expect(chip.getByRole("combobox").query()).toBeNull();
    expect(
      chip
        .getByRole("button")
        .elements()
        .map((button) => button.getAttribute("aria-label") ?? button.textContent)
    ).toEqual(["Paid", "Remove Status filter"]);
  });
});

describe("DataTableFilter editors", () => {
  it("commits text on Enter, closes and returns focus to the renamed Value", async () => {
    mountSuiteOrders({ initial: CUSTOMER_NORD });
    await userEvent.click(roleNamed("button", "“nord”"));
    const input = roleNamed("textbox", "Customer");
    await expect.poll(active).toBe(input);
    await userEvent.fill(input, "fjell");
    await userEvent.keyboard("{Enter}");
    await pollFrames(() => page.getByRole("dialog").query(), null);
    expect(visibleOrders()).toBe("2");
    await expect.poll(active).toBe(roleNamed("button", "“fjell”"));
  });

  it("applies typed text after its typing pause, with the popover still open", async () => {
    mountSuiteOrders({ initial: CUSTOMER_NORD });
    await userEvent.click(roleNamed("button", "“nord”"));
    await userEvent.fill(roleNamed("textbox", "Customer"), "fjell");
    await expect.poll(visibleOrders).toBe("2");
    expect(popoverOpen("Customer")).toBe(true);
  });

  it("refuses a minimum above the maximum and keeps the last valid range", async () => {
    mountSuiteOrders({
      initial: [{ id: "amount", value: { kind: "number", operator: "isBetween", values: [100, 500] } }],
    });
    await userEvent.click(roleNamed("button", "100–500"));
    await userEvent.fill(roleNamed("textbox", "Minimum"), "950");
    // Tab blurs Minimum onto Maximum, which commits it and keeps the popover open.
    await userEvent.keyboard("{Tab}");
    await expect.element(page.getByText("The minimum is above the maximum.")).toBeInTheDocument();
    expect(visibleOrders()).toBe("1 2 5");

    await userEvent.fill(roleNamed("textbox", "Minimum"), "300");
    await userEvent.keyboard("{Enter}");
    await pollFrames(() => page.getByRole("dialog").query(), null);
    expect(columnFilters()).toEqual([
      { id: "amount", value: { kind: "number", operator: "isBetween", values: [300, 500] } },
    ]);
  });

  it("commits a slider step from the keyboard", async () => {
    mountSuiteOrders({
      initial: [{ id: "amount", value: { kind: "number", operator: "isGreaterThan", values: [500] } }],
    });
    await userEvent.click(roleNamed("button", "500"));
    roleNamed("slider", "Amount").focus();
    await userEvent.keyboard("{ArrowRight}");
    // Above 510: Havbris Sjømat at 950 and Bryggen Bokhandel at 780.
    await expect.poll(visibleOrders).toBe("3 6");
    expect(roleNamed("button", "510")).toBeTruthy();
  });

  it("converts the value to a range ending at the known highest amount on a chip's operator pick", async () => {
    mountSuiteOrders({
      initial: [{ id: "amount", value: { kind: "number", operator: "isGreaterThan", values: [500] } }],
    });
    await userEvent.click(roleNamed("combobox", "Amount operator"));
    await userEvent.click(roleNamed("option", "is between"));
    // The amounts run from 60 to 950.
    await expect
      .poll(columnFilters)
      .toEqual([{ id: "amount", value: { kind: "number", operator: "isBetween", values: [500, 950] } }]);
    await expect.element(page.getByRole("button", { name: "500–950", exact: true })).toBeInTheDocument();
  });

  it("applies a typed date on blur and a preset that closes the editor", async () => {
    vi.setSystemTime(new Date("2026-10-12T12:00:00Z"));
    onTestFinished(() => {
      vi.useRealTimers();
    });
    mountSuiteOrders({
      initial: [
        {
          id: "created",
          value: { kind: "date", operator: "isBetween", values: ["2026-10-01", "2026-10-10"] },
        },
      ],
    });
    expect(visibleOrders()).toBe("1 2");
    await userEvent.click(roleNamed("button", "Oct 1, 2026 – Oct 10, 2026"));
    const to = page.getByLabelText("To", { exact: true });
    await userEvent.fill(to, "2026-10-12");
    // Tab steps through a native date input's own fields, so the test blurs it.
    htmlElement(to.element(), "To").blur();
    await expect.poll(visibleOrders).toBe("1 2 3");

    await userEvent.click(roleNamed("button", "Today"));
    await pollFrames(() => page.getByRole("dialog").query(), null);
    // Today is 2026-10-12, the day order 3 was created.
    expect(visibleOrders()).toBe("3");
  });

  it("unticks the first picked value on Enter as the option editor opens, and submits no form around it", async () => {
    mountSuiteOrders({ initial: STATUS_PAID, form: true });
    await userEvent.click(chipValue("Status"));
    await expect.poll(() => focusIs("combobox", "Search Status")).toBe(true);
    await userEvent.keyboard("{Enter}");
    await expect.poll(columnFilters).toEqual([]);
    // With no row highlighted, Enter picks nothing and still submits nothing.
    await userEvent.keyboard("zzz{Enter}");
    expect(page.getByRole("option").elements()).toHaveLength(0);
    expect(roleNamed("status", "Submits").textContent).toBe("0");
    expect(popoverOpen("Status")).toBe(true);
  });

  it("shows the filter the app restores in an open text editor, and keeps it on close", async () => {
    mountSuiteOrders({ initial: CUSTOMER_NORD });
    await userEvent.click(chipValue("Customer"));
    await expect.poll(() => focusIs("textbox", "Customer")).toBe(true);
    await userEvent.fill(roleNamed("textbox", "Customer"), "acme");
    restoreFromCode();
    await expect.poll(() => roleNamed("textbox", "Customer")).toHaveProperty("value", "bolt");
    await userEvent.keyboard("{Escape}");
    await pollFrames(() => popoverOpen("Customer"), false);
    expect(columnFilters()).toEqual(CUSTOMER_BOLT);
  });

  it("drops typed text once the app restores another filter, and keeps it dropped when the first comes back", async () => {
    // Fake timeouts: the typing pause runs out only when the test moves the clock past it.
    useFakeTimeouts();
    mountSuiteOrders({ initial: CUSTOMER_NORD });
    await clickHeld(chipValue("Customer"));
    await pollFrames(() => focusIs("textbox", "Customer"), true);
    const customer = roleNamed("textbox", "Customer");
    if (!(customer instanceof HTMLInputElement)) throw new Error("expected the Customer input");
    await fillHeld(customer, "fjell");
    restoreFromCode("bolt");
    await pollFrames(() => customer.value, "bolt");
    restoreFromCode("nord");
    await pollFrames(() => roleNamed("textbox", "Customer"), customer);
    await pollFrames(() => customer.value, "nord");
    await userEvent.keyboard("{Enter}");
    await pollFrames(() => popoverOpen("Customer"), false);
    expect(columnFilters()).toEqual(CUSTOMER_NORD);
  });

  it("drops the typed text and keeps the other filter on a press on the chip's Remove", async () => {
    mountSuiteOrders({ initial: [...CUSTOMER_NORD, ...STATUS_PAID] });
    await userEvent.click(roleNamed("button", "“nord”"));
    await expect.poll(() => focusIs("textbox", "Customer")).toBe(true);
    await userEvent.fill(roleNamed("textbox", "Customer"), "aurora");
    await userEvent.click(roleNamed("button", "Remove Customer filter"));
    await pollFrames(() => popoverOpen("Customer"), false);
    expect(columnFilters()).toEqual(STATUS_PAID);
  });
});

describe("DataTableFilter locale switch", () => {
  // A number range's inputs are NumberFields, which remount on a new locale, as NumberField's
  // compatibility record says.
  it("keeps focus and typed text in a date range's To input as the locale changes", async () => {
    mountSuiteOrders({
      initial: [
        {
          id: "created",
          value: { kind: "date", operator: "isBetween", values: ["2026-10-01", "2026-10-09"] },
        },
      ],
    });
    await userEvent.click(chipValue("Created"));
    await expect.poll(() => popoverOpen("Created")).toBe(true);
    const to = page.getByRole("dialog", { name: "Created" }).getByLabelText("To", { exact: true }).element();
    if (!(to instanceof HTMLInputElement)) throw new Error("expected the To input");
    await userEvent.fill(to, "2026-10-07");
    expect(active()).toBe(to);

    switchLocaleFromCode();
    await expect.element(page.getByRole("toolbar", { name: "Filtre" })).toBeInTheDocument();
    expect({ connected: to.isConnected, focused: active() === to, value: to.value }).toEqual({
      connected: true,
      focused: true,
      value: "2026-10-07",
    });
  });
});

describe("DataTableFilter removal and focus", () => {
  it.each([
    { name: "a press", fromCode: false },
    { name: "the app", fromCode: true },
  ])(
    "closes Status's popover, which $name opened, when the app restores filters without Status, moves focus to the next chip, and keeps it closed when Status comes back",
    async ({ fromCode }) => {
      mountSuiteOrders({ initial: [...STATUS_THREE, ...CUSTOMER_NORD] });
      if (fromCode) editFromCode("status");
      else await userEvent.click(chipValue("Status"));
      await expect.poll(() => focusIs("combobox", "Search Status")).toBe(true);
      restoreFromCode("bolt");
      await pollFrames(() => popoverOpen("Status"), false);
      await finishMotion();
      await expect.poll(active).toBe(roleNamed("combobox", "Customer operator"));
      restoreFromCode("status");
      await expect.element(page.getByRole("group", { name: "Status filter" })).toBeInTheDocument();
      await finishMotion();
      expect(popoverOpen("Status")).toBe(false);
    }
  );

  it("keeps Status's popover closed when the app restores Status as soon as its chip leaves", async () => {
    mountSuiteOrders({ initial: [...STATUS_THREE, ...CUSTOMER_NORD] });
    await userEvent.click(chipValue("Status"));
    await expect.poll(() => popoverOpen("Status")).toBe(true);
    restoreFromCode("bolt");
    await expect.poll(() => page.getByRole("group", { name: "Status filter" }).query()).toBeNull();
    restoreFromCode("status");
    await expect.element(page.getByRole("group", { name: "Status filter" })).toBeInTheDocument();
    await finishMotion();
    expect(popoverOpen("Status")).toBe(false);
  });

  // Oracle: React Fuse's Root, whose ghost ends on the render that shows its filter again.
  it("closes an emptied Status's popover once the app restores Status and then drops it", async () => {
    mountSuiteOrders({ initial: [...STATUS_PAID, ...CUSTOMER_NORD] });
    await userEvent.click(chipValue("Status"));
    await settleOpen();
    await userEvent.click(roleNamed("option", "Paid"));
    const status = page.getByRole("group", { name: "Status filter" });
    const hasGhost = () => status.query()?.hasAttribute("data-ghost");
    await expect.poll(hasGhost).toBe(true);
    restoreFromCode("status");
    await expect.poll(hasGhost).toBe(false);
    expect(popoverOpen("Status")).toBe(true);
    restoreFromCode("bolt");
    await expect.poll(() => status.query()).toBeNull();
    await expect.poll(() => popoverOpen("Status")).toBe(false);
  });

  it("opens no operator list when the app restores Status after dropping it with its list open", async () => {
    mountSuiteOrders({ initial: [...STATUS_THREE, ...CUSTOMER_NORD] });
    await userEvent.click(roleNamed("combobox", "Status operator"));
    await expect.element(page.getByRole("listbox")).toBeInTheDocument();
    restoreFromCode("bolt");
    await finishMotion();
    restoreFromCode("status");
    await expect.element(page.getByRole("group", { name: "Status filter" })).toBeInTheDocument();
    await finishMotion();
    expect(page.getByRole("listbox").query()).toBeNull();
  });

  it("clears every filter from the bar, moves focus to the Trigger and then renders no Clear", async () => {
    mountSuiteOrders({ initial: [...STATUS_THREE, ...CUSTOMER_NORD] });
    await userEvent.click(roleNamed("button", "Clear filters"));
    await expect.poll(active).toBe(roleNamed("button", "Filter"));
    expect(page.getByRole("button", { name: "Clear filters" }).query()).toBeNull();
    expect(visibleOrders()).toBe("1 2 3 4 5 6");
  });

  it("moves focus to the next chip's first segment when a removal takes the focused Remove", async () => {
    mountSuiteOrders({ initial: [...STATUS_THREE, ...CUSTOMER_NORD] });
    roleNamed("button", "Remove Status filter").focus();
    await userEvent.keyboard("{Delete}");
    await expect.poll(active).toBe(roleNamed("combobox", "Customer operator"));
    await userEvent.keyboard("{End}");
    await expect.poll(active).toBe(roleNamed("button", "Clear filters"));
  });

  it("moves focus to the next chip when a removal takes the focused Remove of a bar in an open popover", async () => {
    // A kit Dialog, Sheet or Popover draws its popup as a top-layer `popover` element like this one.
    const layer = document.createElement("div");
    layer.popover = "manual";
    document.body.append(layer);
    onTestFinished(() => {
      layer.remove();
    });
    layer.showPopover();
    mountSuiteOrders({ initial: [...STATUS_THREE, ...CUSTOMER_NORD], parent: layer });
    roleNamed("button", "Remove Status filter").focus();
    await userEvent.keyboard("{Delete}");
    await expect.poll(active).toBe(roleNamed("combobox", "Customer operator"));
  });

  it("draws the plain outline Clear outside the bar while a filter is applied", async () => {
    mountFilterDemo("default");
    await openMenu();
    await userEvent.click(roleNamed("menuitem", "Customer"));
    await userEvent.fill(roleNamed("textbox", "Customer"), "nobody");
    await userEvent.keyboard("{Enter}");
    await expect
      .element(page.getByRole("status", { name: "Orders shown" }))
      .toHaveTextContent("0 of 40 orders");
    const plain = page.getByRole("button", { name: "Clear filters" }).elements().at(-1);
    await userEvent.click(htmlElement(plain ?? null, "the plain Clear"));
    await expect
      .element(page.getByRole("status", { name: "Orders shown" }))
      .toHaveTextContent("40 of 40 orders");
  });
});

describe("DataTableFilter value popover", () => {
  it("returns focus to the chip's Value when the editor closes", async () => {
    mountSuiteOrders({ initial: STATUS_THREE });
    await userEvent.click(roleNamed("button", "Paid, Pending +1"));
    await expect.poll(active).toBe(roleNamed("combobox", "Search Status"));
    await userEvent.keyboard("{Escape}");
    await expect.poll(active).toBe(roleNamed("button", "Paid, Pending +1"));
  });

  it("keeps an emptied chip as a ghost, then moves focus to the next chip when a press on its Value closes the editor", async () => {
    mountSuiteOrders({ initial: [...STATUS_THREE, ...CUSTOMER_NORD] });
    await userEvent.click(roleNamed("button", "Paid, Pending +1"));
    await expect.poll(() => focusIs("combobox", "Search Status")).toBe(true);
    await settleOpen();
    for (const option of ["Paid", "Pending", "Overdue"]) {
      await userEvent.click(roleNamed("option", option));
    }
    const chip = page.getByRole("group", { name: "Status filter" });
    await expect.poll(() => chip.element().hasAttribute("data-ghost")).toBe(true);
    expect(columnFilters()).toEqual(CUSTOMER_NORD);
    // The chip's buttons are its Value, then its Remove.
    await userEvent.click(chip.getByRole("button").first());
    await expect.poll(() => chip.query()).toBeNull();
    await expect.poll(active).toBe(roleNamed("combobox", "Customer operator"));
  });

  it("puts a refilled ghost back in its place", async () => {
    mountSuiteOrders({ initial: [...STATUS_THREE, ...CUSTOMER_NORD] });
    await userEvent.click(roleNamed("button", "Paid, Pending +1"));
    await expect.poll(() => focusIs("combobox", "Search Status")).toBe(true);
    await settleOpen();
    for (const option of ["Paid", "Pending", "Overdue", "Draft"]) {
      await userEvent.click(roleNamed("option", option));
    }
    await expect
      .poll(columnFilters)
      .toEqual([
        { id: "status", value: { kind: "option", operator: "is", values: ["draft"] } },
        ...CUSTOMER_NORD,
      ]);
  });

  it("moves to another chip's editor on a press on its Value, with focus in the new editor", async () => {
    mountSuiteOrders({ initial: [...STATUS_THREE, ...CUSTOMER_NORD] });
    await userEvent.click(roleNamed("button", "Paid, Pending +1"));
    await expect.poll(() => focusIs("combobox", "Search Status")).toBe(true);
    await userEvent.click(roleNamed("button", "“nord”"));
    await expect.poll(() => popoverOpen("Customer")).toBe(true);
    await expect.poll(() => focusIs("textbox", "Customer")).toBe(true);
  });

  it("opens in the same place from a closed bar and on the press that closes the add menu", async () => {
    mountSuiteOrders({ initial: STATUS_THREE });
    const openPopover = async () => {
      await userEvent.click(roleNamed("button", "Paid, Pending +1"));
      await expect.poll(() => focusIs("combobox", "Search Status")).toBe(true);
      await settleOpen();
      const { left, top } = roleNamed("dialog", "Status").getBoundingClientRect();
      return { left, top };
    };
    const fromClosed = await openPopover();
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => popoverOpen("Status")).toBe(false);
    await openMenu();
    expect(await openPopover()).toEqual(fromClosed);
    await expect.poll(menuOpen).toBe(false);
  });

  it("gives way to the add menu on a press on the Trigger, with focus in the menu's search", async () => {
    mountSuiteOrders({ initial: STATUS_THREE });
    await userEvent.click(roleNamed("button", "Paid, Pending +1"));
    await expect.poll(() => focusIs("combobox", "Search Status")).toBe(true);
    await settleOpen();
    await openMenu();
    await expect.poll(() => popoverOpen("Status")).toBe(false);
    expect(menuOpen()).toBe(true);
  });
});

describe("DataTableFilter date editor slot", () => {
  it("applies a range from the consumer's calendar with the menu open, and a single day that closes it", async () => {
    // The calendar opens on today's month, as React Fuse's does: October 2026, the orders' month.
    vi.setSystemTime(new Date("2026-10-12T12:00:00Z"));
    onTestFinished(() => {
      vi.useRealTimers();
    });
    mountFilterDemo("calendar");
    await openMenu();
    await userEvent.click(roleNamed("menuitem", "Created"));
    await expect.element(page.getByRole("grid")).toBeInTheDocument();
    // A range operator by default: two picks complete it, and the menu stays open.
    await userEvent.click(page.getByRole("button", { name: /October 3, 2026/ }));
    await userEvent.click(page.getByRole("button", { name: /October 9, 2026/ }));
    // Orders were created every other day from October 1: the 3rd, 5th, 7th and 9th fall inside.
    await expect
      .element(page.getByRole("status", { name: "Orders shown" }))
      .toHaveTextContent("4 of 12 orders");
    expect(menuOpen()).toBe(true);

    // The editor's own operator, in the menu, beside the chip's in the bar.
    await userEvent.click(
      page.getByRole("dialog", { name: "Add filter" }).getByRole("combobox", { name: "Created operator" })
    );
    await userEvent.click(roleNamed("option", "is"));
    await userEvent.click(page.getByRole("button", { name: /October 5, 2026/ }));
    await pollFrames(menuOpen, false);
    await expect
      .element(page.getByRole("status", { name: "Orders shown" }))
      .toHaveTextContent("1 of 12 orders");
  });

  it("goes back to the field list on Escape from a day in the consumer's calendar, with the menu open", async () => {
    vi.setSystemTime(new Date("2026-10-12T12:00:00Z"));
    onTestFinished(() => {
      vi.useRealTimers();
    });
    mountFilterDemo("calendar");
    await openMenu();
    await userEvent.click(roleNamed("menuitem", "Created"));
    await expect.element(page.getByRole("grid")).toBeInTheDocument();
    // A single day's calendar, whose days leave Escape alone, as a range's do while no range is
    // in progress.
    await userEvent.click(
      page.getByRole("dialog", { name: "Add filter" }).getByRole("combobox", { name: "Created operator" })
    );
    await userEvent.click(roleNamed("option", "is"));
    await expect.element(page.getByRole("grid")).toBeInTheDocument();
    const day = page.getByRole("button", { name: /October 3, 2026/ }).element();
    if (!(day instanceof HTMLElement)) throw new Error("expected October 3's day");
    day.focus();
    await userEvent.keyboard("{Escape}");
    await expect.element(page.getByRole("menuitem", { name: "Created", exact: true })).toBeInTheDocument();
    // The kit's menu would close once the editor's exit ends, so the check waits for it.
    await finishMotion();
    expect({
      grid: page.getByRole("grid").query(),
      created: page.getByRole("menuitem", { name: "Created", exact: true }).query() !== null,
      menuOpen: menuOpen(),
    }).toEqual({ grid: null, created: true, menuOpen: true });
  });
});

describe("DataTableFilter nested overlay in the date editor", () => {
  it.each(HELP_LAYERS)(
    "closes only the app's %s on Escape inside it, and keeps the drilled editor and the menu",
    async (layer) => {
      mountEffect((container, key) => BrowserHost.mount(DateHelp, { layer }, container, { key }));
      await openMenu();
      await userEvent.click(roleNamed("menuitem", "Created"));
      await userEvent.click(roleNamed("button", "Date help"));
      const inside = page.getByRole("button", { name: "Inside help" });
      await expect.element(inside).toBeInTheDocument();
      htmlElement(inside.element(), "the Inside help button").focus();
      await userEvent.keyboard("{Escape}");
      await expect.poll(() => inside.query()).toBeNull();
      await finishMotion();
      expect({
        help: page.getByRole("dialog", { name: "Date help" }).query(),
        editor: page.getByRole("group", { name: "Created" }).query() !== null,
        menuOpen: menuOpen(),
      }).toEqual({ help: null, editor: true, menuOpen: true });
    }
  );
});

describe("DataTableFilter composed chips", () => {
  it("moves focus to the previous chip's Remove, then the Trigger, after keyboard removes", async () => {
    mountSuiteOrders({ initial: [...CUSTOMER_NORD, ...STATUS_THREE], chips: "subjectRemove" });
    roleNamed("button", "Remove Status filter").focus();
    await userEvent.keyboard("{Enter}");
    await expect.poll(() => page.getByRole("group", { name: "Status filter" }).query()).toBeNull();
    await expect.poll(active).toBe(roleNamed("button", "Remove Customer filter"));
    await userEvent.keyboard("{Enter}");
    await expect.poll(active).toBe(roleNamed("button", "Filter"));
  });
});

describe("DataTableFilter draft ownership", () => {
  const DISMISSED = [
    { id: "customer", value: { kind: "text", operator: "contains", values: ["aurora"] } },
    ...STATUS_PAID,
  ];

  /** Whether the button named `name` is disabled, natively or for assistive technology. */
  const disabled = (name: string) => {
    const button = roleNamed("button", name);
    return button.hasAttribute("disabled") || button.getAttribute("aria-disabled") === "true";
  };

  it.each([
    ["a Remove the bar disables", "Remove Customer filter"],
    ["a Clear the bar disables", "Clear filters"],
  ])("applies the typed text and keeps every filter on a press on %s", async (_name, press) => {
    // Fake timeouts: the typing pause runs out only when the test moves the clock past it.
    useFakeTimeouts();
    mountSuiteOrders({ initial: [...CUSTOMER_NORD, ...STATUS_PAID] });
    await clickHeld(roleNamed("button", "“nord”"));
    await pollFrames(() => focusIs("textbox", "Customer"), true);
    const customer = roleNamed("textbox", "Customer");
    if (!(customer instanceof HTMLInputElement)) throw new Error("expected the Customer input");
    await fillHeld(customer, "aurora");
    // Disabled after the draft, since a disabled bar disables the Value that opens the popover too.
    disableFromCode();
    await pollFrames(() => disabled(press), true);
    expect(popoverOpen("Customer")).toBe(true);
    expect(columnFilters()).toEqual([...CUSTOMER_NORD, ...STATUS_PAID]);

    await clickHeld(roleNamed("button", press));
    await pollFrames(() => popoverOpen("Customer"), false);
    await vi.advanceTimersByTimeAsync(1000);
    expect(columnFilters()).toEqual(DISMISSED);
  });
});
