import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import * as DataTable from "../src/data-table";
import { LocaleProvider, SupportedLocaleSchema } from "../src/locale-provider";
import { ORDERS, ordersOf, mountRows } from "./data-table-rows-fixture";
import type { Order } from "./data-table-rows-fixture";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's data-table.browser.test.tsx and its fixtures: the sorting
// table's header, `aria-sort` and row order, the paged table's status region, moves, focus and
// page-size select, the empty known total, and the provider locale's names. The loading, empty and
// server-paged cases take React Fuse's `DataTable.Content` and `DataTable.Pagination` as the oracle:
// skeleton rows as many as the page size and at most ten, `aria-busy` on the table, the empty row
// across the columns, and "Page N" with Last disabled for an unknown total. A plain cell takes
// TanStack's default cell, `value?.toString?.()`, as its oracle, and the pager at the largest safe
// page index takes the reducer's rule that no move lands past it. A server total that shrank under
// a later page takes the decided rule in the compatibility record as its oracle: the last page shows
// as loading with Last open, and its rows draw once Last asks for it.

/** A sortable Customer column and an unsortable Amount column, as React Fuse's registered columns. */
const Sorted = DataTable.define<Order>()({
  getRowId: (order) => String(order.id),
  columns: [
    { id: "customer", name: "Customer", header: DataTable.sortHeader, cell: DataTable.text() },
    {
      id: "amount",
      name: "Amount",
      sortable: false,
      cell: DataTable.number({ maximumFractionDigits: 1 }),
    },
  ],
  sorting: {},
});

/** A plain Customer column, paged on the client. */
const Paged = DataTable.define<Order>()({
  getRowId: (order) => String(order.id),
  columns: [{ id: "customer", name: "Customer" }],
  pagination: {},
});

/** A plain Customer column with an Amount column, not paged. */
const Plain = DataTable.define<Order>()({
  getRowId: (order) => String(order.id),
  columns: [
    { id: "customer", name: "Customer" },
    { id: "amount", name: "Amount" },
  ],
});

/**
 * Headers that draw only a hidden icon: a sortable Customer column whose sort button shows a dot,
 * and an unsortable Amount column that shows a star.
 */
const IconHeaders = DataTable.define<Order>()({
  getRowId: (order) => String(order.id),
  columns: [
    {
      id: "customer",
      name: "Customer",
      header: (h, { sortButton }) => sortButton(h.span.attr("aria-hidden", "true").children("\u25cf")),
    },
    {
      id: "amount",
      name: "Amount",
      sortable: false,
      header: (h) => h.span.attr("aria-hidden", "true").children("\u2605"),
    },
  ],
  sorting: {},
});

/** A plain Tags column, whose cells hold arrays. */
const Tagged = DataTable.define<Order>()({
  getRowId: (order) => String(order.id),
  columns: [
    { id: "customer", name: "Customer" },
    { id: "tags", name: "Tags" },
  ],
});

/**
 * Plain columns whose values TanStack's default cell writes through their own `toString`: none
 * callable, a symbol's, and an array's own.
 */
const OddCells = DataTable.define<Order>()({
  getRowId: (order) => String(order.id),
  columns: [
    { id: "none", name: "None", accessor: () => ({ toString: null }) },
    { id: "symbol", name: "Symbol", accessor: () => Symbol("mark") },
    { id: "list", name: "List", accessor: () => Object.assign(["a", "b"], { toString: () => "a and b" }) },
  ],
});

/** A plain Customer column, paged by a server that counts nothing. */
const ServerPaged = DataTable.define<Order>()({
  getRowId: (order) => String(order.id),
  columns: [{ id: "customer", name: "Customer" }],
  pagination: { manual: true },
});

const Scenario = Schema.Literals([
  "sorted",
  "paged",
  "pagedOddSizes",
  "pagedTwice",
  "pagedEmpty",
  "loading",
  "loadingPaged",
  "empty",
  "server",
  "iconHeaders",
  "tagged",
  "oddCells",
  "serverFar",
  "serverShrunk",
]);
type Scenario = typeof Scenario.Type;

const TableProps = Schema.Struct({
  scenario: Scenario,
  provider: Schema.NullOr(SupportedLocaleSchema),
  pageSize: Schema.Finite,
});
type TableOptions = typeof TableProps.Type;

const TableMessage = UiSchema.TaggedEnum({ Table: { intent: DataTable.Intent } });

/** The definition, the source and the content options of a scenario at a page index. */
const scenarioOf = (scenario: Scenario, pageIndex: number) => {
  switch (scenario) {
    case "sorted":
      return { definition: Sorted, source: { data: ORDERS }, loading: false, empty: undefined };
    case "paged":
      return { definition: Paged, source: { data: ordersOf(25) }, loading: false, empty: undefined };
    case "pagedOddSizes":
      return {
        definition: Paged,
        source: { data: ordersOf(25) },
        loading: false,
        empty: undefined,
        pageSizes: [0, -5, 2.5, Number.NaN, 25],
      };
    case "pagedTwice":
      return {
        definition: Paged,
        source: { data: ordersOf(25) },
        loading: false,
        empty: undefined,
        twice: true,
      };
    case "pagedEmpty":
      return { definition: Paged, source: { data: [] }, loading: false, empty: undefined };
    case "loading":
      return { definition: Plain, source: { data: [] }, loading: true, empty: undefined };
    case "loadingPaged":
      return { definition: Paged, source: { data: [] }, loading: true, empty: undefined };
    case "empty":
      return { definition: Plain, source: { data: [] }, loading: false, empty: "No invoices this month." };
    case "server":
      // Page 1 to 3 has more, page 4 is the last, of ten rows each.
      return {
        definition: ServerPaged,
        source: {
          data: ordersOf(10),
          total: { kind: "unknown", hasMore: pageIndex < 3 } satisfies DataTable.PaginationTotal,
        },
        loading: false,
        empty: undefined,
      };
    case "iconHeaders":
      return { definition: IconHeaders, source: { data: ORDERS }, loading: false, empty: undefined };
    case "tagged":
      return { definition: Tagged, source: { data: ORDERS }, loading: false, empty: undefined };
    case "oddCells":
      return { definition: OddCells, source: { data: ORDERS.slice(0, 1) }, loading: false, empty: undefined };
    case "serverFar":
      // A cursor server that always has more, at the largest safe page index.
      return {
        definition: ServerPaged,
        source: {
          data: ordersOf(10),
          total: { kind: "unknown", hasMore: true } satisfies DataTable.PaginationTotal,
        },
        loading: false,
        empty: undefined,
      };
    case "serverShrunk":
      // A server whose total shrank to two pages of ten under the state's page 9, which it answers
      // with no rows.
      return {
        definition: ServerPaged,
        source: {
          data: pageIndex < 2 ? ordersOf(10) : [],
          total: { kind: "known", pageCount: 2 } satisfies DataTable.PaginationTotal,
        },
        loading: false,
        empty: undefined,
      };
  }
};

/** The page index a scenario's state starts at. */
const firstPageIndex = (scenario: Scenario): number => {
  switch (scenario) {
    case "serverFar":
      return Number.MAX_SAFE_INTEGER;
    case "serverShrunk":
      return 8;
    default:
      return 0;
  }
};

const Table = Html.component({
  name: "DataTableHarness",
  props: TableProps,
  model: Schema.Struct({ table: DataTable.State }),
  message: TableMessage,
}).make({
  init: ({ props }) => {
    const table = DataTable.makeState({ pageSize: props.pageSize });
    return {
      table: { ...table, pagination: { ...table.pagination, pageIndex: firstPageIndex(props.scenario) } },
    };
  },
  update: {
    Table: ($, { intent }) => {
      const { definition, source } = scenarioOf($.props.scenario, $.model.table.pagination.pageIndex);
      return $.evolve({ table: DataTable.update(definition, source, $.model.table, intent) });
    },
  },
  view: (h, model) => {
    const scenario = scenarioOf(h.props.scenario, model.table.pagination.pageIndex);
    const { definition, source, loading, empty } = scenario;
    const pageSizes = "pageSizes" in scenario ? scenario.pageSizes : undefined;
    const snapshot = DataTable.derive(definition, source, model.table);
    const table = DataTable.view(
      h,
      { definition, snapshot, toMsg: (intent) => TableMessage.Table({ intent }) },
      (parts) =>
        h.div.children(
          "twice" in scenario ? parts.pagination({ key: "above" }) : null,
          parts.content({ label: "Orders", loading, empty }),
          snapshot.pageStatus === undefined
            ? null
            : parts.pagination("twice" in scenario ? { pageSizes, key: "below" } : { pageSizes })
        )
    );
    const { provider } = h.props;
    return provider === null ? table : LocaleProvider(h, { props: { locale: provider }, view: () => table });
  },
});

const mount = (options: Partial<TableOptions> = {}) =>
  mountEffect((container, key) =>
    BrowserHost.mount(Table, { scenario: "sorted", provider: null, pageSize: 10, ...options }, container, {
      key,
    })
  );

const named = (role: "button" | "cell" | "columnheader" | "combobox", name: string): HTMLElement => {
  const element = page.getByRole(role, { name, exact: true }).element();
  if (!(element instanceof HTMLElement)) throw new Error(`expected ${role} ${name}`);
  return element;
};

const pageButtons = () => ({
  first: named("button", "Go to first page"),
  previous: named("button", "Go to previous page"),
  next: named("button", "Go to next page"),
  last: named("button", "Go to last page"),
});

/** The first, previous, next and last buttons' disabled state, native or `aria-disabled`. */
const disabledMoves = (): ReadonlyArray<boolean> =>
  Object.values(pageButtons()).map(
    (control) => control.hasAttribute("disabled") || control.getAttribute("aria-disabled") === "true"
  );

const statusRegion = (): HTMLElement => {
  const element = page.getByRole("status").element();
  if (!(element instanceof HTMLElement)) throw new Error("expected one status region");
  return element;
};

const bodyRows = (): ReadonlyArray<HTMLTableRowElement> => [
  ...document.querySelectorAll<HTMLTableRowElement>("tbody > tr"),
];

describe("DataTable sorting", () => {
  it("draws the sort button in the sortable header, formats the number cell, and moves aria-sort with each press", async () => {
    const { host } = mount();
    await expect.element(page.getByRole("columnheader", { name: "Customer" })).toBeInTheDocument();

    expect(named("button", "Customer").closest("th")).toBe(named("columnheader", "Customer"));
    expect(named("button", "Customer").getAttribute("data-slot")).toBe("data-table-sort-button");
    expect(named("cell", "1,234.5")).toBeInstanceOf(HTMLTableCellElement);
    expect(named("columnheader", "Customer").getAttribute("aria-sort")).toBe("none");
    expect(named("columnheader", "Amount").hasAttribute("aria-sort")).toBe(false);
    await assertNoAxeViolations(host);

    await userEvent.click(named("button", "Customer"));
    await expect
      .element(page.getByRole("columnheader", { name: "Customer" }))
      .toHaveAttribute("aria-sort", "ascending");
    expect(bodyRows()[0]?.textContent).toContain("Alta");

    await userEvent.click(named("button", "Customer"));
    await expect
      .element(page.getByRole("columnheader", { name: "Customer" }))
      .toHaveAttribute("aria-sort", "descending");
    expect(bodyRows()[0]?.textContent).toContain("Oslo");
  });
});

describe("DataTable pagination", () => {
  it("navigates a known total, announces it through one persistent status region, and disables the moves its position rules out", async () => {
    const { host } = mount({ scenario: "paged" });
    await expect.element(page.getByText("Page 1 of 3", { exact: true })).toBeVisible();
    const region = statusRegion();
    expect(region.getAttribute("data-slot")).toBe("data-table-page-status");
    expect(disabledMoves()).toEqual([true, true, false, false]);
    await assertNoAxeViolations(host);

    await userEvent.click(pageButtons().next);
    await expect.element(page.getByText("Page 2 of 3", { exact: true })).toBeVisible();
    expect(statusRegion()).toBe(region);
    expect(named("cell", "Customer 11")).toBeInstanceOf(HTMLTableCellElement);

    await userEvent.click(pageButtons().last);
    await expect.element(page.getByText("Page 3 of 3", { exact: true })).toBeVisible();
    expect(disabledMoves()).toEqual([false, false, true, true]);

    await userEvent.click(pageButtons().first);
    await expect.element(page.getByText("Page 1 of 3", { exact: true })).toBeVisible();
  });

  it("keeps focus on a move button that reaching the last page disables", async () => {
    mount({ scenario: "paged" });
    await expect.element(page.getByText("Page 1 of 3", { exact: true })).toBeVisible();

    pageButtons().next.focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByText("Page 2 of 3", { exact: true })).toBeVisible();
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByText("Page 3 of 3", { exact: true })).toBeVisible();

    const next = pageButtons().next;
    expect(document.activeElement).toBe(next);
    expect(next.hasAttribute("disabled")).toBe(false);
    expect(next.getAttribute("aria-disabled")).toBe("true");
    await userEvent.keyboard("{Enter}");
    expect(statusRegion().textContent).toBe("Page 3 of 3");
  });

  it("shows an empty known total as page 1 of 1 with every move disabled", async () => {
    mount({ scenario: "pagedEmpty" });
    await expect.element(page.getByText("Page 1 of 1", { exact: true })).toBeVisible();
    expect(disabledMoves()).toEqual([true, true, true, true]);
    expect(named("cell", "No results.")).toBeInstanceOf(HTMLTableCellElement);
  });

  it("changes the page size through the labeled rows-per-page select", async () => {
    mount({ scenario: "paged" });
    await expect.element(page.getByText("Page 1 of 3", { exact: true })).toBeVisible();

    await userEvent.click(named("combobox", "Rows per page"));
    await userEvent.click(page.getByRole("option", { name: "25", exact: true }));
    await expect.element(page.getByText("Page 1 of 1", { exact: true })).toBeVisible();
    expect(named("cell", "Customer 25")).toBeInstanceOf(HTMLTableCellElement);
  });

  it("offers only whole page sizes above zero, with the current one", async () => {
    mount({ scenario: "pagedOddSizes" });
    await expect.element(page.getByText("Page 1 of 3", { exact: true })).toBeVisible();

    await userEvent.click(named("combobox", "Rows per page"));
    await expect.element(page.getByRole("option", { name: "25", exact: true })).toBeVisible();
    expect(
      page
        .getByRole("option")
        .elements()
        .map((option) => option.textContent)
    ).toEqual(["10", "25"]);
  });

  it("draws a pager above and below the table, each opening its own rows-per-page list", async () => {
    mount({ scenario: "pagedTwice" });
    await expect.element(page.getByText("Page 1 of 3", { exact: true }).first()).toBeVisible();
    const [above, below] = page.getByRole("combobox", { name: "Rows per page" }).elements();
    if (!(above instanceof HTMLElement) || !(below instanceof HTMLElement))
      throw new Error("expected two pagers");

    await userEvent.click(below);
    await expect.element(page.getByRole("listbox")).toBeVisible();
    expect(page.getByRole("listbox").elements()).toHaveLength(1);
    expect(below.getAttribute("aria-expanded")).toBe("true");
    expect(above.getAttribute("aria-expanded")).toBe("false");

    await userEvent.click(page.getByRole("option", { name: "25", exact: true }));
    await expect.element(page.getByText("Page 1 of 1", { exact: true }).first()).toBeVisible();
    expect(page.getByText("Page 1 of 1", { exact: true }).elements()).toHaveLength(2);
  });

  it("names its controls in the provider locale", async () => {
    mount({ scenario: "paged", provider: "nb-NO" });
    await expect.element(page.getByText("Side 1 av 3", { exact: true })).toBeVisible();
    expect(named("combobox", "Rader per side")).toBeInstanceOf(HTMLElement);
    expect(named("button", "Gå til neste side").getAttribute("aria-disabled")).toBeNull();
  });

  it("disables Next at the largest safe page index, though the server has more", async () => {
    mount({ scenario: "serverFar" });
    await expect.element(page.getByText("Page 9007199254740992", { exact: true })).toBeVisible();
    expect(disabledMoves()).toEqual([false, false, true, true]);
  });

  it("reads an unknown total as Page N, keeps Last disabled, and takes Next from hasMore", async () => {
    mount({ scenario: "server" });
    await expect.element(page.getByText("Page 1", { exact: true })).toBeVisible();
    expect(disabledMoves()).toEqual([true, true, false, true]);

    for (const shown of ["Page 2", "Page 3", "Page 4"]) {
      await userEvent.click(pageButtons().next);
      await expect.element(page.getByText(shown, { exact: true })).toBeVisible();
    }
    expect(disabledMoves()).toEqual([false, false, true, true]);
  });
});

describe("DataTable page bounds", () => {
  it("shows the last page of a server total that shrank under a later page as loading, and draws its rows once Last asks for it", async () => {
    mount({ scenario: "serverShrunk" });
    const table = page.getByRole("table", { name: "Orders" });
    await expect.element(table).toHaveAttribute("aria-busy", "true");
    expect(statusRegion()).toHaveTextContent("Page 2 of 2");
    expect(bodyRows().map((row) => row.getAttribute("data-slot"))).toEqual(
      Array.from({ length: 10 }, () => "data-table-skeleton-row")
    );
    expect(disabledMoves()).toEqual([false, false, true, false]);

    await userEvent.click(pageButtons().last);
    await expect.element(page.getByRole("cell", { name: "Customer 1", exact: true })).toBeVisible();
    expect(table.element().hasAttribute("aria-busy")).toBe(false);
    expect(bodyRows()).toHaveLength(10);
    expect(statusRegion()).toHaveTextContent("Page 2 of 2");
    expect(disabledMoves()).toEqual([false, false, true, true]);
  });
});

describe("DataTable loading and empty", () => {
  it("marks the table busy and draws five skeleton rows across the columns without paging", async () => {
    const { host } = mount({ scenario: "loading" });
    await expect.element(page.getByRole("table", { name: "Orders" })).toHaveAttribute("aria-busy", "true");
    const rows = bodyRows();
    expect(rows).toHaveLength(5);
    for (const row of rows) {
      expect(row.getAttribute("data-slot")).toBe("data-table-skeleton-row");
      expect(row.querySelectorAll('td > [data-slot="skeleton"]')).toHaveLength(2);
    }
    await assertNoAxeViolations(host);
  });

  it.each([
    [5, 5],
    [25, 10],
  ])("draws as many skeleton rows as a page size of %i, at most ten: %i", async (pageSize, rows) => {
    mount({ scenario: "loadingPaged", pageSize });
    await expect.element(page.getByRole("table", { name: "Orders" })).toHaveAttribute("aria-busy", "true");
    expect(bodyRows()).toHaveLength(rows);
  });

  it("draws the empty row across the columns with its own text, and is not busy", async () => {
    mount({ scenario: "empty" });
    await expect.element(page.getByRole("cell", { name: "No invoices this month." })).toBeInTheDocument();
    const cell = named("cell", "No invoices this month.");
    expect(cell.getAttribute("colspan")).toBe("2");
    expect(cell.closest("tr")?.getAttribute("data-slot")).toBe("data-table-empty-row");
    expect(page.getByRole("table", { name: "Orders" }).element().hasAttribute("aria-busy")).toBe(false);
  });
});

describe("DataTable headers and plain cells", () => {
  it("names a header, and its sort button, by the column's name when the header draws only a hidden icon", async () => {
    const { host } = mount({ scenario: "iconHeaders" });
    await expect
      .element(page.getByRole("columnheader", { name: "Customer", exact: true }))
      .toBeInTheDocument();
    expect(named("button", "Customer").closest("th")).toBe(named("columnheader", "Customer"));
    expect(named("columnheader", "Amount")).toBeInstanceOf(HTMLTableCellElement);
    await assertNoAxeViolations(host);
  });

  it("writes a plain cell through the value's own callable toString, and nothing without one", async () => {
    mount({ scenario: "oddCells" });
    await expect.element(page.getByRole("cell", { name: "a and b", exact: true })).toBeInTheDocument();
    expect(
      bodyRows()[0]
        ?.querySelectorAll("td")
        .values()
        .map((cell) => cell.textContent)
        .toArray()
    ).toEqual(["", "Symbol(mark)", "a and b"]);
  });

  it("writes an array cell with no renderer as its text, as TanStack's default cell does", async () => {
    mount({ scenario: "tagged" });
    await expect.element(page.getByRole("cell", { name: "new,priority", exact: true })).toBeInTheDocument();
    expect(named("cell", "priority")).toBeInstanceOf(HTMLTableCellElement);
  });
});

// Selection, visibility, row press, row actions and the view's overrides. Expectations come from
// React Fuse's data-table.browser.test.tsx: the column toggle's checkbox items and the empty row's
// span, the selection column's per-row names, page-scoped select-all with its mixed state and
// `data-state="selected"`, an ineligible row's disabled checkbox, a row press that a link, a
// button, an icon inside a button, an editable region, a text selection in the row and a menu's
// items do not take, the row-actions triggers' names, the hidden "Actions" header, the menu's end
// alignment and its picks, the app's cell overrides, and typeahead to the item shown as "Delivery".
// The kit draws a menu's popup inside the row, where React Fuse portals it, so a press on a
// separator or the popup's padding takes React Fuse's rule for any press inside the menu: it does
// not press the row. A press outside an open menu takes Base UI's backdrop as its oracle: it closes
// the menu and reaches nothing beneath. The rest take the compatibility record's decided rules: a
// table in a popover and a row with the consumer's own mount press as any row does, as does a
// click with no pointer after a right-click. A menu whose row leaves the data, arrives late, or
// sits in rows the consumer draws in its own body stays closed when the row shows, and a menu an
// override removes closes once. An actions header that the view or the definition wraps keeps its
// localized name, and a column id an object inherits takes no override. The tables live in
// `data-table-rows-fixture.ts`.

const roleNamed = (role: Parameters<typeof page.getByRole>[0], name: string): HTMLElement => {
  const element = page.getByRole(role, { name, exact: true }).element();
  if (!(element instanceof HTMLElement)) throw new Error(`expected ${role} ${name}`);
  return element;
};

const logText = () => page.getByTestId("log").element().textContent;

/** How many times the table asked to close a row's actions menu. */
const menuCloses = () => page.getByTestId("menu-closes").element().textContent;

/** Clicks one of the consumer's buttons with no pointer, as a data refresh would arrive. */
const refresh = (testId: string) => {
  page
    .getByTestId(testId)
    .element()
    .dispatchEvent(new MouseEvent("click", { bubbles: true }));
};

/** Whether Alta's actions menu shows open: its trigger expanded, or any menu on the page. */
const altaMenuOpen = () =>
  roleNamed("button", "Actions for Alta").getAttribute("aria-expanded") === "true" ||
  page.getByRole("menu").elements().length > 0;

/** Clicks a menu's trigger and waits until the menu, named after it, is open. */
const openMenu = async (trigger: string) => {
  const button = page.getByRole("button", { name: trigger, exact: true });
  await userEvent.click(button);
  await expect.element(button).toHaveAttribute("aria-expanded", "true");
  await expect.element(page.getByRole("menu", { name: trigger, exact: true })).toBeVisible();
};

describe("DataTable column toggle", () => {
  // The kit's modal menu hides the rest of the page from assistive technology while it is open, as
  // DropdownMenu's record says, so the empty cell is read from the page.
  const emptyCell = (): HTMLElement => {
    const cell = document.querySelector('[data-slot="data-table-empty-row"] > td');
    if (!(cell instanceof HTMLElement)) throw new Error("expected the empty row's cell");
    return cell;
  };

  it("hides and shows columns, and the empty row spans the visible columns", async () => {
    const { host } = mountRows("toggle");
    await expect.element(page.getByRole("cell", { name: "No results." })).toBeInTheDocument();
    expect(roleNamed("cell", "No results.").getAttribute("colspan")).toBe("2");
    expect(roleNamed("button", "Columns").getAttribute("data-slot")).toBe("data-table-column-toggle");
    await assertNoAxeViolations(host);

    await openMenu("Columns");
    await userEvent.click(page.getByRole("menuitemcheckbox", { name: "Amount", exact: true }));
    await expect.poll(() => emptyCell().getAttribute("colspan")).toBe("1");
    expect(document.querySelectorAll("th").length).toBe(1);
    // A pick keeps the menu open, as React Fuse's checkbox items do.
    expect(roleNamed("menuitemcheckbox", "Amount").getAttribute("aria-checked")).toBe("false");

    await userEvent.click(roleNamed("menuitemcheckbox", "Amount"));
    await expect.poll(() => emptyCell().getAttribute("colspan")).toBe("2");
    expect(document.querySelectorAll("th").length).toBe(2);

    // With every column hidden the table has no headers, and keeps the container's full width.
    await userEvent.click(roleNamed("menuitemcheckbox", "Customer"));
    await userEvent.click(roleNamed("menuitemcheckbox", "Amount"));
    await expect.poll(() => document.querySelectorAll("th").length).toBe(0);
    const table = emptyCell().closest("table");
    expect(table?.getBoundingClientRect().width).toBe(table?.parentElement?.getBoundingClientRect().width);
  });

  it("moves focus by the text each item shows, or the text a rich label names", async () => {
    mountRows("relabeled");
    await expect.element(page.getByRole("button", { name: "Columns" })).toBeInTheDocument();

    await openMenu("Columns");
    await userEvent.keyboard("d");
    await expect.poll(() => document.activeElement?.textContent).toBe("Delivery");
    await userEvent.keyboard("{Escape}");
    await expect.element(page.getByRole("menu")).not.toBeInTheDocument();

    await openMenu("Columns");
    await userEvent.keyboard("t");
    await expect.poll(() => document.activeElement?.textContent).toBe("Total");
    expect(document.activeElement?.querySelector('[data-testid="total"]')).not.toBeNull();
  });

  it("opens its menu from the state's columnToggleOpen, and a trigger press closes it", async () => {
    mountRows("toggleOpen");
    await expect.element(page.getByRole("menu", { name: "Columns" })).toBeVisible();
    // The open menu's backdrop covers its trigger, so the press skips Playwright's checks, and the
    // backdrop takes it as a press outside the menu.
    await userEvent.click(roleNamed("button", "Columns"), { force: true });
    await expect.element(page.getByRole("menu", { name: "Columns" })).not.toBeInTheDocument();
  });
});

describe("DataTable selection", () => {
  const checkbox = (name: string) => roleNamed("checkbox", name);

  it("gives each row checkbox its own name and scopes select-all to the page, with an indeterminate state", async () => {
    const { host } = mountRows("selection");
    await expect.element(page.getByRole("checkbox", { name: "Select order 1" })).toBeInTheDocument();

    expect(checkbox("Select order 1")).not.toBe(checkbox("Select order 2"));
    expect(page.getByRole("checkbox").elements()).toHaveLength(3);
    expect(checkbox("Select all rows on this page").getAttribute("data-slot")).toBe("data-table-select-all");
    expect(checkbox("Select order 1").getAttribute("data-slot")).toBe("data-table-select-row");
    await assertNoAxeViolations(host);

    await userEvent.click(checkbox("Select order 1"));
    await expect
      .element(page.getByRole("checkbox", { name: "Select all rows on this page" }))
      .toHaveAttribute("aria-checked", "mixed");
    expect(checkbox("Select order 1").closest("tr")?.getAttribute("data-state")).toBe("selected");
    expect(page.getByTestId("selected").element().textContent).toBe("1 selected.");

    await userEvent.click(checkbox("Select all rows on this page"));
    await expect
      .element(page.getByRole("checkbox", { name: "Select order 2" }))
      .toHaveAttribute("aria-checked", "true");
    expect(checkbox("Select all rows on this page").getAttribute("aria-checked")).toBe("true");

    await userEvent.click(roleNamed("button", "Go to next page"));
    await expect
      .element(page.getByRole("checkbox", { name: "Select order 3" }))
      .toHaveAttribute("aria-checked", "false");
    expect(checkbox("Select all rows on this page").getAttribute("aria-checked")).toBe("false");
    expect(page.getByTestId("selected").element().textContent).toBe("2 selected.");
  });

  it("keeps an ineligible row's checkbox disabled under an explicit disabled: false", async () => {
    mountRows("eligibility");
    await expect.element(page.getByRole("checkbox", { name: "Select order 2" })).toBeInTheDocument();

    expect(roleNamed("checkbox", "Select order 2").hasAttribute("data-disabled")).toBe(true);
    expect(roleNamed("checkbox", "Select order 1").hasAttribute("data-disabled")).toBe(false);
  });
});

describe("DataTable row press", () => {
  it("fires on a cell click, ignores interactive descendants, and keeps the row role", async () => {
    mountRows("press");
    await expect.element(page.getByRole("cell", { name: "1,234.5" })).toBeInTheDocument();

    await userEvent.click(roleNamed("cell", "1,234.5"));
    await expect.poll(logText).toBe("pressed 1");

    await userEvent.click(roleNamed("link", "Bergen"));
    await userEvent.click(roleNamed("button", "Archive"));
    await userEvent.click(roleNamed("textbox", "Note"));
    const icon = roleNamed("button", "Archive").querySelector("svg");
    if (icon === null) throw new Error("expected the Archive icon");
    icon.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await userEvent.click(roleNamed("cell", "1,234.5"));
    await expect.poll(logText).toBe("pressed 1; pressed 1");

    const row = roleNamed("cell", "1,234.5").closest("tr");
    expect(row?.hasAttribute("role")).toBe(false);
    expect(row?.hasAttribute("tabindex")).toBe(false);
    expect(page.getByRole("row").elements()).toContain(row);
    expect(row === null ? undefined : getComputedStyle(row).cursor).toBe("pointer");
  });

  it("presses on a click with no pointer after a right-click or an unreleased press on the row's button", async () => {
    mountRows("press");
    await expect.element(page.getByRole("button", { name: "Archive" })).toBeInTheDocument();

    // A right-click never clicks, so it leaves no press start for the next click. A button takes
    // it, since a right-click on text would select a word, which keeps any click from pressing.
    await userEvent.click(roleNamed("button", "Archive"), { button: "right" });
    roleNamed("cell", "1,234.5").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await expect.poll(logText).toBe("pressed 1");

    // A primary press on the button released outside the row never clicks either.
    roleNamed("button", "Archive").dispatchEvent(
      new PointerEvent("pointerdown", { bubbles: true, isPrimary: true, button: 0 })
    );
    roleNamed("cell", "1,234.5").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await expect.poll(logText).toBe("pressed 1; pressed 1");
  });

  it("presses a row of a table inside an open popover", async () => {
    mountRows("pressInPopover");
    const popover = page.getByTestId("popover").element();
    if (!(popover instanceof HTMLElement)) throw new Error("expected the popover");
    popover.showPopover();
    await expect.element(page.getByRole("cell", { name: "1,234.5" })).toBeVisible();

    await userEvent.click(roleNamed("cell", "1,234.5"));
    await expect.poll(logText).toBe("pressed 1");
  });

  it("presses a row whose element carries the consumer's own mount", async () => {
    mountRows("pressMounted");
    await expect.element(page.getByRole("cell", { name: "1,234.5" })).toBeInTheDocument();
    expect(roleNamed("cell", "1,234.5").closest("tr")?.hasAttribute("data-marked")).toBe(true);

    await userEvent.click(roleNamed("cell", "1,234.5"));
    await expect.poll(logText).toBe("pressed 1");
  });

  it("does not press a row when the click ends a text selection inside it, and presses while text outside stays selected", async () => {
    mountRows("press");
    await expect.element(page.getByRole("cell", { name: "1,234.5" })).toBeInTheDocument();
    const cell = roleNamed("cell", "1,234.5");

    const selection = window.getSelection();
    selection?.selectAllChildren(cell);
    expect(selection?.isCollapsed).toBe(false);
    cell.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    selection?.selectAllChildren(roleNamed("columnheader", "Customer"));
    cell.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await expect.poll(logText).toBe("pressed 1");
    selection?.removeAllRanges();
  });
});

describe("DataTable row actions", () => {
  it("names every trigger after its row, and the actions header without visible text, with no sort or hide control", async () => {
    const { host } = mountRows("actions");
    await expect.element(page.getByRole("button", { name: "Actions for Bergen" })).toBeInTheDocument();

    const triggers = ["Bergen", "Alta", "Oslo"].map((name) => roleNamed("button", `Actions for ${name}`));
    expect(new Set(triggers).size).toBe(3);
    expect(triggers[0]?.getAttribute("data-slot")).toBe("data-table-row-actions");

    const header = roleNamed("columnheader", "Actions");
    const name = header.firstElementChild;
    if (!(name instanceof HTMLElement)) throw new Error("expected the header's hidden name");
    expect(name.getAttribute("data-slot")).toBe("data-table-actions-header");
    expect(getComputedStyle(name).clipPath).toBe("inset(50%)");
    expect(header.hasAttribute("aria-sort")).toBe(false);
    expect(header.querySelector("button")).toBeNull();
    await assertNoAxeViolations(host);

    await openMenu("Columns");
    expect(
      page
        .getByRole("menuitemcheckbox")
        .elements()
        .map((item) => item.textContent)
    ).toEqual(["Customer"]);
  });

  it("opens the menu aligned to the trigger's end, runs a pick without pressing the row, and disables an item for its row", async () => {
    mountRows("actions");
    await expect.element(page.getByRole("button", { name: "Actions for Alta" })).toBeInTheDocument();

    await openMenu("Actions for Alta");
    const trigger = roleNamed("button", "Actions for Alta");
    const menu = roleNamed("menu", "Actions for Alta");
    await expect
      .poll(() => Math.abs(menu.getBoundingClientRect().right - trigger.getBoundingClientRect().right))
      .toBeLessThan(1);
    expect(roleNamed("menuitem", "Archive").getAttribute("data-variant")).toBe("destructive");

    // A press on the separator or the popup's padding presses neither an item nor the row.
    const separator = menu.querySelector('[data-slot="dropdown-menu-separator"]');
    if (!(separator instanceof HTMLElement)) throw new Error("expected the separator");
    await userEvent.click(separator);
    await userEvent.click(menu, { position: { x: 2, y: 2 } });
    await userEvent.click(roleNamed("menuitem", "Edit"));
    await expect.poll(logText).toBe("chose edit 2");
    await expect.element(page.getByRole("menu")).not.toBeInTheDocument();

    await openMenu("Actions for Alta");
    roleNamed("menuitem", "Archive").focus();
    await userEvent.keyboard("{Enter}");
    await expect.poll(logText).toBe("chose edit 2; chose archive 2");

    await openMenu("Actions for Oslo");
    expect(roleNamed("menuitem", "Archive").getAttribute("aria-disabled")).toBe("true");
  });

  it("closes the open menu on a press outside it, which presses no row", async () => {
    mountRows("actions");
    await expect.element(page.getByRole("button", { name: "Actions for Alta" })).toBeInTheDocument();

    await openMenu("Actions for Alta");
    const bergen = document.querySelector('[data-slot="data-table-row"] [data-slot="data-table-text"]');
    if (!(bergen instanceof HTMLElement) || bergen.textContent !== "Bergen")
      throw new Error("expected Bergen's cell");
    // The menu's backdrop covers the page, so the press skips Playwright's checks, which it fails.
    await userEvent.click(bergen, { force: true });
    await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
    expect(logText()).toBe("");
  });

  it("closes the open menu on a press over another row's button or link, which neither runs", async () => {
    mountRows("actions");
    await expect.element(page.getByRole("button", { name: "Actions for Alta" })).toBeInTheDocument();
    const inPage = (testId: string): HTMLElement => {
      const element = document.querySelector(`[data-testid="${testId}"]`);
      if (!(element instanceof HTMLElement)) throw new Error(`expected ${testId}`);
      return element;
    };
    const hash = location.hash;

    await openMenu("Actions for Alta");
    await userEvent.click(inPage("open-3"), { force: true });
    await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
    expect(logText()).toBe("");

    await openMenu("Actions for Alta");
    await userEvent.click(inPage("view-3"), { force: true });
    await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
    expect(location.hash).toBe(hash);
    expect(logText()).toBe("");
  });

  it("asks once to close a menu that a pick closes", async () => {
    mountRows("actions");
    await expect.element(page.getByRole("button", { name: "Actions for Alta" })).toBeInTheDocument();
    await openMenu("Actions for Alta");

    await userEvent.click(roleNamed("menuitem", "Edit"));
    await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
    await expect.poll(logText).toBe("chose edit 2");
    // React Fuse's menu calls `onOpenChange(false)` once per close. Another menu's opening comes
    // after any message the close's render sent.
    await openMenu("Columns");
    expect(page.getByTestId("menu-closes").element().textContent).toBe("1");
  });

  it("keeps a menu closed when its row leaves the data and comes back a microtask later", async () => {
    mountRows("actions");
    await expect.element(page.getByRole("button", { name: "Actions for Alta" })).toBeInTheDocument();
    await openMenu("Actions for Alta");

    // Two data refreshes, not presses: the buttons' own clicks, with no pointer, the second one a
    // microtask after the first, with no wait for the close between them.
    refresh("hide-alta");
    const left = await Promise.resolve().then(() => {
      const gone = document.querySelector('[aria-label="Actions for Alta"]') === null;
      refresh("show-all");
      return gone;
    });
    expect(left).toBe(true);
    await expect.element(page.getByRole("button", { name: "Actions for Alta" })).toBeInTheDocument();

    await expect.poll(menuCloses).toBe("1");
    expect(altaMenuOpen()).toBe(false);
    await openMenu("Columns");
    expect(menuCloses()).toBe("1");
  });

  it("closes a saved menu whose row the source sends after the first render", async () => {
    mountRows("actionsLate");
    await expect.element(page.getByRole("button", { name: "Actions for Bergen" })).toBeInTheDocument();
    await expect.poll(menuCloses).toBe("1");

    refresh("show-all");
    await expect.element(page.getByRole("button", { name: "Actions for Alta" })).toBeInTheDocument();
    expect(altaMenuOpen()).toBe(false);
    expect(menuCloses()).toBe("1");
  });

  it("keeps a menu closed when its row leaves rows the consumer draws in a body of its own", async () => {
    mountRows("actionsBody");
    await expect.element(page.getByRole("button", { name: "Actions for Alta" })).toBeInTheDocument();
    await openMenu("Actions for Alta");

    refresh("hide-alta");
    await expect.poll(() => document.querySelector('[aria-label="Actions for Alta"]')).toBeNull();
    // The close goes out while the row is gone, before the next refresh brings it back.
    await expect.poll(menuCloses).toBe("1");
    refresh("show-all");
    await expect.element(page.getByRole("button", { name: "Actions for Alta" })).toBeInTheDocument();
    expect(altaMenuOpen()).toBe(false);
    expect(menuCloses()).toBe("1");
  });

  it("closes the menu once when a cell override removes its trigger while the row stays", async () => {
    mountRows("actionsBare");
    await expect.element(page.getByRole("button", { name: "Actions for Alta" })).toBeInTheDocument();
    await openMenu("Actions for Alta");

    refresh("strip");
    await expect.poll(() => document.querySelector('[aria-label="Actions for Alta"]')).toBeNull();
    await expect.poll(menuCloses).toBe("1");
    refresh("restore");
    await expect.element(page.getByRole("button", { name: "Actions for Alta" })).toBeInTheDocument();
    expect(altaMenuOpen()).toBe(false);
    expect(menuCloses()).toBe("1");
  });

  it("closes a saved menu once when the source sends its row with the first rows", async () => {
    mountRows("actionsEmpty");
    await expect.element(page.getByRole("table", { name: "Orders" })).toBeInTheDocument();
    await expect.poll(menuCloses).toBe("1");

    refresh("show-all");
    await expect.element(page.getByRole("button", { name: "Actions for Alta" })).toBeInTheDocument();
    expect(altaMenuOpen()).toBe(false);
    expect(menuCloses()).toBe("1");
  });

  it("asks once to close a lost menu whose close the consumer refuses, as the menus drawn change again", async () => {
    mountRows("actionsRefused");
    await expect.element(page.getByRole("button", { name: "Actions for Alta" })).toBeInTheDocument();
    await openMenu("Actions for Alta");

    refresh("hide-alta");
    await expect.poll(menuCloses).toBe("1");
    refresh("hide-bergen");
    await expect.poll(() => document.querySelector('[aria-label="Actions for Bergen"]')).toBeNull();
    await openMenu("Columns");
    expect(menuCloses()).toBe("1");
  });

  it.each([
    ["in a row the consumer draws as a <tr> of its own", "actionsOwnRow"],
    ["drawn outside the table", "actionsStandalone"],
  ] as const)("closes a menu once when the consumer stops drawing it %s", async (_, scenario) => {
    mountRows(scenario);
    await expect.element(page.getByRole("button", { name: "Actions for Alta" })).toBeInTheDocument();
    await openMenu("Actions for Alta");

    refresh("strip");
    await expect.poll(() => document.querySelector('[aria-label="Actions for Alta"]')).toBeNull();
    await expect.poll(menuCloses).toBe("1");
    refresh("restore");
    await expect.element(page.getByRole("button", { name: "Actions for Alta" })).toBeInTheDocument();
    expect(altaMenuOpen()).toBe(false);
    await openMenu("Columns");
    expect(menuCloses()).toBe("1");
  });

  it("names an actions header the definition wraps, or draws over with an icon, in the view's locale", async () => {
    mountRows("actionsLocaleDefined");
    const header = (table: string) =>
      page.getByRole("table", { name: table }).getByRole("columnheader", { name: "Handlinger", exact: true });
    await expect.element(header("Wrapped")).toBeInTheDocument();
    await expect.element(header("Icon")).toBeInTheDocument();
  });

  it("keeps the localized hidden name of an actions header the view wraps", async () => {
    mountRows("actionsLocale");
    await expect.element(page.getByRole("columnheader", { name: "Handlinger" })).toBeInTheDocument();
    const name = roleNamed("columnheader", "Handlinger").querySelector(
      '[data-slot="data-table-actions-header"]'
    );
    expect(name?.textContent).toBe("Handlinger");
  });
});

describe("DataTable overrides and plain parts", () => {
  it("draws the view's cells and headers over the definition's, and sends the app's own message", async () => {
    mountRows("overrides");
    await expect.element(page.getByRole("cell", { name: "1,235" })).toBeInTheDocument();

    expect(
      page
        .getByRole("cell")
        .elements()
        .map((cell) => cell.textContent)
    ).toEqual(["1,235", "1,234.5", "Date withheld", "Open"]);
    expect(roleNamed("columnheader", "Open").getAttribute("aria-label")).toBe("Open");
    await userEvent.click(roleNamed("button", "Open"));
    await expect.poll(logText).toBe("opened 1");
  });

  it("draws a column whose id an object inherits through the definition's renderers", async () => {
    mountRows("reservedIds");
    await expect.element(page.getByRole("cell", { name: "built" })).toBeInTheDocument();
    expect(
      page
        .getByRole("cell")
        .elements()
        .map((cell) => cell.textContent)
    ).toEqual(["built", "written"]);
    expect(
      page
        .getByRole("columnheader")
        .elements()
        .map((head) => head.textContent)
    ).toEqual(["Built", "Written"]);
  });

  it("composes the table from root, header and body", async () => {
    const { host } = mountRows("plain");
    await expect.element(page.getByRole("table", { name: "Orders" })).toBeInTheDocument();
    expect(
      page
        .getByRole("columnheader")
        .elements()
        .map((head) => head.textContent)
    ).toEqual(["Customer", "Amount"]);
    expect(bodyRows().map((row) => row.getAttribute("data-slot"))).toEqual([
      "data-table-row",
      "data-table-row",
      "data-table-row",
    ]);
    await assertNoAxeViolations(host);
  });
});
