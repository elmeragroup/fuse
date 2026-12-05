import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import "../dist/themes.css";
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

const TableMessage = UiSchema.TaggedEnum({ Widened: {} });

const Name = Schema.Literals(["label", "labelledby", "caption", "own-tabindex"]);

const MeterTable = Html.component({
  name: "TableTest",
  props: Schema.Struct({ name: Name }),
  model: Schema.Struct({ wide: Schema.Boolean }),
  message: TableMessage,
}).make({
  init: () => ({ wide: false }),
  update: { Widened: ($) => $.evolve({ wide: true }) },
  view: (h, model) => {
    const name = h.props.name;
    const table =
      name === "label"
        ? h.table.attr("aria-label", "Meter readings")
        : name === "labelledby"
          ? h.table.attr("aria-labelledby", "meter-heading")
          : name === "own-tabindex"
            ? h.table.attrs({ "aria-label": "Meter readings", tabindex: "0" })
            : h.table;
    return h.div.children(
      h.h2.attr("id", "meter-heading").children("Readings in Oslo"),
      h.button.attr("type", "button").on("click", TableMessage.Widened()).children("Before"),
      h.div
        .attr("style", model.wide ? "width: 1200px" : "width: 160px")
        .children(
          TableRoot(h, { element: table }).children(
            name === "caption" ? TableCaption(h).children("November readings") : null,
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
      h.button.attr("type", "button").children("After")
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

  it("leaves focus to a table that sets its own tabindex", async () => {
    mountTable("own-tabindex");
    await expect.element(page.getByRole("table", { name: "Meter readings" })).toBeVisible();
    expect(viewport().getAttribute("tabindex")).toBe("-1");
    button("Before").focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(page.getByRole("table", { name: "Meter readings" }).element());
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
      }).children(
        VerticalTableRow(h).children(
          VerticalTableKey(h, { element: h.th.attr("scope", "row") }).children("Address"),
          VerticalTableValue(h).children("Storgata 1")
        ),
        VerticalTableRow(h, { hidden: true }).children(
          VerticalTableKey(h, { element: h.td }).children("Hidden"),
          VerticalTableValue(h).children("Not shown")
        )
      )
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
