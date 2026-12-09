import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { nextFrames } from "../../fuse/test/animation-frames.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import type { TagBuilder } from "../src/internal/styled";
import {
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRoot,
  TableRow,
  VerticalTableBody,
  VerticalTableHeader,
  VerticalTableKey,
  VerticalTableRoot,
  VerticalTableRow,
  VerticalTableValue,
} from "../src/table";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's table.browser.test.tsx: a table wider than its box makes the
// viewport a tab stop, a `group` named by the table's `aria-labelledby` or `aria-label`, else by its
// caption, that the arrow keys scroll; the stop goes when the box widens to fit; a table with its own
// `tabindex` keeps focus to itself; and a VerticalTable draws its data rows before its children,
// hides a hidden row, swaps a loading cell for a skeleton and takes a row-header key.

const TableMessage = UiSchema.TaggedEnum({ Widened: {}, Renamed: {}, TookFocus: {} });

const Name = Schema.Literals([
  "label",
  "labelledby",
  "caption",
  "own-tabindex",
  "forwarded-tabindex",
  "forwarded-label",
  "remounted-table",
  "wrapped-table",
]);

const MeterTable = Html.component({
  name: "TableTest",
  props: Schema.Struct({ name: Name }),
  model: Schema.Struct({ wide: Schema.Boolean, renamed: Schema.Boolean, ownsFocus: Schema.Boolean }),
  message: TableMessage,
}).make({
  init: () => ({ wide: false, renamed: false, ownsFocus: false }),
  update: {
    Widened: ($) => $.evolve({ wide: true }),
    Renamed: ($) => $.evolve({ renamed: () => true }),
    TookFocus: ($) => $.evolve({ ownsFocus: () => true }),
  },
  view: (h, model) => {
    const name = h.props.name;
    const table =
      name === "label"
        ? h.table.attrs({
            "aria-label": model.renamed ? "Readings by month" : "Meter readings",
            tabindex: model.ownsFocus ? "0" : undefined,
          })
        : name === "labelledby"
          ? h.table.attr("aria-labelledby", "meter-heading")
          : name === "own-tabindex"
            ? h.table.attrs({ "aria-label": "Meter readings", tabindex: "0" })
            : name === "forwarded-tabindex"
              ? h.table.forward((node) => node.attrs({ "aria-label": "Meter readings", tabindex: "0" }))
              : name === "forwarded-label"
                ? h.table.forward((node) => node.attr("aria-label", "Meter readings"))
                : name === "remounted-table"
                  ? h.table
                      .attr("aria-label", model.renamed ? "Readings by month" : "Meter readings")
                      .attr("tabindex", model.ownsFocus ? "0" : undefined)
                      .forward((node) => node.key(model.ownsFocus ? "interactive" : "static"))
                  : name === "wrapped-table"
                    ? h.table
                        .attr("aria-label", "Meter readings")
                        .forward((node) => h.div.attr("data-testid", "table-frame").children(node))
                    : h.table;
    return h.div.children(
      h.h2.attr("id", "meter-heading").children("Readings in Oslo"),
      h.button.attr("type", "button").on("click", TableMessage.Widened()).children("Before"),
      h.div.attr("style", model.wide ? "width: 1200px" : "width: 160px").children(
        TableRoot(h, { element: table }).children(
          name === "caption"
            ? TableCaption(h, {
                element: h.caption.attr("id", model.renamed ? "november-caption" : undefined),
              }).children("November readings")
            : null,
          TableHeader(h).children(
            TableRow(h).children(
              TableHead(h).children("Month"),
              TableHead(h, { element: h.th.attr("scope", "colgroup") }).children("Reading"),
              TableHead(h).children("Meter")
            )
          ),
          TableBody(h).children(
            TableRow(h, { element: h.tr.attr("data-state", "selected") }).children(
              TableCell(h).children("March"),
              TableCell(h).children("1 234 kWh"),
              TableCell(h).children("707057500012345678")
            )
          )
        )
      ),
      h.button.attr("type", "button").children("After"),
      h.button.attr("type", "button").on("click", TableMessage.Renamed()).children("Rename"),
      h.button.attr("type", "button").on("click", TableMessage.TookFocus()).children("Own focus")
    );
  },
});

const mountTable = (name: typeof Name.Type) =>
  mountEffect((container, key) => BrowserHost.mount(MeterTable, { name }, container, { key }));

function viewport(): HTMLElement {
  const found = document.querySelector<HTMLElement>('[data-slot="table-viewport"]');
  if (found === null) throw new Error("Expected the table's viewport");
  return found;
}

function button(name: string): HTMLElement {
  const found = page.getByRole("button", { name, exact: true }).element();
  if (!(found instanceof HTMLElement)) throw new Error(`Expected a button named ${name}`);
  return found;
}

const stop = () => [viewport().getAttribute("tabindex"), viewport().getAttribute("role")];

describe("Table", () => {
  it("puts a table wider than its box in the tab order as a named group the arrow keys scroll", async () => {
    const { host } = mountTable("label");
    await expect.poll(stop).toEqual(["0", "group"]);
    expect(page.getByRole("group", { name: "Meter readings" }).element()).toBe(viewport());
    await assertNoAxeViolations(host);
    button("Before").focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(viewport());
    await userEvent.keyboard("{ArrowRight}");
    await expect.poll(() => viewport().scrollLeft).toBeGreaterThan(0);
  });

  it.each([
    ["labelledby", "Readings in Oslo"],
    ["caption", "November readings"],
  ] as const)("names the scrolling viewport by the table's %s", async (name, label) => {
    const { host } = mountTable(name);
    await expect.poll(stop).toEqual(["0", "group"]);
    expect(page.getByRole("group", { name: label }).element()).toBe(viewport());
    await assertNoAxeViolations(host);
  });

  it("drops the stop when the box widens to fit the table", async () => {
    mountTable("label");
    await expect.poll(stop).toEqual(["0", "group"]);
    await userEvent.click(button("Before"));
    await expect.poll(stop).toEqual([null, null]);
  });

  it("follows a new aria-label on the table", async () => {
    mountTable("label");
    await expect.poll(stop).toEqual(["0", "group"]);
    await userEvent.click(button("Rename"));
    await expect.poll(() => viewport().getAttribute("aria-label")).toBe("Readings by month");
    expect(page.getByRole("group", { name: "Readings by month" }).element()).toBe(viewport());
  });

  it("follows a new id on the caption", async () => {
    mountTable("caption");
    await expect.poll(stop).toEqual(["0", "group"]);
    await userEvent.click(button("Rename"));
    await expect.poll(() => viewport().getAttribute("aria-labelledby")).toBe("november-caption");
    expect(page.getByRole("group", { name: "November readings" }).element()).toBe(viewport());
  });

  it("drops the stop's role and name when the table takes its own tabindex", async () => {
    mountTable("label");
    await expect.poll(stop).toEqual(["0", "group"]);
    await userEvent.click(button("Own focus"));
    await expect.poll(stop).toEqual(["-1", null]);
    expect(viewport().getAttribute("aria-label")).toBeNull();
    expect(viewport().getAttribute("aria-labelledby")).toBeNull();
  });

  // A consumer may move a rendered tree into another document, as into a window it pops out.
  it("cancels a pending measure in the window that scheduled it after the table moves to another document", async () => {
    const { host, stop: unmount } = mountTable("label");
    await expect.poll(stop).toEqual(["0", "group"]);
    const frame = document.createElement("iframe");
    document.body.append(frame);
    onTestFinished(() => {
      frame.remove();
    });
    const other = frame.contentDocument;
    if (other === null) throw new Error("expected a same-origin frame");
    // The frame's layout may resize the table, which schedules a measure before the spies watch. The
    // resize observer runs after a frame's animation callbacks and the measure on the frame after it,
    // so the third frame starts with no measure pending.
    await nextFrames(3);
    const request = vi.spyOn(window, "requestAnimationFrame");
    const cancel = vi.spyOn(window, "cancelAnimationFrame");
    onTestFinished(() => {
      request.mockRestore();
      cancel.mockRestore();
    });
    // A change to a style below the viewport schedules a measure on this window's next frame, once
    // the mutation observer runs at the end of this task's microtasks.
    page.getByRole("table").element().setAttribute("style", "color: inherit");
    await Promise.resolve();
    const requested: ReadonlyArray<number> = request.mock.results.flatMap((result) =>
      result.type === "return" ? [result.value] : []
    );
    expect(requested).toHaveLength(1);
    other.body.append(host);
    await unmount();
    expect(cancel).toHaveBeenCalledWith(requested[0]);
  });

  it("leaves focus to a table that sets its own tabindex", async () => {
    mountTable("own-tabindex");
    await expect.element(page.getByRole("table", { name: "Meter readings" })).toBeVisible();
    expect(viewport().getAttribute("tabindex")).toBe("-1");
    button("Before").focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(page.getByRole("table", { name: "Meter readings" }).element());
  });

  it("names the scrolling stop after a table that sets its name in a forward hook", async () => {
    mountTable("forwarded-label");
    await expect.poll(stop).toEqual(["0", "group"]);
    expect(page.getByRole("group", { name: "Meter readings", exact: true }).elements()).toHaveLength(1);
  });

  it("leaves focus to a table that sets its tabindex in a forward hook", async () => {
    mountTable("forwarded-tabindex");
    const table = page.getByRole("table", { name: "Meter readings" });
    await expect.element(table).toHaveAttribute("tabindex", "0");
    await expect.poll(() => viewport().getAttribute("tabindex")).not.toBeNull();
    button("Before").focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(table.element());
  });

  it("follows a table that a forward hook replaces with a new key", async () => {
    mountTable("remounted-table");
    await expect.poll(stop).toEqual(["0", "group"]);
    const original = page.getByRole("table", { name: "Meter readings" }).element();

    await userEvent.click(button("Own focus"));
    const table = page.getByRole("table", { name: "Meter readings" }).element();
    expect(table).not.toBe(original);
    expect(table).toHaveAttribute("tabindex", "0");
    await expect.poll(stop).toEqual(["-1", null]);
  });

  it("keeps the stop for a table that a forward hook wraps in an element of its own", async () => {
    mountTable("wrapped-table");
    await expect.element(page.getByTestId("table-frame")).toBeInTheDocument();
    await expect.poll(stop).toEqual(["0", "group"]);
    expect(page.getByRole("group", { name: "Meter readings", exact: true }).element()).toBe(viewport());
  });

  it('writes `scope="col"` on a column header unless it sets its own, and marks a selected row', async () => {
    mountTable("label");
    await expect.element(page.getByRole("table", { name: "Meter readings" })).toBeVisible();
    const headers = [...document.querySelectorAll('[data-slot="table-head"]')];
    expect(headers.map((header) => header.getAttribute("scope"))).toEqual(["col", "colgroup", "col"]);
    const row = page.getByRole("row", { name: /March/ }).element();
    expect(row.getAttribute("data-state")).toBe("selected");
    expect(getComputedStyle(row).backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
  });
});

const ShelfMessage = UiSchema.TaggedEnum({ Swapped: {} });

/**
 * Two unkeyed tables wider than their boxes in one view, then two keyed ones whose order the
 * model swaps, each named by its own `aria-label`.
 */
const Shelf = Html.component({
  name: "TableShelfTest",
  model: Schema.Struct({ swapped: Schema.Boolean }),
  message: ShelfMessage,
}).make({
  init: () => ({ swapped: false }),
  update: { Swapped: ($) => $.evolve({ swapped: (swapped) => !swapped }) },
  view: (h, model) => {
    const table = (label: string, element: TagBuilder<typeof ShelfMessage.Type, never, "table"> = h.table) =>
      TableRoot(h, { element: element.attr("aria-label", label) }).children(
        TableBody(h).children(
          TableRow(h).children(TableCell(h).children("707057500012345678 707057500012345678"))
        )
      );
    // The keyed tables are siblings, so the key each sets on its `<table>` matches its container.
    const keyed = ["Water", "Heat"].map((label) => table(label, h.table.key(label)));
    return h.div
      .attr("style", "width: 120px")
      .children(
        h.button.attr("type", "button").on("click", ShelfMessage.Swapped()).children("Swap"),
        h.div.children(table("Power"), table("Gas")),
        h.div.children(...(model.swapped ? keyed.toReversed() : keyed))
      );
  },
});

/** Each viewport's stop, as `[its table's name, tabindex, role, aria-label]`. */
const stops = () =>
  [...document.querySelectorAll<HTMLElement>('[data-slot="table-viewport"]')].map((element) => [
    element.querySelector("table")?.getAttribute("aria-label"),
    element.getAttribute("tabindex"),
    element.getAttribute("role"),
    element.getAttribute("aria-label"),
  ]);

describe("Tables in one view", () => {
  it("gives each table, keyed or not, its own stop, and moves a keyed table's container with it", async () => {
    const { host } = mountEffect((container, key) => BrowserHost.mount(Shelf, {}, container, { key }));
    const expected = (order: ReadonlyArray<string>) => order.map((label) => [label, "0", "group", label]);
    await expect.poll(stops).toEqual(expected(["Power", "Gas", "Water", "Heat"]));
    const containerOf = (label: string) =>
      page.getByRole("table", { name: label }).element().closest('[data-slot="table-container"]');
    const water = containerOf("Water");
    await userEvent.click(button("Swap"));
    await expect.poll(stops).toEqual(expected(["Power", "Gas", "Heat", "Water"]));
    expect(containerOf("Water")).toBe(water);
    await assertNoAxeViolations(host);
  });
});

const Facts = Html.component({
  name: "VerticalTableTest",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    VerticalTableRoot(h).children(
      VerticalTableHeader({ element: h.h3.attr("id", "facts-heading") }).children("Meter"),
      VerticalTableBody(h, {
        table: h.table.attr("aria-labelledby", "facts-heading"),
        data: [
          { id: "number", label: "Meter number", value: "707057500012345678" },
          { id: "next", label: "Next reading", value: "Soon", loading: true },
        ],
        children: [
          VerticalTableRow(h).children(
            VerticalTableKey(h, { element: h.th.attr("scope", "row"), children: "Address" }),
            VerticalTableValue(h, { children: "Storgata 1" })
          ),
          VerticalTableRow(h, { hidden: true }).children(
            VerticalTableKey(h, { element: h.td, children: "Hidden" }),
            VerticalTableValue(h, { children: "Not shown" })
          ),
        ],
      })
    ),
});

describe("VerticalTable", () => {
  it("draws its data rows before its children, names its table from the header, and takes a row-header key", async () => {
    const { host } = mountEffect((container, key) => BrowserHost.mount(Facts, {}, container, { key }));
    const table = page.getByRole("table", { name: "Meter" });
    await expect.element(table).toBeVisible();
    expect(page.getByRole("heading", { level: 3, name: "Meter" }).element().getAttribute("data-slot")).toBe(
      "vertical-table-header"
    );
    const rows = [...table.element().querySelectorAll("tbody > tr")];
    expect(rows.map((row) => row.firstElementChild?.textContent)).toEqual([
      "Meter number",
      "Next reading",
      "Address",
      "Hidden",
    ]);
    expect(page.getByRole("rowheader", { name: "Address" }).element().getAttribute("data-slot")).toBe(
      "table-cell"
    );
    await assertNoAxeViolations(host);
  });

  it("hides a hidden row and swaps a loading value for a skeleton hidden from assistive technology", async () => {
    mountEffect((container, key) => BrowserHost.mount(Facts, {}, container, { key }));
    await expect.element(page.getByText("Meter number")).toBeVisible();
    await expect.element(page.getByText("Not shown")).not.toBeVisible();
    expect(page.getByText("Soon").elements()).toEqual([]);
    const skeleton = document.querySelector('[data-slot="skeleton"]');
    expect(skeleton?.getAttribute("aria-hidden")).toBe("true");
    expect(skeleton?.closest("tr")?.firstElementChild?.textContent).toBe("Next reading");
  });
});
