// Two filter views over one state, a phone bar and a desktop bar, as an app draws them and hides one
// with CSS. Unit under test: which bar draws the open overlay. Oracle: one view over the state, where
// an overlay opens in the bar and takes focus.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import "../dist/styles.css";
import "../dist/themes.css";
import * as DataTableFilter from "../src/data-table-filter";
import {
  CUSTOMER_NORD,
  focusIs,
  htmlElement,
  settleOpen,
  STATUS_PAID,
  SUITE_FIELDS,
} from "./data-table-filter-suite-fixture";
import { mountEffect } from "./mount";

const Bar = Schema.Literals(["Phone", "Desktop"]);
const Shown = Schema.Struct({ Phone: Schema.Boolean, Desktop: Schema.Boolean });

const Message = UiSchema.TaggedEnum({
  Filter: { intent: DataTableFilter.Intent },
  Resized: {},
  LeftPhone: {},
});

const TwoBars = Html.component({
  name: "DataTableFilterTwoBars",
  props: Shown,
  model: Schema.Struct({ filter: DataTableFilter.State, shown: Shown, drawn: Schema.Array(Bar) }),
  message: Message,
}).make({
  init: ({ props }) => ({
    filter: DataTableFilter.makeState(SUITE_FIELDS.base, [...STATUS_PAID, ...CUSTOMER_NORD]),
    shown: props,
    drawn: ["Phone" as const, "Desktop" as const],
  }),
  update: {
    Filter: ($, { intent }) =>
      $.evolve({ filter: DataTableFilter.update(SUITE_FIELDS.base, $.model.filter, intent).state }),
    Resized: ($) => $.evolve({ shown: { Phone: false, Desktop: true } }),
    LeftPhone: ($) => $.evolve({ drawn: ["Desktop" as const] }),
  },
  view: (h, model) =>
    h.div.children(
      model.drawn.map((bar) =>
        h.section
          .key(bar)
          .attrs({ "aria-label": bar, style: model.shown[bar] ? undefined : "display: none" })
          .children(
            DataTableFilter.view(
              h,
              {
                key: bar,
                fields: SUITE_FIELDS.base,
                state: model.filter,
                toMsg: (intent) => Message.Filter({ intent }),
              },
              (filter) => filter.bar()
            )
          )
      ),
      h.input
        .attrs({ type: "hidden", "data-code": "edit amount" })
        .on(
          "change",
          Message.Filter({ intent: DataTableFilter.Intent.EditRequested({ fieldId: "amount" }) })
        ),
      h.input
        .attrs({ type: "hidden", "data-code": "close" })
        .on("change", Message.Filter({ intent: DataTableFilter.Intent.OpenChanged({ open: null }) })),
      h.input.attrs({ type: "hidden", "data-code": "hidden" }).on("change", Message.Resized()),
      h.input.attrs({ type: "hidden", "data-code": "removed" }).on("change", Message.LeftPhone())
    ),
});

const openAmount = (state: DataTableFilter.State) =>
  DataTableFilter.update(
    SUITE_FIELDS.base,
    state,
    DataTableFilter.Intent.EditRequested({ fieldId: "amount" })
  ).state;

/** A filter of its own, whose editor code has opened. */
const OtherFilter = Html.component({
  name: "DataTableFilterOther",
  model: Schema.Struct({ filter: DataTableFilter.State }),
  message: Message,
}).make({
  init: () => ({ filter: openAmount(DataTableFilter.makeState(SUITE_FIELDS.base)) }),
  update: {
    Filter: ($, { intent }) =>
      $.evolve({ filter: DataTableFilter.update(SUITE_FIELDS.base, $.model.filter, intent).state }),
    Resized: ($) => $.model,
    LeftPhone: ($) => $.model,
  },
  view: (h, { filter }) =>
    h.section.attr("aria-label", "Other").children(
      DataTableFilter.view(
        h,
        {
          key: "Other",
          fields: SUITE_FIELDS.base,
          state: filter,
          toMsg: (intent) => Message.Filter({ intent }),
        },
        (parts) => parts.bar()
      )
    ),
});

const mountTwoBars = (shown: typeof Shown.Type = { Phone: true, Desktop: true }) =>
  mountEffect((container, key) => BrowserHost.mount(TwoBars, shown, container, { key }));

/** Sends a message from code, without a press or a focus change. */
const fromCode = (what: "edit amount" | "close" | "hidden" | "removed") => {
  htmlElement(document.querySelector(`[data-code="${what}"]`), what).dispatchEvent(
    new Event("change", { bubbles: true })
  );
};

/** The bars that draw an open overlay, by its expanded opener. */
const openBars = () =>
  [...document.querySelectorAll("section")]
    .filter((bar) => bar.querySelector('[data-slot="data-table-filter-bar"] [aria-expanded="true"]') !== null)
    .map((bar) => bar.getAttribute("aria-label"));

const focusedBar = () => document.activeElement?.closest("section")?.getAttribute("aria-label");

describe("DataTableFilter with two views over one state", () => {
  it.each([
    { opener: "Filter", role: "searchbox", focused: "Search fields" },
    { opener: "Paid", role: "combobox", focused: "Search Status" },
    { opener: "Status operator", role: "option", focused: "is" },
  ] as const)(
    "opens $opener in the pressed bar only, with focus in it",
    async ({ opener, role, focused }) => {
      mountTwoBars();
      const desktop = page.getByRole("region", { name: "Desktop" });
      const control = opener === "Status operator" ? "combobox" : "button";
      await userEvent.click(desktop.getByRole(control, { name: opener, exact: true }));
      await settleOpen();
      await expect.poll(openBars).toEqual(["Desktop"]);
      await expect.poll(() => focusIs(role, focused)).toBe(true);
      expect(focusedBar()).toBe("Desktop");
    }
  );

  it("opens an editor code asks for in the bar that shows, when the request names no view", async () => {
    mountTwoBars({ Phone: false, Desktop: true });
    fromCode("edit amount");
    await expect.poll(() => focusIs("textbox", "Minimum")).toBe(true);
    await settleOpen();
    expect(openBars()).toEqual(["Desktop"]);
    expect(focusedBar()).toBe("Desktop");
  });

  it("keeps an editor code asks for in one bar while another filter's editor is open", async () => {
    mountEffect((container, key) => BrowserHost.mount(OtherFilter, {}, container, { key }));
    await expect.poll(openBars).toEqual(["Other"]);
    mountTwoBars();
    fromCode("edit amount");
    await expect.poll(focusedBar).toBe("Phone");
    fromCode("close");
    await expect.poll(openBars).toEqual(["Other"]);
    fromCode("edit amount");
    await expect.poll(focusedBar).toBe("Phone");
    await settleOpen();
    await expect.poll(openBars).toEqual(["Phone"]);
  });

  it.each(["hidden", "removed"] as const)(
    "moves an open editor to the other bar when its own is %s, where typing goes on",
    async (leaves) => {
      mountTwoBars({ Phone: true, Desktop: leaves === "removed" });
      const phone = page.getByRole("region", { name: "Phone" });
      await userEvent.click(phone.getByRole("button", { name: "Paid", exact: true }));
      await expect.poll(() => focusIs("combobox", "Search Status")).toBe(true);
      await userEvent.keyboard("dra");
      fromCode(leaves);
      await expect.poll(focusedBar).toBe("Desktop");
      expect(focusIs("combobox", "Search Status")).toBe(true);
      await userEvent.keyboard("ft");
      expect(document.activeElement).toHaveProperty("value", "draft");
      expect(openBars()).toEqual(["Desktop"]);
    }
  );
});
