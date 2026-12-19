import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { nextFrames, pollFrames, useFakeFrames, useFakeTimeouts } from "../../fuse/test/animation-frames.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import * as DataTable from "../src/data-table";
import { LocaleProvider, SupportedLocaleSchema } from "../src/locale-provider";
import { bodyRows, ORDERS, ordersOf } from "./data-table-rows-fixture";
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

const emptyInvoices =
  "No invoices match “Aleksandra Wiśniewska-Kowalczyk” in the selected period of 1 January 2026 – 31 December 2026.";

const Monthly = DataTable.define<Order>()({
  getRowId: (order) => String(order.id),
  columns: [{ id: "id", name: "Month" }],
});

/** One sized Month column of 240px. */
const SizedMonthly = DataTable.define<Order>()({
  getRowId: (order) => String(order.id),
  columns: [{ id: "id", name: "Month", size: 240 }],
  sizing: {},
});

const Scenario = Schema.Literals([
  "sorted",
  "manualSort",
  "paged",
  "pagedOddSizes",
  "pagedTwice",
  "pagedEmpty",
  "loading",
  "loadingPaged",
  "empty",
  "monthly",
  "sizedEmpty",
  "server",
  "iconHeaders",
  "tagged",
  "oddCells",
  "serverLarge",
  "serverFar",
  "serverShrunk",
]);
type Scenario = typeof Scenario.Type;

const TableProps = Schema.Struct({
  scenario: Scenario,
  provider: Schema.NullOr(SupportedLocaleSchema),
  locale: Schema.optionalKey(SupportedLocaleSchema),
  pageSize: Schema.Finite,
});
type TableOptions = typeof TableProps.Type;

const TableMessage = UiSchema.TaggedEnum({ Table: { intent: DataTable.Intent } });

/** The definition, the source and the content options of a scenario at a page index. */
const scenarioOf = (scenario: Scenario, pageIndex: number) => {
  switch (scenario) {
    case "manualSort":
      return {
        definition: { ...Sorted, sorting: { manual: true } },
        source: { data: ORDERS },
        loading: false,
        empty: undefined,
      };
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
    case "monthly":
      return { definition: Monthly, source: { data: [] }, loading: false, empty: emptyInvoices };
    case "empty":
      return { definition: Plain, source: { data: [] }, loading: false, empty: "No invoices this month." };
    case "sizedEmpty":
      // The view draws the empty message as a 400px block.
      return {
        definition: SizedMonthly,
        source: { data: [] },
        loading: false,
        empty: undefined,
        wideEmpty: true,
      };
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
    case "serverLarge":
      return {
        definition: ServerPaged,
        source: {
          data: ordersOf(10),
          total: { kind: "known", pageCount: 12840 } satisfies DataTable.PaginationTotal,
        },
        loading: false,
        empty: undefined,
        pageSizes: [10, 100, 1000],
      };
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
    case "serverLarge":
      return 1283;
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
    const { definition, source, loading } = scenario;
    const empty =
      "wideEmpty" in scenario ? h.div.attr("style", "width: 400px").children("No invoices") : scenario.empty;
    const pageSizes = "pageSizes" in scenario ? scenario.pageSizes : undefined;
    const snapshot = DataTable.derive(definition, source, model.table);
    const table = DataTable.view(
      h,
      { definition, snapshot, locale: h.props.locale, toMsg: (intent) => TableMessage.Table({ intent }) },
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

describe("DataTable sorting", () => {
  it("updates the manual sort indicator while the rows stay in server order", async () => {
    mount({ scenario: "manualSort" });
    await userEvent.click(page.getByRole("button", { name: "Customer" }));
    await expect
      .element(page.getByRole("columnheader", { name: "Customer" }))
      .toHaveAttribute("aria-sort", "ascending");
    expect(bodyRows()[0]?.textContent).toContain("Bergen");
  });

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

  // The provider is en-US, so the table's own locale names the popup's hidden dismiss button too.
  it.each([
    ["en-US", "Page 1,284 of 12,840", "Rows per page", "1,000", "Close"],
    ["nb-NO", "Side 1\u00a0284 av 12\u00a0840", "Rader per side", "1\u00a0000", "Lukk"],
  ] as const)("groups page numbers and page sizes in %s", async (locale, status, label, size, dismiss) => {
    mount({ scenario: "serverLarge", provider: "en-US", locale });
    await expect.element(page.getByRole("status")).toBeVisible();
    expect.soft(statusRegion().textContent).toBe(status);

    const trigger = named("combobox", label);
    await userEvent.click(trigger);
    const option = page.getByRole("option").last();
    await expect.element(option).toBeVisible();
    expect.soft(page.getByRole("button", { name: dismiss, exact: true }).elements()).toHaveLength(1);
    expect(option.element().textContent).toBe(size);
    await userEvent.click(option);
    await expect.poll(() => trigger.textContent).toBe(size);
  });

  it("selects a grouped page size by typing digits on the closed trigger", async () => {
    mount({ scenario: "serverLarge", locale: "en-US" });
    await expect.element(page.getByRole("combobox")).toBeVisible();
    const trigger = named("combobox", "Rows per page");
    // The kit's typeahead forgets the typed digits after 750 ms without a key. A slow runner that
    // spaced the keys out would select 100 and then type a lone "0", which matches no page size and
    // leaves 100 selected. Fake timeouts keep the digits.
    useFakeTimeouts();
    trigger.focus();
    await userEvent.keyboard("1000");
    // `expect.poll` would move the fake clock; frames leave it alone.
    await pollFrames(() => trigger.textContent, "1,000");
  });

  it("names its controls in the provider locale", async () => {
    mount({ scenario: "paged", provider: "nb-NO" });
    await expect.element(page.getByText("Side 1 av 3", { exact: true })).toBeVisible();
    expect(named("combobox", "Rader per side")).toBeInstanceOf(HTMLElement);
    expect(named("button", "Gå til neste side").getAttribute("aria-disabled")).toBeNull();
  });

  it("disables Next at the largest safe page index, though the server has more", async () => {
    mount({ scenario: "serverFar" });
    await expect.element(page.getByText("Page 9,007,199,254,740,992", { exact: true })).toBeVisible();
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

/** How far the center of an empty message's text lies from the center of its viewport's visible box. */
const messageOffCenter = (cell: HTMLElement): number => {
  const box = cell.closest("[data-slot=table-viewport]");
  if (!box) throw new Error("Expected the table's viewport");
  const text = document.createRange();
  text.selectNodeContents(cell.firstElementChild ?? cell);
  const rect = text.getBoundingClientRect();
  const visibleCenter = box.getBoundingClientRect().left + box.clientLeft + box.clientWidth / 2;
  return Math.abs(rect.left + rect.width / 2 - visibleCenter);
};

describe("DataTable loading and empty", () => {
  it("lets an empty table grow after its host widens and after it reappears", async () => {
    const { host: parent } = mount({ scenario: "monthly" });
    parent.style.width = "320px";
    await expect.element(page.getByRole("cell", { name: emptyInvoices })).toBeVisible();
    const host = parent.firstElementChild;
    if (!(host instanceof HTMLElement)) throw new Error("Expected the table's host");
    host.style.display = "inline-block";
    const cell = named("cell", emptyInvoices);
    await nextFrames(2);
    expect(host.offsetWidth).toBe(parent.clientWidth);
    parent.style.width = "640px";
    const widened = host.offsetWidth;
    const available = parent.clientWidth;
    parent.style.display = "none";
    await nextFrames(2);
    parent.style.display = "block";
    const text = document.createRange();
    text.selectNodeContents(cell.firstElementChild ?? cell);
    expect([widened, host.offsetWidth, text.getClientRects().length]).toEqual([available, available, 2]);
  });

  it.each([
    { pane: "rtl", table: "ltr", width: 540 },
    { pane: "ltr", table: "rtl", width: 1200 },
  ])(
    "centers the empty message in the visible width of a $pane pane around a $table table",
    async ({ pane, table, width }) => {
      const { host } = mount({ scenario: "pagedEmpty", locale: "fi-FI" });
      host.style.width = "320px";
      host.dir = pane;
      await expect.element(page.getByRole("cell", { name: "Ei tuloksia." })).toBeVisible();
      const cell = named("cell", "Ei tuloksia.");
      const element = cell.closest("table");
      if (!element) throw new Error("Expected the table");
      element.dir = table;
      element.style.minWidth = `${String(width)}px`;
      await expect.poll(() => messageOffCenter(cell)).toBeLessThan(1);
    }
  );

  it("clips a wide empty message to a sized column without making the viewport scroll", async () => {
    const { host } = mount({ scenario: "sizedEmpty" });
    host.style.width = "320px";
    await expect.element(page.getByRole("cell", { name: "No invoices" })).toBeVisible();
    const box = named("cell", "No invoices").closest("[data-slot=table-viewport]");
    if (!box) throw new Error("Expected the table's viewport");
    await nextFrames(2);
    expect([box.scrollWidth, box.getAttribute("tabindex")]).toEqual([box.clientWidth, null]);
  });

  it("centers a short empty message before the first measurement", async () => {
    useFakeFrames();
    const { host } = mount({ scenario: "pagedEmpty", locale: "fi-FI" });
    host.style.width = "320px";
    // The fake clock stays put, so the viewport's measure, which waits for a frame, has not run.
    await vi.advanceTimersByTimeAsync(0);
    expect(messageOffCenter(named("cell", "Ei tuloksia."))).toBeLessThan(1);
  });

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
