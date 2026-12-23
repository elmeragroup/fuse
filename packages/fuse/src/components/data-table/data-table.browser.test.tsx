import { Activity } from "react";
import type { CSSProperties, ReactElement, ReactNode } from "react";

/**
 * Browser project. Real TanStack v9 tables drive the plain and registered parts; every query is by
 * role and accessible name through the shared helpers.
 */
import {
  columnFilteringFeature,
  columnSizingFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  filterFns,
  rowPaginationFeature,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import type { ColumnDef, ColumnSizingState, Row, SortingState } from "@tanstack/react-table";
import { createPortal } from "react-dom";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";

import "../../../dist/styles.css";
import { nextFrames, pollFrames, useFakeFrames, useFakeTimeouts } from "../../../test/animation-frames";
import { axNodes, axProperty } from "../../../test/ax-tree";
import { settleScheduledWork } from "../../../test/browser-render";
import {
  AppHeaderTicketTable,
  appColumns,
  CompactTicketTable,
  InsetHandleTicketTable,
  NarrowNeighborTable,
  OverhangHeaderTable,
  features,
  NO_ORDERS,
  ORDERS,
  ORDERS_25,
  ORDERS_3,
  plainColumns,
  registeredColumns,
  renderInEnglish,
  PlainResizableTicketTable,
  BatchedPairTable,
  CountingPairTable,
  HidingPairTable,
  NestedTables,
  PixelPairTable,
  PlainWeightedTicketTable,
  ResizableAssignmentTable,
  ResizableTicketTable,
  SharedPairViews,
  subjectCellRenders,
  TICKET_COLUMN_SIZE,
  useFuseTable,
  WeightedPairTable,
  WeightedTicketTable,
} from "../../../test/data-table-fixtures";
import type { Order, SizingBatch } from "../../../test/data-table-fixtures";
import { withLocale } from "../../../test/locale-matrix";
import { withForcedColors } from "../../../test/media-emulation";
import { adoptPageStyles, navigableFrame, SAME_ORIGIN } from "../../../test/navigable-frame";
import { whilePointerPressed } from "../../../test/pointer-press";
import { expectTargets, expectUnclipped, hitAreaOf } from "../../../test/target-size";
import { renderThemed, roleNamed, stampDensity } from "../../../test/themed-browser-render";
import { withTouchscreen } from "../../../test/touch-input";
import { expectVisuallyHidden } from "../../../test/visually-hidden";
import { LocaleProvider } from "../../intl/locale-context";
import { Button } from "../button/button";
import { DropdownMenu } from "../dropdown-menu";
import { Frame } from "../frame/frame";
import { RadioGroup, RadioIconButton } from "../radio-group/radio-group";
import { Slider } from "../slider/slider";
import { actionsColumn } from "./actions-column";
import { createFuseTableHook } from "./create-fuse-table-hook";
import { NumberCell } from "./data-table-registered";
import type { NumberCellProps, RegisteredRowProps } from "./data-table-registered";
import { DataTable } from "./index";
import { selectColumn } from "./select-column";

function RegisteredTable({ data = ORDERS }: { readonly data?: Order[] }): ReactElement {
  const table = useFuseTable({ columns: registeredColumns, data });
  return (
    <table.AppTable>
      <table.Content />
    </table.AppTable>
  );
}

function columnHeader(name: string): HTMLElement {
  return roleNamed("columnheader", name);
}

/** The outer edge of the shared 2px focus ring around an element's border box. */
function ringBoxOf(element: Element): DOMRect {
  const box = element.getBoundingClientRect();
  return new DOMRect(box.left - 2, box.top - 2, box.width + 4, box.height + 4);
}

/** The nearest box, the element itself included, whose `overflow-x` clips the element's content. */
function clippingBoxOf(element: Element): Element {
  for (let box: Element | null = element; box !== null; box = box.parentElement) {
    if (getComputedStyle(box).overflowX !== "visible") {
      return box;
    }
  }
  throw new Error("expected a box that clips the element");
}

/**
 * Clicks the button that opens a dropdown menu and waits until the button reports the menu open and
 * the menu, which takes the button's name, is in the document. Base UI opens a menu in the next
 * animation frame after a mouse press, and a starved runner delivers that frame after the click
 * returns. A menu still closing from an earlier press stays in the document, so the menu alone
 * does not show that this press opened it.
 */
async function openMenu(trigger: string): Promise<void> {
  const button = page.getByRole("button", { name: trigger, exact: true });
  await userEvent.click(button);
  await expect.element(button).toHaveAttribute("aria-expanded", "true");
  await expect.element(page.getByRole("menu", { name: trigger, exact: true })).toBeInTheDocument();
}

describe("DataTable sorting", () => {
  it("renders header.SortButton and cell.NumberCell definitions, and toggles aria-sort on the sortable <th> only", async () => {
    renderInEnglish(<RegisteredTable />);

    expect(roleNamed("button", "Customer").closest("th")).toBe(columnHeader("Customer"));
    expect(roleNamed("cell", "1,234.5")).toBeInstanceOf(HTMLTableCellElement);
    expect(columnHeader("Customer").getAttribute("aria-sort")).toBe("none");
    expect(columnHeader("Amount").hasAttribute("aria-sort")).toBe(false);

    await userEvent.click(roleNamed("button", "Customer"));
    await expect
      .element(page.getByRole("columnheader", { name: "Customer" }))
      .toHaveAttribute("aria-sort", "ascending");
    expect(page.getByRole("row").elements()[1]?.textContent).toContain("Alta");

    await userEvent.click(roleNamed("button", "Customer"));
    await expect
      .element(page.getByRole("columnheader", { name: "Customer" }))
      .toHaveAttribute("aria-sort", "descending");
    expect(page.getByRole("row").elements()[1]?.textContent).toContain("Oslo");
  });
});

function ClientPagedTable({ data }: { readonly data: Order[] }): ReactElement {
  const table = useTable({
    features,
    columns: plainColumns,
    data,
    initialState: { pagination: { pageIndex: 0, pageSize: 10 } },
  });
  return (
    <>
      <DataTable.Content table={table} />
      <DataTable.Pagination table={table} />
    </>
  );
}

function ServerPager({ pageIndex = 1283, pageCount = 12840 }): ReactElement {
  const table = useTable({
    features,
    columns: plainColumns,
    data: ORDERS,
    manualPagination: true,
    initialState: { pagination: { pageIndex, pageSize: 10 } },
  });
  return (
    <DataTable.Pagination table={table} total={{ kind: "known", pageCount }} pageSizes={[10, 100, 1000]} />
  );
}

function button(name: string): HTMLButtonElement {
  const element = roleNamed("button", name);
  if (!(element instanceof HTMLButtonElement)) {
    throw new Error(`expected a <button> named ${name}`);
  }
  return element;
}

function pageButtons() {
  return {
    first: button("Go to first page"),
    previous: button("Go to previous page"),
    next: button("Go to next page"),
    last: button("Go to last page"),
  };
}

/**
 * The disabled state of the first, previous, next and last buttons. An unavailable move stays
 * focusable, so it announces `aria-disabled` instead of carrying the native attribute.
 */
function disabledMoves(): boolean[] {
  return Object.values(pageButtons()).map(
    (control) => control.disabled || control.getAttribute("aria-disabled") === "true"
  );
}

/** The pagination's page status region. */
function pageStatusRegion(): HTMLElement {
  const element = page.getByRole("status").element();
  if (!(element instanceof HTMLElement)) {
    throw new Error("expected one status region");
  }
  return element;
}

describe("DataTable pagination", () => {
  it("navigates a known total, announces it through one persistent status region, and disables the moves its position rules out", async () => {
    renderInEnglish(<ClientPagedTable data={ORDERS_25} />);

    const region = pageStatusRegion();
    expect(region.textContent).toBe("Page 1 of 3");
    expect(disabledMoves()).toEqual([true, true, false, false]);

    await userEvent.click(pageButtons().next);
    await expect.element(page.getByText("Page 2 of 3", { exact: true })).toBeVisible();
    expect(pageStatusRegion()).toBe(region);
    expect(region.textContent).toBe("Page 2 of 3");
    expect(roleNamed("cell", "Customer 11")).toBeInstanceOf(HTMLTableCellElement);

    await userEvent.click(pageButtons().last);
    await expect.element(page.getByText("Page 3 of 3", { exact: true })).toBeVisible();
    expect(disabledMoves()).toEqual([false, false, true, true]);

    await userEvent.click(pageButtons().first);
    await expect.element(page.getByText("Page 1 of 3", { exact: true })).toBeVisible();
  });

  it("keeps focus on a move button that reaching the last page disables", async () => {
    renderInEnglish(<ClientPagedTable data={ORDERS_25} />);

    pageButtons().next.focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByText("Page 2 of 3", { exact: true })).toBeVisible();
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByText("Page 3 of 3", { exact: true })).toBeVisible();

    const next = pageButtons().next;
    expect(document.activeElement).toBe(next);
    expect(next.disabled).toBe(false);
    expect(next.getAttribute("aria-disabled")).toBe("true");
    // Activating the unavailable move again changes nothing.
    await userEvent.keyboard("{Enter}");
    expect(pageStatusRegion().textContent).toBe("Page 3 of 3");
  });

  it("shows an empty known total as page 1 of 1 with every move disabled", () => {
    renderInEnglish(<ClientPagedTable data={NO_ORDERS} />);

    expect(page.getByText("Page 1 of 1", { exact: true }).element()).toBeTruthy();
    expect(disabledMoves()).toEqual([true, true, true, true]);
    expect(roleNamed("cell", "No results.")).toBeInstanceOf(HTMLTableCellElement);
  });

  it("shows the last page of a server total that shrank below the page index, and moves from there", async () => {
    const { unmount } = renderInEnglish(<ServerPager pageIndex={5} pageCount={2} />);

    expect(pageStatusRegion().textContent).toBe("Page 2 of 2");
    expect(disabledMoves()).toEqual([false, false, true, false]);
    // The status already names the last page, so Last moves only the table's index.
    await userEvent.click(pageButtons().last);
    await expect.poll(disabledMoves).toEqual([false, false, true, true]);
    expect(pageStatusRegion().textContent).toBe("Page 2 of 2");
    unmount();

    renderInEnglish(<ServerPager pageIndex={5} pageCount={2} />);
    await userEvent.click(pageButtons().previous);
    await expect.element(page.getByText("Page 1 of 2", { exact: true })).toBeVisible();
    expect(disabledMoves()).toEqual([true, true, false, false]);
  });

  it("changes the page size through the labelled rows-per-page select", async () => {
    renderInEnglish(<ClientPagedTable data={ORDERS_25} />);

    await userEvent.click(roleNamed("combobox", "Rows per page"));
    // The listbox mounts after the click commits, so the locator waits for the option.
    await userEvent.click(page.getByRole("option", { name: "25", exact: true }));
    await expect.element(page.getByText("Page 1 of 1", { exact: true })).toBeVisible();
    expect(roleNamed("cell", "Customer 25")).toBeInstanceOf(HTMLTableCellElement);
  });

  it.each([
    ["en-US", "Page 1,284 of 12,840", "Rows per page", "1,000"],
    ["nb-NO", "Side 1\u00a0284 av 12\u00a0840", "Rader per side", "1\u00a0000"],
  ] as const)("groups page numbers and page sizes in %s", async (locale, status, label, size) => {
    renderThemed(withLocale(locale, <ServerPager />));
    expect.soft(pageStatusRegion().textContent).toBe(status);

    const trigger = roleNamed("combobox", label);
    await userEvent.click(trigger);
    const option = page.getByRole("option").last();
    await expect.element(option).toBeVisible();
    expect(option.element().textContent).toBe(size);
    await userEvent.click(option);
    await expect.poll(() => trigger.textContent).toContain(size);
  });

  it("selects a grouped page size by typing digits on the closed trigger", async () => {
    renderThemed(withLocale("en-US", <ServerPager />));
    const trigger = roleNamed("combobox", "Rows per page");
    // Base UI's typeahead forgets the typed digits after 750 ms without a key. A slow runner that
    // spaced the keys out would select 100 and then type a lone "0", which matches no page size and
    // leaves 100 selected. Fake timeouts keep the digits.
    useFakeTimeouts();
    trigger.focus();
    // Focus mounts the hidden items that typeahead matches on a zero-delay timeout, so the clock
    // runs it before the keys.
    await vi.advanceTimersByTimeAsync(0);
    await settleScheduledWork();
    await userEvent.keyboard("1000");
    // `expect.poll` would move the fake clock; frames leave it alone.
    await pollFrames(() => trigger.textContent, expect.stringContaining("1,000"));
  });

  it("names its controls in the provider locale", () => {
    renderThemed(withLocale("nb-NO", <ClientPagedTable data={ORDERS_25} />));

    expect(page.getByText("Side 1 av 3", { exact: true }).element()).toBeTruthy();
    expect(roleNamed("combobox", "Rader per side")).toBeInstanceOf(HTMLElement);
    expect(button("Gå til neste side").disabled).toBe(false);
  });
});

/**
 * The box of an element's inline content. A range over an element's children takes a block child's
 * whole border box, so pass the block itself to measure the text inside it.
 */
function textBoxOf(element: Element): DOMRect {
  const text = document.createRange();
  text.selectNodeContents(element);
  return text.getBoundingClientRect();
}

describe("DataTable column alignment", () => {
  // Oracle: the text of the column's body cells, which the header label starts on, and the table's
  // scrolling viewport, which clips whatever passes its edge. Customer leads its table, so only the
  // cell's start padding lies between its sort button's focus ring and the viewport's edge.
  it.each([
    ["dense", "an unsized", () => <RegisteredTable />, "Customer", "Bergen"],
    ["comfortable", "an unsized", () => <RegisteredTable />, "Customer", "Bergen"],
    ["dense", "a sized", () => <ResizableTicketTable />, "Subject", "Invoice copy"],
    ["comfortable", "a sized", () => <ResizableTicketTable />, "Subject", "Invoice copy"],
  ] as const)(
    "starts a %s sort label in %s header on its column's text, with the focus ring whole",
    async (density, _table, render, column, cellText) => {
      stampDensity(density);
      renderInEnglish(render());
      await expect.element(page.getByRole("button", { name: column, exact: true })).toBeInTheDocument();

      const sortButton = roleNamed("button", column);
      const label = page.getByText(column, { exact: true }).element();
      expect(textBoxOf(label).left).toBe(textBoxOf(roleNamed("cell", cellText)).left);
      expectUnclipped(sortButton, ringBoxOf(sortButton), `${column} sort button's focus ring`);
    }
  );

  // Oracle: the text of the amounts themselves, measured over each number span's contents. 1,234.5,
  // 20 and 300 differ in width, so only end alignment puts their last digits on one edge.
  it("ends the amounts of a number column on one edge", async () => {
    renderInEnglish(<RegisteredTable />);
    await expect.element(page.getByRole("cell", { name: "1,234.5", exact: true })).toBeInTheDocument();

    const ends = ["1,234.5", "20", "300"].map((amount) => {
      const number = roleNamed("cell", amount).querySelector("[data-slot=data-table-number]");
      if (!number) throw new Error(`Expected the number span of ${amount}`);
      return textBoxOf(number).right;
    });
    expect(new Set(ends).size).toBe(1);
  });

  // Oracle: the row's plain text, written out: its cells joined by a tab on one line, as a copy of
  // the row reads it. A number that lays out as a block moves to a line of its own.
  it("keeps an amount on its row's line in the row's plain text", async () => {
    renderInEnglish(<RegisteredTable />);
    await expect.element(page.getByRole("cell", { name: "1,234.5", exact: true })).toBeInTheDocument();

    expect(roleNamed("cell", "Bergen").closest("tr")?.innerText).toBe("Bergen\t1,234.5");
  });
});

describe("DataTable registered pagination", () => {
  function SelectorTable(): ReactElement {
    const table = useFuseTable({ columns: registeredColumns, data: ORDERS_25 }, (state) => ({
      sorting: state.sorting,
    }));
    return (
      <table.AppTable>
        <table.Content />
        <table.Pagination />
      </table.AppTable>
    );
  }

  it("updates table.Pagination and table.Content when the useFuseTable selector omits pagination", async () => {
    renderInEnglish(<SelectorTable />);

    expect(page.getByText("Page 1 of 3", { exact: true }).element()).toBeTruthy();
    await userEvent.click(pageButtons().next);
    await expect.element(page.getByText("Page 2 of 3", { exact: true })).toBeVisible();
    await expect.element(page.getByRole("cell", { name: "Customer 11", exact: true })).toBeVisible();
  });
});

describe("DataTable registered pagination after filtering", () => {
  const filtering = createFuseTableHook({
    features: tableFeatures({
      columnFilteringFeature,
      rowPaginationFeature,
      filteredRowModel: createFilteredRowModel(),
      paginatedRowModel: createPaginatedRowModel(),
      filterFns,
    }),
  });

  const filterColumnHelper = filtering.createAppColumnHelper<Order>();
  const filterColumns = filterColumnHelper.columns([
    filterColumnHelper.accessor("customer", {
      header: "Customer",
      filterFn: "includesString",
      cell: ({ cell }) => <cell.TextCell />,
    }),
  ]);

  function FilteredTable(): ReactElement {
    // The selector omits the filters, so only the registered parts' own subscriptions re-render.
    const table = filtering.useAppTable({ columns: filterColumns, data: ORDERS_25 }, (state) => ({
      pagination: state.pagination,
    }));
    return (
      <table.AppTable>
        <button
          type="button"
          onClick={() => {
            table.getColumn("customer")?.setFilterValue("Customer 2");
          }}>
          Filter
        </button>
        <table.Content />
        <table.Pagination />
      </table.AppTable>
    );
  }

  it("follows the filtered rows, page count and moves on page index 0", async () => {
    renderInEnglish(<FilteredTable />);

    expect(page.getByText("Page 1 of 3", { exact: true }).element()).toBeTruthy();
    await userEvent.click(roleNamed("button", "Filter"));
    // "Customer 2" and "Customer 20" through "Customer 25": seven rows, one page.
    await expect.element(page.getByText("Page 1 of 1", { exact: true })).toBeVisible();
    expect(disabledMoves()).toEqual([true, true, true, true]);
    expect(page.getByRole("cell", { name: "Customer 25", exact: true }).query()).not.toBeNull();
    expect(page.getByRole("cell", { name: "Customer 1", exact: true }).query()).toBeNull();
  });
});

const emptyInvoices =
  "No invoices match “Aleksandra Wiśniewska-Kowalczyk” in the selected period of 1 January 2026 – 31 December 2026.";

const monthColumns = appColumns.columns([appColumns.accessor("id", { header: "Month" })]);

function EmptyTable({
  empty,
  dir,
  style,
}: {
  readonly empty?: ReactNode;
  readonly dir?: string;
  readonly style?: CSSProperties;
}): ReactElement {
  const table = useFuseTable({ columns: monthColumns, data: NO_ORDERS });
  return (
    <table.AppTable>
      <table.Content empty={empty} dir={dir} style={style} />
    </table.AppTable>
  );
}

const sizedFeatures = tableFeatures({ columnSizingFeature, rowPaginationFeature });
const sizedMonthColumns = createColumnHelper<typeof sizedFeatures, Order>().columns([
  { id: "month", accessorFn: (order) => order.id, header: "Month", size: 240 },
]);

/** A table with one 240px Month column and no rows, whose empty message is 400px wide. */
function SizedEmptyTable(): ReactElement {
  const table = useTable({ features: sizedFeatures, columns: sizedMonthColumns, data: NO_ORDERS });
  return (
    <DataTable.Root table={table} aria-label="Invoices">
      <DataTable.Header table={table} />
      <DataTable.Body table={table} empty={<div style={{ width: 400 }}>No invoices</div>} />
    </DataTable.Root>
  );
}

/** How far the center of an empty message's text lies from the center of its viewport's visible box. */
function messageOffCenter(cell: HTMLElement): number {
  const box = cell.closest("[data-slot=table-viewport]");
  if (!box) throw new Error("Expected the table's viewport");
  const text = document.createRange();
  text.selectNodeContents(cell.firstElementChild ?? cell);
  const rect = text.getBoundingClientRect();
  const visibleCenter = box.getBoundingClientRect().left + box.clientLeft + box.clientWidth / 2;
  return Math.abs(rect.left + rect.width / 2 - visibleCenter);
}

describe("DataTable empty message", () => {
  it("lets an empty table grow after its host widens and after it reappears", async () => {
    renderInEnglish(
      <div style={{ width: 320 }}>
        <div style={{ display: "inline-block" }}>
          <EmptyTable empty={emptyInvoices} />
        </div>
      </div>
    );
    const cell = roleNamed("cell", emptyInvoices);
    const host = cell.closest("[data-slot=table-container]")?.parentElement;
    if (!host?.parentElement) throw new Error("Expected the table's host and its parent");
    const parent = host.parentElement;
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

  it("keeps a fitting empty message on one line after measuring a fractional width", async () => {
    renderInEnglish(
      <div style={{ display: "inline-block" }}>
        <EmptyTable
          empty={
            <span style={{ display: "block", lineHeight: "20px" }}>
              <span style={{ display: "inline-block", width: 134.125 }}>November</span>
              <wbr />
              <span style={{ display: "inline-block", width: 134.125 }}>readings</span>
            </span>
          }
        />
      </div>
    );
    const first = page.getByText("November", { exact: true }).element();
    const second = page.getByText("readings", { exact: true }).element();
    expect(second.getBoundingClientRect().top).toBe(first.getBoundingClientRect().top);
    await nextFrames();
    expect(second.getBoundingClientRect().top).toBe(first.getBoundingClientRect().top);
  });

  it("keeps Clear filters above a fitting empty message", () => {
    renderInEnglish(
      <div style={{ width: 320 }}>
        <EmptyTable
          empty={
            <>
              <span>No invoices match the selected period.</span>
              <button type="button" style={{ position: "absolute", insetInlineEnd: 0, top: 0 }}>
                Clear filters
              </button>
            </>
          }
        />
      </div>
    );
    const message = page.getByText("No invoices match the selected period.").element();
    const control = roleNamed("button", "Clear filters");
    expect(Math.max(0, control.getBoundingClientRect().bottom - message.getBoundingClientRect().top)).toBe(0);
  });

  it.each([
    { pane: "rtl", table: "ltr", width: 540 },
    { pane: "ltr", table: "rtl", width: 1200 },
  ])(
    "centers the empty message in the visible width of a $pane pane around a $table table",
    async ({ pane, table, width }) => {
      renderThemed(
        <LocaleProvider locale="fi-FI">
          <div dir={pane} style={{ width: 320 }}>
            <EmptyTable dir={table} style={{ minWidth: width }} />
          </div>
        </LocaleProvider>
      );
      const cell = roleNamed("cell", "Ei tuloksia.");
      await expect.poll(() => messageOffCenter(cell)).toBeLessThan(1);
    }
  );

  it("clips a wide empty message to a sized column without making the viewport scroll", async () => {
    renderInEnglish(
      <div style={{ width: 320 }}>
        <SizedEmptyTable />
      </div>
    );
    const box = roleNamed("cell", "No invoices").closest("[data-slot=table-viewport]");
    if (!box) throw new Error("Expected the table's viewport");
    await nextFrames(2);
    expect([box.scrollWidth, box.getAttribute("tabindex")]).toEqual([box.clientWidth, null]);
  });

  it("centers a short empty message before the first measurement", () => {
    useFakeFrames();
    renderThemed(
      <LocaleProvider locale="fi-FI">
        <div style={{ width: 320 }}>
          <EmptyTable />
        </div>
      </LocaleProvider>
    );
    expect(messageOffCenter(roleNamed("cell", "Ei tuloksia."))).toBeLessThan(1);
  });
});

describe("DataTable column toggle", () => {
  const LABELS = new Map([
    ["customer", "Customer"],
    ["amount", "Amount"],
  ]);

  function ToggleTable({ data }: { readonly data: Order[] }): ReactElement {
    const table = useFuseTable({ columns: registeredColumns, data });
    return (
      <table.AppTable>
        <table.ColumnToggle getLabel={(column) => LABELS.get(column.id) ?? column.id} />
        <table.Content />
      </table.AppTable>
    );
  }

  it("hides and shows columns, and the empty row spans the visible columns", async () => {
    renderInEnglish(<ToggleTable data={[]} />);

    expect(roleNamed("cell", "No results.").getAttribute("colspan")).toBe("2");

    await userEvent.click(roleNamed("button", "Columns"));
    // The locator waits for the menu, which opens a frame after the press.
    await userEvent.click(page.getByRole("menuitemcheckbox", { name: "Amount", exact: true }));
    await expect.element(page.getByRole("columnheader", { name: "Amount" })).not.toBeInTheDocument();
    expect(roleNamed("cell", "No results.").getAttribute("colspan")).toBe("1");

    await userEvent.click(roleNamed("menuitemcheckbox", "Amount"));
    await expect.element(page.getByRole("columnheader", { name: "Amount" })).toBeInTheDocument();
    expect(roleNamed("cell", "No results.").getAttribute("colspan")).toBe("2");

    // With every column hidden the table has no headers, and keeps the container's full width.
    await userEvent.click(roleNamed("menuitemcheckbox", "Customer"));
    await userEvent.click(roleNamed("menuitemcheckbox", "Amount"));
    await expect.element(page.getByRole("columnheader")).not.toBeInTheDocument();
    const table = roleNamed("cell", "No results.").closest("table");
    expect(table?.getBoundingClientRect().width).toBe(table?.parentElement?.getBoundingClientRect().width);
  });
});

describe("DataTable selection", () => {
  const selectionColumns = appColumns.columns([
    selectColumn(appColumns, { getRowLabel: (order) => `Select order ${String(order.id)}` }),
    appColumns.accessor("customer", { header: "Customer", cell: ({ cell }) => <cell.TextCell /> }),
  ]);

  function SelectionTable({ isSingle = false }: { readonly isSingle?: boolean }): ReactElement {
    const table = useFuseTable({
      columns: selectionColumns,
      data: ORDERS_3,
      enableMultiRowSelection: !isSingle,
      initialState: { pagination: { pageIndex: 0, pageSize: 2 } },
    });
    return (
      <table.AppTable>
        <table.Content />
        <table.Pagination />
      </table.AppTable>
    );
  }

  function checkbox(name: string): HTMLElement {
    return roleNamed("checkbox", name);
  }

  it("gives each row checkbox its own name and scopes select-all to the page, with an indeterminate state", async () => {
    renderInEnglish(<SelectionTable />);

    expect(checkbox("Select order 1")).not.toBe(checkbox("Select order 2"));
    expect(page.getByRole("checkbox").elements()).toHaveLength(3);

    await userEvent.click(checkbox("Select order 1"));
    await expect
      .element(page.getByRole("checkbox", { name: "Select all rows on this page" }))
      .toHaveAttribute("aria-checked", "mixed");
    expect(roleNamed("checkbox", "Select order 1").closest("tr")?.getAttribute("data-state")).toBe(
      "selected"
    );

    await userEvent.click(checkbox("Select all rows on this page"));
    await expect
      .element(page.getByRole("checkbox", { name: "Select order 2" }))
      .toHaveAttribute("aria-checked", "true");
    expect(checkbox("Select all rows on this page").getAttribute("aria-checked")).toBe("true");

    await userEvent.click(pageButtons().next);
    await expect
      .element(page.getByRole("checkbox", { name: "Select order 3" }))
      .toHaveAttribute("aria-checked", "false");
    expect(checkbox("Select all rows on this page").getAttribute("aria-checked")).toBe("false");
  });

  it("offers no select-all when a selection holds one row, and names the header without visible text in a column as narrow", () => {
    const { unmount } = renderInEnglish(<SelectionTable />);
    const { width } = roleNamed("columnheader", "Select all rows on this page").getBoundingClientRect();
    unmount();
    renderInEnglish(<SelectionTable isSingle />);

    const header = roleNamed("columnheader", "Selection");
    expect(header.getBoundingClientRect().width).toBe(width);
    expect(header.querySelector("[role=checkbox]")).toBeNull();
    const name = header.querySelector("[data-slot=data-table-selection-header]");
    if (name === null) throw new Error("expected the header's hidden name");
    expect(getComputedStyle(name).clipPath).toBe("inset(50%)");
  });
});

describe("DataTable row selection eligibility", () => {
  const eligibilityColumns = appColumns.columns([
    appColumns.display({
      id: "select",
      header: "Select",
      cell: ({ row }) => (
        <DataTable.SelectRow row={row} label={`Select order ${String(row.original.id)}`} disabled={false} />
      ),
    }),
  ]);

  function EligibilityTable(): ReactElement {
    const table = useFuseTable({
      columns: eligibilityColumns,
      data: ORDERS_3,
      enableRowSelection: (row) => row.original.id !== 2,
    });
    return (
      <table.AppTable>
        <table.Content />
      </table.AppTable>
    );
  }

  it("keeps an ineligible row's checkbox disabled under an explicit disabled={false}", () => {
    renderInEnglish(<EligibilityTable />);

    expect(roleNamed("checkbox", "Select order 2").hasAttribute("data-disabled")).toBe(true);
    expect(roleNamed("checkbox", "Select order 1").hasAttribute("data-disabled")).toBe(false);
  });
});

describe("DataTable registered row override", () => {
  const rowFeatures = tableFeatures({});

  function AppRow({ row }: RegisteredRowProps<Row<typeof rowFeatures, Order>>): ReactElement {
    return (
      <tr data-testid="app-row">
        <td>{row.original.customer}</td>
      </tr>
    );
  }

  const withRow = createFuseTableHook({ features: rowFeatures, tableComponents: { Row: AppRow } });

  const rowColumnHelper = withRow.createAppColumnHelper<Order>();
  const rowColumns = rowColumnHelper.columns([
    rowColumnHelper.accessor("customer", {
      header: "Customer",
      cell: ({ cell }) => <cell.TextCell />,
    }),
  ]);

  function OverrideTable(): ReactElement {
    const table = withRow.useAppTable({ columns: rowColumns, data: ORDERS });
    return (
      <table.AppTable>
        <table.Content />
      </table.AppTable>
    );
  }

  it("renders the default rows of table.Content through the app's registered Row", () => {
    renderInEnglish(<OverrideTable />);

    expect(roleNamed("cell", "Bergen").closest("tr")?.getAttribute("data-testid")).toBe("app-row");
  });
});

/** One pressable row of `ORDERS` over the given columns. */
function PressableTable({
  columns,
  onPress,
}: {
  readonly columns: ReadonlyArray<ColumnDef<typeof features, Order, unknown>>;
  readonly onPress: (id: number) => void;
}): ReactElement {
  const table = useFuseTable({ columns, data: ORDERS.slice(0, 1) });
  return (
    <table.AppTable>
      <table.Content>
        {(row) => (
          <table.Row
            row={row}
            onPress={() => {
              onPress(row.original.id);
            }}
          />
        )}
      </table.Content>
    </table.AppTable>
  );
}

describe("DataTable row press", () => {
  const pressColumns = appColumns.columns([
    appColumns.accessor("customer", {
      header: "Customer",
      cell: ({ cell, row }) => (
        <a href={`#order-${String(row.original.id)}`}>
          <cell.TextCell />
        </a>
      ),
    }),
    appColumns.accessor("amount", { header: "Amount", cell: ({ cell }) => <cell.NumberCell /> }),
    appColumns.display({
      id: "actions",
      header: "Actions",
      cell: () => (
        <button type="button" aria-label="Archive">
          <svg aria-hidden="true" width="16" height="16">
            <rect width="16" height="16" />
          </svg>
        </button>
      ),
    }),
  ]);

  it("fires on a cell click, ignores interactive descendants, and keeps the row role", async () => {
    const pressed: number[] = [];
    renderInEnglish(
      <PressableTable
        columns={pressColumns}
        onPress={(id) => {
          pressed.push(id);
        }}
      />
    );

    await userEvent.click(roleNamed("cell", "1,234.5"));
    expect(pressed).toEqual([1]);

    await userEvent.click(roleNamed("link", "Bergen"));
    await userEvent.click(roleNamed("button", "Archive"));
    const icon = roleNamed("button", "Archive").querySelector("svg");
    if (icon === null) {
      throw new Error("expected the Archive icon");
    }
    icon.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(pressed).toEqual([1]);

    const row = roleNamed("cell", "1,234.5").closest("tr");
    expect(row?.hasAttribute("role")).toBe(false);
    expect(row?.hasAttribute("tabindex")).toBe(false);
    expect(page.getByRole("row").elements()).toContain(row);
  });
});

describe("DataTable row press past Fuse widgets and text selection", () => {
  const widgetColumns = appColumns.columns([
    appColumns.accessor("customer", { header: "Customer", cell: ({ cell }) => <cell.TextCell /> }),
    appColumns.display({
      id: "priority",
      header: "Priority",
      cell: () => (
        <RadioGroup label="Priority" isLabelHidden defaultValue="low" orientation="horizontal">
          <RadioIconButton value="low" aria-label="Low">
            L
          </RadioIconButton>
          <RadioIconButton value="high" aria-label="High">
            H
          </RadioIconButton>
        </RadioGroup>
      ),
    }),
    appColumns.display({
      id: "share",
      header: "Share",
      cell: () => <Slider aria-label="Share" defaultValue={0} className="w-40" />,
    }),
    appColumns.display({
      id: "note",
      header: "Note",
      cell: () => (
        <div role="textbox" aria-label="Note" contentEditable suppressContentEditableWarning>
          Call first
        </div>
      ),
    }),
  ]);

  function renderWidgets(): number[] {
    const pressed: number[] = [];
    renderInEnglish(
      <PressableTable
        columns={widgetColumns}
        onPress={(id) => {
          pressed.push(id);
        }}
      />
    );
    return pressed;
  }

  it("lets a radio, a slider and an editable region own their clicks", async () => {
    const pressed = renderWidgets();

    await userEvent.click(roleNamed("radio", "High"));
    expect(roleNamed("radio", "High").getAttribute("aria-checked")).toBe("true");

    // The slider's track has no role; a pointer press on it is what moves the thumb.
    const control = roleNamed("slider", "Share").closest("[data-slot=slider-control]");
    if (!(control instanceof HTMLElement)) {
      throw new Error("expected the slider control");
    }
    const { width, height } = control.getBoundingClientRect();
    await userEvent.click(control, { position: { x: width - 2, y: height / 2 } });
    expect(roleNamed("slider", "Share")).not.toHaveProperty("value", "0");

    await userEvent.click(roleNamed("textbox", "Note"));
    expect(pressed).toEqual([]);

    await userEvent.click(roleNamed("cell", "Bergen"));
    expect(pressed).toEqual([1]);
  });

  it("does not press a row when the click ends a text selection inside it", () => {
    const pressed = renderWidgets();
    const cell = roleNamed("cell", "Bergen");

    const selection = window.getSelection();
    selection?.selectAllChildren(cell);
    expect(selection?.isCollapsed).toBe(false);
    // A drag that selects text ends in a click on the text, with the selection still made.
    cell.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(pressed).toEqual([]);

    selection?.removeAllRanges();
    cell.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(pressed).toEqual([1]);
  });

  it("presses while text outside the row stays selected", () => {
    const pressed = renderWidgets();
    const selection = window.getSelection();
    selection?.selectAllChildren(roleNamed("columnheader", "Customer"));
    roleNamed("cell", "Bergen").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(pressed).toEqual([1]);
    selection?.removeAllRanges();
  });
});

describe("DataTable row press through a portal", () => {
  const menuColumns = appColumns.columns([
    appColumns.accessor("customer", { header: "Customer", cell: ({ cell }) => <cell.TextCell /> }),
    appColumns.display({
      id: "actions",
      header: "Actions",
      cell: ({ row }) => (
        <DropdownMenu.Root>
          <DropdownMenu.Trigger
            render={<Button variant="ghost" size="icon-sm" aria-label="Order actions" />}
          />
          <DropdownMenu.Content>
            <DropdownMenu.Item
              onClick={() => {
                archived.push(row.original.id);
              }}>
              Archive
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Root>
      ),
    }),
  ]);

  const archived: number[] = [];

  it("runs a portaled menu item on click and on Enter without pressing the row", async () => {
    archived.length = 0;
    const pressed: number[] = [];
    renderInEnglish(
      <PressableTable
        columns={menuColumns}
        onPress={(id) => {
          pressed.push(id);
        }}
      />
    );

    await openMenu("Order actions");
    const item = roleNamed("menuitem", "Archive");
    expect(item.closest("tr")).toBeNull();
    await userEvent.click(item);
    expect(archived).toEqual([1]);
    expect(pressed).toEqual([]);

    await openMenu("Order actions");
    const again = roleNamed("menuitem", "Archive");
    again.focus();
    await userEvent.keyboard("{Enter}");
    expect(archived).toEqual([1, 1]);
    expect(pressed).toEqual([]);
  });
});

describe("DataTable row actions", () => {
  const log: string[] = [];

  const actionColumns = appColumns.columns([
    appColumns.accessor("customer", {
      header: ({ header }) => <header.SortButton>Customer</header.SortButton>,
      cell: ({ cell }) => <cell.TextCell />,
    }),
    actionsColumn(appColumns, {
      getRowName: (order) => order.customer,
      items: (order) => (
        <>
          <DropdownMenu.Item
            onClick={() => {
              log.push(`Edited ${order.customer}`);
            }}>
            Edit
          </DropdownMenu.Item>
          <DropdownMenu.Separator />
          <DropdownMenu.Item
            variant="destructive"
            onClick={() => {
              log.push(`Archived ${order.customer}`);
            }}>
            Archive
          </DropdownMenu.Item>
        </>
      ),
    }),
  ]);

  function ActionsTable(): ReactElement {
    const table = useFuseTable({ columns: actionColumns, data: ORDERS });
    return (
      <table.AppTable>
        <table.ColumnToggle />
        <table.Content />
      </table.AppTable>
    );
  }

  it("names every trigger after its row, and the actions header without visible text, with no sort or hide control", async () => {
    renderInEnglish(<ActionsTable />);

    const triggers = ["Bergen", "Alta", "Oslo"].map((name) => roleNamed("button", `Actions for ${name}`));
    expect(new Set(triggers).size).toBe(3);

    const header = columnHeader("Actions");
    const name = header.firstElementChild;
    if (name === null) {
      throw new Error("expected the header's hidden name");
    }
    expectVisuallyHidden(name, "actions header name");
    expect(header.hasAttribute("aria-sort")).toBe(false);
    expect(header.querySelector("button")).toBeNull();

    await userEvent.click(roleNamed("button", "Columns"));
    await expect.element(page.getByRole("menuitemcheckbox", { name: "customer" })).toBeVisible();
    expect(page.getByRole("menuitemcheckbox").elements()).toHaveLength(1);
  });

  it("opens the menu aligned to the trigger's end and runs an item's handler", async () => {
    log.length = 0;
    // Near the viewport's right edge Base UI flips a start-aligned menu to the end, so the table
    // stays narrow enough for either alignment to fit.
    renderInEnglish(
      <div style={{ width: 220 }}>
        <ActionsTable />
      </div>
    );

    await openMenu("Actions for Alta");
    const trigger = roleNamed("button", "Actions for Alta");
    const menu = roleNamed("menu", "Actions for Alta");
    await expect.element(page.getByRole("menu")).toBeVisible();
    const { left, right } = trigger.getBoundingClientRect();
    const { width } = menu.getBoundingClientRect();
    expect(left + width).toBeLessThan(document.documentElement.clientWidth);
    expect(right - width).toBeGreaterThan(0);
    // The menu can show at its first coordinates before Base UI positions it.
    await expect
      .poll(() => Math.abs(menu.getBoundingClientRect().right - trigger.getBoundingClientRect().right))
      .toBeLessThan(1);

    await userEvent.click(roleNamed("menuitem", "Edit"));
    expect(log).toEqual(["Edited Alta"]);
  });
});

describe("DataTable registered cells", () => {
  const mistypedColumns = appColumns.columns([
    appColumns.accessor("customer", { header: "Customer", cell: ({ cell }) => <cell.NumberCell /> }),
    appColumns.accessor("customer", {
      id: "placed",
      header: "Placed",
      cell: ({ cell }) => <cell.DateCell />,
    }),
  ]);

  function MistypedTable(): ReactElement {
    const table = useFuseTable({ columns: mistypedColumns, data: ORDERS.slice(0, 1) });
    return (
      <table.AppTable>
        <table.Content />
      </table.AppTable>
    );
  }

  it("renders a value of the wrong type as its raw text", () => {
    renderInEnglish(<MistypedTable />);

    expect(page.getByRole("cell", { name: "Bergen", exact: true }).elements()).toHaveLength(2);
  });
});

describe("DataTable app cell overrides", () => {
  type Invoice = { readonly amount: number; readonly placed: Date };

  const INVOICES: Invoice[] = [{ amount: 1234.5, placed: new Date(2026, 0, 15) }];

  const overrides = createFuseTableHook({
    features: tableFeatures({}),
    cellComponents: {
      NumberCell: (props: NumberCellProps) => <NumberCell maximumFractionDigits={0} {...props} />,
      DateCell: () => <span>Date withheld</span>,
    },
  });

  const invoiceColumns = overrides.createAppColumnHelper<Invoice>();

  const columns = invoiceColumns.columns([
    invoiceColumns.accessor("amount", { header: "Rounded", cell: ({ cell }) => <cell.NumberCell /> }),
    invoiceColumns.accessor("amount", {
      id: "precise",
      header: "Precise",
      cell: ({ cell }) => <cell.NumberCell maximumFractionDigits={2} />,
    }),
    invoiceColumns.accessor("placed", { header: "Placed", cell: ({ cell }) => <cell.DateCell /> }),
  ]);

  function InvoiceTable(): ReactElement {
    const table = overrides.useAppTable({ columns, data: INVOICES });
    return (
      <table.AppTable>
        <table.Content />
      </table.AppTable>
    );
  }

  it("renders the app's tweaked and replaced cells in place of Fuse's", () => {
    renderInEnglish(<InvoiceTable />);

    const cells = page
      .getByRole("cell")
      .elements()
      .map((cell) => cell.textContent);
    expect(cells).toEqual(["1,235", "1,234.5", "Date withheld"]);
  });
});

describe("DataTable date cells", () => {
  // 2026-10-01T00:00Z is still 30 September in New York and already 1 October in Tokyo.
  const MIDNIGHT_UTC = new Date(Date.UTC(2026, 9, 1));

  function DateCells(): ReactElement {
    return (
      <table>
        <tbody>
          <tr>
            <td>
              <DataTable.Date value={MIDNIGHT_UTC} />
            </td>
            <td>
              <DataTable.Date value={MIDNIGHT_UTC} timeZone="Asia/Tokyo" />
            </td>
            <td>
              <DataTable.DateTime value={MIDNIGHT_UTC} />
            </td>
          </tr>
        </tbody>
      </table>
    );
  }

  it("format in the provider's zone unless the cell names its own", () => {
    renderThemed(
      <LocaleProvider locale="nb-NO" timeZone="America/New_York">
        <DateCells />
      </LocaleProvider>
    );

    // CLDR nb: the medium date `d. MMM y`, the short time `HH:mm`, joined by `{1}, {0}`. Every space
    // is U+00A0.
    expect(
      page
        .getByRole("cell")
        .elements()
        .map((cell) => cell.textContent)
    ).toEqual(["30.\u00a0sep.\u00a02026", "1.\u00a0okt.\u00a02026", "30.\u00a0sep.\u00a02026,\u00a020:00"]);
  });
});

/**
 * A controlled column toggle and rows-per-page list: the owner's `open` decides whether each popup
 * shows, and a trigger press only reports the request.
 */
describe("DataTable controlled popups", () => {
  type OpenChange = { readonly open: boolean; readonly reason: string };

  function ControlledToggleTable({
    open,
    onChange,
  }: {
    readonly open: boolean;
    readonly onChange: (change: OpenChange) => void;
  }): ReactElement {
    const table = useFuseTable({ columns: registeredColumns, data: ORDERS_3 });
    return (
      <table.AppTable>
        <table.ColumnToggle
          open={open}
          onOpenChange={(next, details) => {
            onChange({ open: next, reason: details.reason });
          }}
        />
        <table.Content />
      </table.AppTable>
    );
  }

  function ControlledPageSizeTable({
    open,
    onChange,
  }: {
    readonly open: boolean;
    readonly onChange: (change: OpenChange) => void;
  }): ReactElement {
    const table = useTable({
      features,
      columns: plainColumns,
      data: ORDERS_25,
      initialState: { pagination: { pageIndex: 0, pageSize: 10 } },
    });
    return (
      <DataTable.Pagination
        table={table}
        pageSizeOpen={open}
        onPageSizeOpenChange={(next, details) => {
          onChange({ open: next, reason: details.reason });
        }}
      />
    );
  }

  // Oracle: a controlled popup shows exactly when its owner's `open` is true, and a press on
  // the trigger only asks the owner, through the change callback with Base UI's reason. Base UI
  // asks in the next animation frame after a mouse press, so each test polls the record, then
  // checks it again two frames later so a repeated request fails.
  it("opens and closes table.ColumnToggle's menu from open, and reports a trigger press", async () => {
    const changes: OpenChange[] = [];
    const record = (change: OpenChange) => {
      changes.push(change);
    };
    const { rerender } = renderInEnglish(<ControlledToggleTable open onChange={record} />);
    await expect.element(page.getByRole("menu")).toBeInTheDocument();

    rerender(<ControlledToggleTable open={false} onChange={record} />);
    await expect.element(page.getByRole("menu")).not.toBeInTheDocument();

    await userEvent.click(roleNamed("button", "Columns"));
    await expect.poll(() => changes).toEqual([{ open: true, reason: "trigger-press" }]);
    await nextFrames(2);
    expect(changes).toEqual([{ open: true, reason: "trigger-press" }]);
    expect(page.getByRole("menu").query()).toBeNull();
  });

  it("opens and closes the rows-per-page list from pageSizeOpen, and reports a trigger press", async () => {
    const changes: OpenChange[] = [];
    const record = (change: OpenChange) => {
      changes.push(change);
    };
    const { rerender } = renderInEnglish(<ControlledPageSizeTable open onChange={record} />);
    await expect.element(page.getByRole("listbox")).toBeInTheDocument();

    rerender(<ControlledPageSizeTable open={false} onChange={record} />);
    await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();

    await userEvent.click(roleNamed("combobox", "Rows per page"));
    await expect.poll(() => changes).toEqual([{ open: true, reason: "trigger-press" }]);
    await nextFrames(2);
    expect(changes).toEqual([{ open: true, reason: "trigger-press" }]);
    expect(page.getByRole("listbox").query()).toBeNull();
  });
});

describe("DataTable column resizing", () => {
  /**
   * A recorder for a table's `onSizing` prop.
   *
   * @returns Every `columnSizing` state the table commits, in order, and the callback that records them.
   */
  function recordSizings() {
    const sizings: ColumnSizingState[] = [];
    const onSizing = (sizing: ColumnSizingState): void => {
      sizings.push(sizing);
    };
    return { sizings, onSizing };
  }

  /**
   * Renders the ticket table and waits for the handles to name their header cells.
   *
   * @param options - The ticket table's `locked` prop, and whether to render the table inside a host
   * element whose React `onKeyDown` handler records each key it receives.
   * @returns Every `columnSizing` state the table commits, every key the host receives, both in order,
   * and the render's `rerender`.
   */
  async function renderTickets({
    locked = false,
    keyHost = false,
  }: { readonly locked?: boolean; readonly keyHost?: boolean } = {}) {
    const { sizings, onSizing } = recordSizings();
    const keys: string[] = [];
    const table = <ResizableTicketTable onSizing={onSizing} locked={locked} />;
    const { rerender } = renderInEnglish(
      keyHost ? (
        // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- a host's key handler around the table, the shape the handle's keys must not reach
        <div
          onKeyDown={(event) => {
            keys.push(event.key);
          }}>
          {table}
        </div>
      ) : (
        table
      )
    );
    await expect.element(page.getByRole("columnheader", { name: "Status", exact: true })).toBeInTheDocument();
    return { sizings, onSizing, keys, rerender };
  }

  function widthOf(name: string): number {
    return columnHeader(name).getBoundingClientRect().width;
  }

  function handle(name: string): HTMLElement {
    return roleNamed("separator", `Resize ${name} column`);
  }

  /**
   * Presses a handle, moves the pointer to each of `moves`, in px right of the press, runs `during`
   * with the button held, then releases.
   */
  async function dragHandle(
    name: string | HTMLElement,
    moves: number | readonly number[],
    during?: () => void | Promise<void>
  ): Promise<void> {
    const separator = name instanceof HTMLElement ? name : handle(name);
    const start = separator.getBoundingClientRect();
    const container = separator.closest("[data-slot=table-container]");
    if (!(container instanceof HTMLElement)) {
      throw new Error("expected the table container");
    }
    const box = container.getBoundingClientRect();
    await userEvent.hover(separator);
    await whilePointerPressed(async () => {
      for (const dx of [moves].flat()) {
        await userEvent.hover(container, {
          position: {
            x: start.left + start.width / 2 + dx - box.left,
            y: start.top + start.height / 2 - box.top,
          },
        });
      }
      await during?.();
    });
  }

  /**
   * Listens for the next press on `element`.
   *
   * @returns A function that returns the pressing pointer's id once the press has happened.
   */
  function nextPointerId(element: HTMLElement): () => number {
    let id: number | undefined;
    element.addEventListener(
      "pointerdown",
      (event) => {
        id = event.pointerId;
      },
      { once: true }
    );
    return () => {
      if (id === undefined) {
        throw new Error("expected a press on the element");
      }
      return id;
    };
  }

  /** The value and maximum Chromium's accessibility tree exposes for a separator. */
  async function exposedRange(name: string): Promise<{ value: number; max: number }> {
    const node = (await axNodes()).find(
      (each) => each.role?.value === "separator" && each.name?.value === name
    );
    if (node === undefined) {
      throw new Error(`expected a separator named ${name} in the accessibility tree`);
    }
    return { value: Number(node.value?.value), max: Number(axProperty(node, "valuemax")) };
  }

  /** The width a handle announces, which its column must render at. */
  function announced(separator: HTMLElement): number {
    return Number(separator.getAttribute("aria-valuenow"));
  }

  // Oracle: the sizes and bounds the fixture's column definitions write by hand.
  it("names each handle after its column, reports its width and bounds, and skips a column that cannot resize", async () => {
    await renderTickets();

    const subject = handle("Subject");
    expect(subject.getAttribute("aria-orientation")).toBe("vertical");
    expect(subject.tabIndex).toBe(0);
    expect(subject.getAttribute("aria-valuenow")).toBe("160");
    expect(subject.getAttribute("aria-valuemin")).toBe("120");
    expect(subject.getAttribute("aria-valuemax")).toBe("200");
    expect(subject.getAttribute("aria-valuetext")).toBe("160 pixels");
    expect(widthOf("Subject")).toBe(announced(subject));
    // The handle's name and width stay out of the header cell's name.
    expect(subject.closest("th")).toBe(columnHeader("Subject"));

    // The handle's 32px minimum raises TanStack's default `minSize` of 20. Without a `maxSize` the
    // handle announces TanStack's resolved maximum, not ARIA's default of 100. Chromium keeps
    // range values as 32-bit floats.
    expect(handle("Status").getAttribute("aria-valuemin")).toBe("32");
    expect(handle("Status").getAttribute("aria-valuemax")).toBe(String(Number.MAX_SAFE_INTEGER));
    expect(await exposedRange("Resize Status column")).toEqual({
      value: 100,
      max: Math.fround(Number.MAX_SAFE_INTEGER),
    });

    expect(page.getByRole("separator", { name: "Resize Ticket column" }).query()).toBeNull();
    expect(widthOf("Ticket")).toBe(TICKET_COLUMN_SIZE);
    expect(page.getByRole("separator").elements()).toHaveLength(2);
  });

  // Oracle: the 10px step from the issue's keyboard model, the fixture's 120 to 200px bounds, and
  // its 160px default, which Enter and a double-click restore.
  it("resizes from the keyboard within the column's bounds, and resets on Enter and double-click", async () => {
    const { sizings } = await renderTickets();
    const subject = handle("Subject");
    subject.focus();

    await userEvent.keyboard("{ArrowRight}");
    expect(subject.getAttribute("aria-valuenow")).toBe("170");
    expect(widthOf("Subject")).toBe(announced(subject));

    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(subject.getAttribute("aria-valuenow")).toBe("150");
    expect(widthOf("Subject")).toBe(announced(subject));

    await userEvent.keyboard("{Home}");
    expect(subject.getAttribute("aria-valuenow")).toBe("120");
    await userEvent.keyboard("{ArrowLeft}");
    expect(subject.getAttribute("aria-valuenow")).toBe("120");
    expect(widthOf("Subject")).toBe(announced(subject));

    await userEvent.keyboard("{End}");
    expect(subject.getAttribute("aria-valuenow")).toBe("200");
    await userEvent.keyboard("{ArrowRight}");
    expect(subject.getAttribute("aria-valuenow")).toBe("200");
    expect(widthOf("Subject")).toBe(announced(subject));

    // A key at a bound changes nothing, so it reports nothing.
    expect(sizings).toEqual([
      { subject: 170 },
      { subject: 160 },
      { subject: 150 },
      { subject: 120 },
      { subject: 200 },
    ]);

    await userEvent.keyboard("{Home}{Enter}");
    expect(subject.getAttribute("aria-valuenow")).toBe("160");
    expect(widthOf("Subject")).toBe(announced(subject));
    expect(sizings.slice(-2)).toEqual([{ subject: 120 }, {}]);

    await userEvent.keyboard("{End}");
    await userEvent.dblClick(subject);
    expect(subject.getAttribute("aria-valuenow")).toBe("160");
    expect(sizings.slice(-2)).toEqual([{ subject: 200 }, {}]);
  });

  // Oracle: an enclosing React `onKeyDown` handler, such as a form's Enter-to-submit or a header's
  // sort key, which a key the handle leaves alone does reach.
  it("keeps Enter, Left Arrow, Right Arrow, Home and End from an enclosing React onKeyDown handler", async () => {
    const { keys } = await renderTickets({ keyHost: true });
    handle("Subject").focus();

    await userEvent.keyboard("{ArrowRight}{ArrowLeft}{Home}{End}{Enter}x");
    expect(keys).toEqual(["x"]);
  });

  // Oracle: the fixture's 160px default less the 15px drag, which the release commits. A key pressed
  // during the drag must not commit a width of its own first, nor reach an enclosing React
  // `onKeyDown` handler, which a key the handle leaves alone does reach. The handle still cancels
  // End's default, which scrolls the page.
  it("ignores its keys during a pointer drag, so the release commits the dragged width", async () => {
    const { sizings, keys } = await renderTickets({ keyHost: true });
    const subject = handle("Subject");

    await dragHandle("Subject", -15, async () => {
      await userEvent.keyboard("{Enter}{ArrowRight}{ArrowLeft}{Home}{End}x");
      expect(subject.getAttribute("aria-valuenow")).toBe("145");
      const end = new KeyboardEvent("keydown", { key: "End", bubbles: true, cancelable: true });
      subject.dispatchEvent(end);
      expect(end.defaultPrevented).toBe(true);
    });

    expect(keys).toEqual(["x"]);

    expect(sizings).toEqual([{ subject: 145 }]);
    expect(subject.getAttribute("aria-valuenow")).toBe("145");
    expect(widthOf("Subject")).toBe(announced(subject));
  });

  // Oracle: the fixture's px sizes, Ticket's 80px and Subject's 160px, which name widths at a 16px
  // root, so a 32px root draws each column twice as wide. The 50px drag is 25px at a 16px root, so
  // it saves 160 + 25 and moves the column's end edge with the pointer.
  it("scales its column widths with the root font size, and saves a drag in px at a 16px root", async () => {
    document.documentElement.style.fontSize = "32px";
    onTestFinished(() => {
      document.documentElement.style.removeProperty("font-size");
    });
    const { sizings } = await renderTickets();
    const subject = handle("Subject");
    expect(widthOf("Ticket")).toBe(TICKET_COLUMN_SIZE * 2);
    expect(widthOf("Subject")).toBe(widthOf("Ticket") * 2);

    // At this root the table is wider than the page, so the drag starts from a handle in view.
    subject.scrollIntoView({ block: "nearest", inline: "center" });
    const endBefore = columnHeader("Subject").getBoundingClientRect().right;
    await dragHandle("Subject", 50);

    expect(sizings).toEqual([{ subject: 185 }]);
    expect(subject.getAttribute("aria-valuenow")).toBe("185");
    const moved = columnHeader("Subject").getBoundingClientRect().right - endBefore;
    expect(Math.abs(moved - 50)).toBeLessThanOrEqual(1);
  });

  it("previews a pointer drag without rendering a row, commits once on release, and leaves sorting alone", async () => {
    const { sizings } = await renderTickets();
    const subject = handle("Subject");
    const startWidth = widthOf("Subject");
    const statusWidth = widthOf("Status");
    const rendersBefore = subjectCellRenders.count;
    await dragHandle("Subject", [-15, -30], () => {
      expect(widthOf("Subject")).toBe(startWidth - 30);
      expect(widthOf("Status")).toBe(statusWidth);
      expect(subject.getAttribute("aria-valuenow")).toBe("130");
      expect(subject.getAttribute("aria-valuetext")).toBe("130 pixels");
      expect(subjectCellRenders.count).toBe(rendersBefore);
      expect(sizings).toEqual([]);
    });

    expect(sizings).toEqual([{ subject: 130 }]);
    expect(subject.getAttribute("aria-valuenow")).toBe("130");
    expect(widthOf("Subject")).toBe(announced(subject));
    expect(columnHeader("Subject").getAttribute("aria-sort")).toBe("none");
  });

  it("cuts a header wider than its column short with an ellipsis, clear of the handle", async () => {
    renderInEnglish(<ResizableAssignmentTable />);
    await expect.element(page.getByRole("columnheader", { name: "Queue", exact: true })).toBeInTheDocument();

    const sortButton = roleNamed("button", "Assigned support queue");
    const label = page.getByText("Assigned support queue", { exact: true }).element();
    expect(label.scrollWidth).toBeGreaterThan(label.clientWidth);
    expect(getComputedStyle(label).textOverflow).toBe("ellipsis");
    expect(sortButton.getBoundingClientRect().right).toBeLessThanOrEqual(hitAreaOf(handle("Queue")).left);
    // The clip leaves the sort button's 2px focus ring whole.
    expectUnclipped(sortButton, ringBoxOf(sortButton), "Queue sort button's focus ring");

    // A plain-text label wider than its column stops inside the cell, before the handle. Its text
    // ends at the content edge of the nearest box that clips it, where the ellipsis goes.
    const channel = columnHeader("Channel");
    const text = page.getByText("Preferred reply channel", { exact: true }).element();
    expect(channel.contains(text)).toBe(true);
    const clip = clippingBoxOf(text);
    const clipStyle = getComputedStyle(clip);
    const clipBox = clip.getBoundingClientRect();
    const cell = channel.getBoundingClientRect();
    expect(clipBox.left).toBeGreaterThanOrEqual(cell.left);
    expect(
      clipBox.right -
        Number.parseFloat(clipStyle.borderRightWidth) -
        Number.parseFloat(clipStyle.paddingRight)
    ).toBeLessThanOrEqual(hitAreaOf(handle("Channel")).left);
    expect(clipBox.right).toBeLessThanOrEqual(cell.right);
  });

  it("previews a plain-parts drag on the dragged column alone", async () => {
    renderInEnglish(<PlainResizableTicketTable />);
    await expect.element(page.getByRole("columnheader", { name: "Status", exact: true })).toBeInTheDocument();
    const subject = handle("Subject");
    const subjectWidth = widthOf("Subject");
    const statusWidth = widthOf("Status");

    await dragHandle("Subject", -30, () => {
      expect(widthOf("Subject")).toBe(subjectWidth - 30);
      expect(widthOf("Status")).toBe(statusWidth);
    });

    expect(subject.getAttribute("aria-valuenow")).toBe("130");
    expect(widthOf("Subject")).toBe(subjectWidth - 30);
    expect(widthOf("Status")).toBe(statusWidth);
  });

  // Oracle: the header's own click handler, which a click on its label does reach.
  it("keeps the handle's clicks and double-clicks from a click-to-sort header", async () => {
    const sortings: SortingState[] = [];
    renderInEnglish(
      <PlainResizableTicketTable
        onSorting={(sorting) => {
          sortings.push(sorting);
        }}
      />
    );
    await expect
      .element(page.getByRole("columnheader", { name: "Subject", exact: true }))
      .toBeInTheDocument();

    await userEvent.click(handle("Subject"));
    await userEvent.dblClick(handle("Subject"));
    expect(sortings).toEqual([]);

    await userEvent.click(page.getByText("Subject", { exact: true }));
    expect(sortings).toEqual([[{ id: "subject", desc: false }]]);
  });

  // Oracle: a key chord with Alt, Control or Meta belongs to the browser, as in the Calendar's matching
  // test. One case per modifier: the handle checks them before it reads the key.
  it.each([
    ["Alt+Arrow Left", { key: "ArrowLeft", altKey: true }],
    ["Control+Arrow Right", { key: "ArrowRight", ctrlKey: true }],
    ["Meta+Arrow Left", { key: "ArrowLeft", metaKey: true }],
  ] as const)("leaves %s to the browser: no resize, no preventDefault", async (_keys, init) => {
    const { sizings } = await renderTickets();
    const subject = handle("Subject");
    subject.focus();
    const event = new KeyboardEvent("keydown", { ...init, bubbles: true, cancelable: true });
    subject.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    expect(sizings).toEqual([]);
  });

  // Oracle: CSS clipping, which the header cells of the same table already apply. `table.Content`
  // renders the same `<colgroup>` through the same header rows, so the plain parts cover it too.
  it("clips a plain-parts body cell wider than its column with an ellipsis", async () => {
    renderInEnglish(<PlainResizableTicketTable />);
    await expect.element(page.getByRole("columnheader", { name: "Status", exact: true })).toBeInTheDocument();
    handle("Status").focus();
    await userEvent.keyboard("{Home}");

    const cell = roleNamed("cell", "Waiting");
    expect(cell.scrollWidth).toBeGreaterThan(cell.clientWidth);
    expect(getComputedStyle(cell).overflowX).toBe("hidden");
    expect(getComputedStyle(cell).textOverflow).toBe("ellipsis");
  });

  // Oracle: ARIA needs a finite `aria-valuemax`, and TanStack reads a `maxSize` of `Infinity` as no
  // maximum, as it does its default of `Number.MAX_SAFE_INTEGER`.
  it("announces TanStack's unbounded maximum for a column whose maxSize is Infinity", async () => {
    renderInEnglish(<ResizableAssignmentTable />);
    await expect
      .element(page.getByRole("columnheader", { name: "Channel", exact: true }))
      .toBeInTheDocument();
    expect(handle("Channel").getAttribute("aria-valuemax")).toBe(String(Number.MAX_SAFE_INTEGER));
  });

  // Oracle: ARIA requires `aria-valuemin` at most `aria-valuenow`, and Arrow Left in a left-to-right
  // table narrows a column or leaves it alone.
  it("never widens a column narrower than the handle's minimum on a shrink", async () => {
    const { sizings, onSizing } = recordSizings();
    renderInEnglish(<CompactTicketTable onSizing={onSizing} />);
    await expect.element(page.getByRole("columnheader", { name: "Ticket", exact: true })).toBeInTheDocument();
    const ticket = handle("Ticket");
    const before = widthOf("Ticket");
    // The fixture's 24px `size`, which the cell keeps.
    expect(ticket.getAttribute("aria-valuenow")).toBe("24");
    expect(before).toBe(announced(ticket));
    expect(Number(ticket.getAttribute("aria-valuemin"))).toBeLessThanOrEqual(announced(ticket));

    ticket.focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(widthOf("Ticket")).toBeLessThanOrEqual(before);
    await dragHandle("Ticket", -10);
    expect(widthOf("Ticket")).toBeLessThanOrEqual(before);
    expect(sizings).toEqual([]);
  });

  // Oracle: WCAG 2.5.8's 24px square, through the shared target-size check, the column boundary,
  // each fixture's column `size`, and the hit area's 2px overhang past the handle's end inset. A
  // screen with a pixel ratio of 2 sends presses at half pixels, and Chromium hit-tests such a point
  // against a box that starts within the next pixel, too, so a press half a pixel inside the
  // handle's end also lands on the next header cell, which comes later. DataTable's own header
  // raises the handle above that cell, so the hit area ends on the boundary, and a 24px column is as
  // wide as the target. An app's own header does not, so there the hit area ends 2px inside the
  // cell. A `className` inset on the handle holds in DataTable's header too.
  it.each([
    ["a 24px column in a header from DataTable.Content", <CompactTicketTable key="table" />, "Ticket", 24, 0],
    [
      "an ordinary column in the app's own header cells",
      <AppHeaderTicketTable key="table" />,
      "Subject",
      160,
      2,
    ],
    [
      "a column whose handle sets end-[6px] in a header from DataTable.Content",
      <InsetHandleTicketTable key="table" />,
      "Subject",
      160,
      4,
    ],
  ] as const)(
    "takes presses across the handle's whole 24px square on %s",
    async (_column, table, name, size, inset) => {
      renderInEnglish(table);
      await expect.element(page.getByRole("columnheader", { name, exact: true })).toBeInTheDocument();
      const target = handle(name);
      expect(target.getAttribute("aria-valuenow")).toBe(String(size));

      const [square] = expectTargets([target], `${name} resize handle`);
      expect(square?.right).toBeCloseTo(columnHeader(name).getBoundingClientRect().right - inset, 1);
      const box = hitAreaOf(target);
      const y = box.top + box.height / 2;
      const missed = [box.left + 0.25, box.left + 0.5, box.right - 0.5, box.right - 0.25].filter(
        (x) => !target.contains(document.elementFromPoint(x, y))
      );
      expect(missed.map((x) => x - box.left)).toEqual([]);
    }
  );

  // Oracle: each handle's hit area, which ends at its column's end. Ticket's column is 20px wide, so
  // a 24px handle at its end would reach 4px into Subject's column, over the end of Subject's handle.
  // A screen with a pixel ratio of 2 sends presses at half pixels, and Chromium hit-tests such a
  // point against a box that starts within the next pixel, too, so a press a fraction of a pixel
  // before the shared edge also lands on Ticket's handle, which comes later.
  it("keeps a handle inside a column narrower than the handle", async () => {
    renderInEnglish(<NarrowNeighborTable />);
    await expect.element(page.getByRole("columnheader", { name: "Ticket", exact: true })).toBeInTheDocument();
    // The fixture's 20px `size`, which the cell keeps.
    expect(handle("Ticket").getAttribute("aria-valuenow")).toBe("20");
    expect(widthOf("Ticket")).toBe(announced(handle("Ticket")));

    const subject = handle("Subject");
    const ticket = handle("Ticket");
    const edge = hitAreaOf(subject).right;
    expect(hitAreaOf(ticket).left).toBeCloseTo(edge, 1);
    const area = hitAreaOf(subject);
    const y = area.top + area.height / 2;
    const owners = [-4, -3, -2, -1, -0.5, -0.25, 0.25, 0.5, 1].map((offset) => {
      const hit = document.elementFromPoint(edge + offset, y);
      return [offset, subject.contains(hit) ? "Subject" : ticket.contains(hit) ? "Ticket" : "neither"];
    });
    expect(owners).toEqual([
      [-4, "Subject"],
      [-3, "Subject"],
      [-2, "Subject"],
      [-1, "Subject"],
      [-0.5, "Subject"],
      [-0.25, "Subject"],
      [0.25, "Ticket"],
      [0.5, "Ticket"],
      [1, "Ticket"],
    ]);
  });

  // Oracle: the header cell's own box and the table container's own width. The 120px box is as wide
  // as the two columns, and a header cell's start padding and the handle's width together exceed the
  // last column's 20px.
  it("keeps a header cell's content inside a column narrower than its padding", async () => {
    stampDensity("dense");
    renderInEnglish(
      <div style={{ width: 120 }}>
        <NarrowNeighborTable />
      </div>
    );
    await expect.element(page.getByRole("columnheader", { name: "Ticket", exact: true })).toBeInTheDocument();

    const table = roleNamed("table", "Narrow tickets");
    const viewport = table.closest("[data-slot=table-viewport]");
    if (viewport === null) {
      throw new Error("expected the table's viewport");
    }
    expect(viewport.clientWidth).toBe(table.getBoundingClientRect().width);
    expect(viewport.scrollWidth).toBe(viewport.clientWidth);
    const cell = columnHeader("Ticket").getBoundingClientRect();
    const label = page.getByText("Ticket", { exact: true }).element().getBoundingClientRect();
    expect(label.left).toBeGreaterThanOrEqual(cell.left);
    expect(label.right).toBeLessThanOrEqual(cell.right);
  });

  // Oracle: the header cell's own box and the table container's own width. The Status header's
  // absolutely positioned button starts 40px before the column and ends 60px past the 200px table.
  it("clips a header's absolutely positioned content to its column", async () => {
    renderInEnglish(
      <div style={{ width: 200 }}>
        <OverhangHeaderTable />
      </div>
    );
    await expect.element(page.getByRole("columnheader", { name: "Status", exact: true })).toBeInTheDocument();

    const table = roleNamed("table", "Overhang tickets");
    const viewport = table.closest("[data-slot=table-viewport]");
    if (viewport === null) {
      throw new Error("expected the table's viewport");
    }
    expect(table.getBoundingClientRect().width).toBe(viewport.clientWidth);
    expect(viewport.scrollWidth).toBe(viewport.clientWidth);
    const subject = columnHeader("Subject");
    const cell = subject.getBoundingClientRect();
    const hit = document.elementFromPoint(cell.right - 20, cell.top + cell.height / 2);
    expect(hit !== null && subject.contains(hit), "a press 20px before the Subject header's end").toBe(true);
  });

  // Oracle: WCAG 2.5.8's 24px square, through the shared target-size check. The header cell's
  // content block clips its content sideways, and the checkbox's hit area reaches past it above and
  // below.
  it("keeps the select-all checkbox's 24px target whole in a sized header", async () => {
    renderInEnglish(<ResizableTicketTable />);
    await expect.element(page.getByRole("columnheader", { name: "Status", exact: true })).toBeInTheDocument();

    expectTargets([roleNamed("checkbox", "Select all rows on this page")], "Select-all checkbox", "::after");
  });

  // Oracle: the cell's own box. A Frame pads a table's first and last cell with its text inset, 25px at
  // comfortable density, and the fixed sizes leave room for it beside the checkbox and the trigger.
  it("fits the selection checkbox and the row-actions trigger inside their cells in a Frame", async () => {
    stampDensity("comfortable");
    renderInEnglish(
      <Frame.Root>
        <ResizableTicketTable />
        <CompactTicketTable />
      </Frame.Root>
    );
    await expect.element(page.getByRole("columnheader", { name: "Status", exact: true })).toBeInTheDocument();

    for (const control of [
      roleNamed("checkbox", "Select ticket 101"),
      roleNamed("button", "Actions for Invoice copy"),
    ]) {
      const cell = control.closest("td");
      if (cell === null) {
        throw new Error("expected the control's cell");
      }
      const inner = control.getBoundingClientRect();
      const outer = cell.getBoundingClientRect();
      expect(inner.left).toBeGreaterThanOrEqual(outer.left);
      expect(inner.right).toBeLessThanOrEqual(outer.right);
    }
  });

  // Oracle: CSS 2's painting order, which `elementFromPoint` reports. A host's sticky bar with a
  // `z-index` of 1 that comes before the table stays above the table that scrolls beneath it,
  // whether Fuse or the app renders the header cells.
  it.each([
    ["DataTable.Content", <ResizableTicketTable key="table" />],
    ["the app's own header cells", <AppHeaderTicketTable key="table" />],
  ] as const)("keeps the handle beneath a host's sticky bar, in a header from %s", async (_header, table) => {
    renderInEnglish(
      <div>
        <header data-testid="bar" style={{ position: "sticky", top: 0, zIndex: 1, height: 80 }} />
        {table}
        <div style={{ height: 2000 }} />
      </div>
    );
    await expect.element(page.getByRole("columnheader", { name: "Status", exact: true })).toBeInTheDocument();
    const bar = page.getByTestId("bar").element();
    window.scrollTo(0, 40);
    const at = handle("Subject").getBoundingClientRect();
    const hit = document.elementFromPoint(at.left + at.width / 2, at.top + at.height / 2);
    expect(at.bottom).toBeLessThan(bar.getBoundingClientRect().bottom);
    expect(hit).toBe(bar);
  });

  // Oracle: the table's viewport, which clips at its padding edge, the shared 2px focus ring, and in
  // forced-colors mode, which drops box-shadow, CSS UI 4's outline, drawn outside the border box at
  // its offset. A weighted table fills its viewport, so the Status column ends where the viewport does.
  it("keeps the last handle's keyboard focus ring whole in a table that fills its viewport", async () => {
    renderInEnglish(<WeightedTicketTable />);
    await expect.element(page.getByRole("columnheader", { name: "Status", exact: true })).toBeInTheDocument();
    const status = handle("Status");
    const viewport = status.closest("[data-slot=table-viewport]");
    if (viewport === null) {
      throw new Error("expected the table's viewport");
    }
    const viewportEnd =
      viewport.getBoundingClientRect().right - Number.parseFloat(getComputedStyle(viewport).borderRightWidth);
    expect(hitAreaOf(status).right).toBeCloseTo(viewportEnd, 1);

    handle("Subject").focus();
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(status);
    expect(status.matches(":focus-visible")).toBe(true);
    expect(getComputedStyle(status).boxShadow).not.toBe("none");
    expectUnclipped(status, ringBoxOf(status), "Status handle's focus ring");

    await withForcedColors("active", async () => {
      const style = getComputedStyle(status);
      await expect.poll(() => style.outlineStyle).not.toBe("none");
      const reach = Number.parseFloat(style.outlineOffset) + Number.parseFloat(style.outlineWidth);
      const box = status.getBoundingClientRect();
      const outline = new DOMRect(
        box.left - reach,
        box.top - reach,
        box.width + 2 * reach,
        box.height + 2 * reach
      );
      expectUnclipped(status, outline, "Status handle's forced-colors outline");
    });
  });

  // Oracle: a press focuses a focusable element, so the arrow keys can follow a drag.
  it("takes focus from a pointer press", async () => {
    await renderTickets();
    await userEvent.click(handle("Subject"));
    expect(document.activeElement).toBe(handle("Subject"));
  });

  // Oracle: the app's `columnSizing`, which the locked table never changes, so the column keeps the
  // width it started at.
  it("shows the width React renders again when the app refuses a released drag", async () => {
    const { sizings } = await renderTickets({ locked: true });
    const startWidth = widthOf("Subject");

    await dragHandle("Subject", -30);

    expect(sizings).toEqual([{ subject: 130 }]);
    expect(widthOf("Subject")).toBe(startWidth);
    expect(handle("Subject").getAttribute("aria-valuenow")).toBe("160");
  });

  // Oracle: the column's committed width, which a drag that never released never changed.
  it("drops a drag's preview when resizing is turned off during it", async () => {
    const { sizings, onSizing, rerender } = await renderTickets();
    const startWidth = widthOf("Subject");

    await dragHandle("Subject", -20, async () => {
      rerender(<ResizableTicketTable onSizing={onSizing} canResize={false} />);
      await expect
        .element(page.getByRole("separator", { name: "Resize Subject column" }))
        .not.toBeInTheDocument();
      expect(widthOf("Subject")).toBe(startWidth);
    });

    expect(widthOf("Subject")).toBe(startWidth);
    expect(sizings).toEqual([]);
  });

  // Oracle: Subject's committed 160px, which a drag that never released never changed.
  it("ends a drag when an Activity hides the table during it", async () => {
    const { sizings, onSizing } = recordSizings();
    const table = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <ResizableTicketTable onSizing={onSizing} />
      </Activity>
    );
    const { rerender } = renderInEnglish(table("visible"));
    const subject = handle("Subject");

    await dragHandle("Subject", -20, async () => {
      await expect.element(subject).toHaveAttribute("aria-valuenow", "140");
      rerender(table("hidden"));
      await expect.element(subject).not.toBeVisible();
      rerender(table("visible"));
      await expect.element(subject).toBeVisible();
    });

    await expect.element(subject).toHaveAttribute("aria-valuenow", "160");
    expect(subject.hasAttribute("data-resizing")).toBe(false);
    expect(sizings).toEqual([]);
  });

  // Oracle: a canceled pointer ends its drag without a commit, so the column keeps its committed width.
  it("ends a drag without committing when the pointer is canceled", async () => {
    const { sizings } = await renderTickets();
    const subject = handle("Subject");
    const startWidth = widthOf("Subject");
    const pointerId = nextPointerId(subject);

    await dragHandle("Subject", -20, () => {
      subject.dispatchEvent(new PointerEvent("pointercancel", { pointerId: pointerId(), bubbles: true }));
      expect(widthOf("Subject")).toBe(startWidth);
    });

    expect(widthOf("Subject")).toBe(startWidth);
    expect(sizings).toEqual([]);
  });

  // Oracle: a handle that loses its pointer capture no longer follows the pointer, so its drag ends
  // without a commit and the column keeps its committed width.
  it("ends a drag without committing when the handle loses its pointer capture", async () => {
    const { sizings } = await renderTickets();
    const subject = handle("Subject");
    const startWidth = widthOf("Subject");
    const pointerId = nextPointerId(subject);

    await dragHandle("Subject", -20, async () => {
      subject.releasePointerCapture(pointerId());
      // The browser fires `lostpointercapture` before it dispatches the next pointer event.
      await userEvent.hover(columnHeader("Status"));
      expect(widthOf("Subject")).toBe(startWidth);
    });

    expect(widthOf("Subject")).toBe(startWidth);
    expect(sizings).toEqual([]);
  });

  // Oracle: in a right-to-left table the handle sits at the column's left edge, so Arrow Left and a
  // leftward drag move it away from the column's start and widen the column.
  it("mirrors its keys and its drag in a right-to-left table", async () => {
    const { sizings, onSizing } = recordSizings();
    renderInEnglish(
      <div dir="rtl">
        <ResizableTicketTable onSizing={onSizing} />
      </div>
    );
    await expect.element(page.getByRole("columnheader", { name: "Status", exact: true })).toBeInTheDocument();
    const subject = handle("Subject");
    subject.focus();

    await userEvent.keyboard("{ArrowLeft}");
    await userEvent.keyboard("{ArrowRight}");
    await dragHandle("Subject", -20);

    expect(sizings).toEqual([{ subject: 170 }, { subject: 160 }, { subject: 180 }]);
    expect(widthOf("Subject")).toBe(announced(subject));
  });

  // Oracle: the fixture's 120 to 200px bounds for Subject, and Status, which sets no `maxSize`.
  it("stops a drag at the column's bounds, and End does nothing without a maximum", async () => {
    const { sizings } = await renderTickets();
    const subject = handle("Subject");

    await dragHandle("Subject", -60, () => {
      expect(widthOf("Subject")).toBe(Number(subject.getAttribute("aria-valuemin")));
    });
    await dragHandle("Subject", 100, () => {
      expect(widthOf("Subject")).toBe(Number(subject.getAttribute("aria-valuemax")));
    });
    expect(sizings).toEqual([{ subject: 120 }, { subject: 200 }]);

    const statusWidth = widthOf("Status");
    handle("Status").focus();
    await userEvent.keyboard("{End}");
    expect(sizings).toHaveLength(2);
    expect(widthOf("Status")).toBe(statusWidth);
    // The key stays with the handle. Left to the browser, End scrolls the page to its end.
    const end = new KeyboardEvent("keydown", { key: "End", bubbles: true, cancelable: true });
    handle("Status").dispatchEvent(end);
    expect(end.defaultPrevented).toBe(true);
  });

  // Oracle: the bounds by hand, as on a column with a whole-pixel width. A column saved at 32.4px
  // reaches the 32px floor, and one saved at 63.75px its 64px `maxSize`, by key and by drag; a
  // rounded start width would make each of these a no-op.
  it.each([
    ["Home", "A", { initialSizing: { a: 32.4 } }, { a: 32 }],
    ["End", "B", { initialSizing: { b: 63.75 }, bMaxSize: 64 }, { b: 64 }],
    [-10, "A", { initialSizing: { a: 32.4 } }, { a: 32 }],
    [20, "B", { initialSizing: { b: 63.75 }, bMaxSize: 64 }, { b: 64 }],
  ] as const)("moves a fractional saved width to its bound on %s", async (input, name, props, expected) => {
    const { sizings, onSizing } = recordSizings();
    renderInEnglish(<PixelPairTable onSizing={onSizing} {...props} />);
    await expect.element(page.getByRole("separator", { name: `Resize ${name} column` })).toBeInTheDocument();
    if (input === "Home" || input === "End") {
      handle(name).focus();
      await userEvent.keyboard(`{${input}}`);
    } else {
      await dragHandle(name, input);
    }
    expect(sizings).toEqual([expected]);
  });

  // Oracle: the bounds by hand. B saved at 28px with a `maxSize` of 30 or 32 can widen to that
  // maximum, and 28px holds the handle's 24px target 2px inside the cell's end, so B keeps a handle
  // and End saves its maximum.
  it.each([30, 32])(
    "keeps a handle on a pixel column below the handle's floor with a maxSize of %i",
    async (bMaxSize) => {
      const { sizings, onSizing } = recordSizings();
      renderInEnglish(<PixelPairTable onSizing={onSizing} bMaxSize={bMaxSize} initialSizing={{ b: 28 }} />);
      await expect.element(page.getByRole("separator", { name: "Resize B column" })).toBeInTheDocument();

      handle("B").focus();
      await userEvent.keyboard("{End}");

      expect(sizings).toEqual([{ b: bMaxSize }]);
    }
  );

  // Oracle: origin/main's pixel behavior by hand. During a drag of A, Arrow Right on B commits 10px
  // onto B's 100px, and A's release, 20px onto A's 100px, keeps B's width.
  it("lets another handle of a pixel table resize during a drag", async () => {
    const { sizings, onSizing } = recordSizings();
    renderInEnglish(<PixelPairTable onSizing={onSizing} />);
    await expect.element(page.getByRole("separator", { name: "Resize B column" })).toBeInTheDocument();

    await dragHandle("A", 20, async () => {
      handle("B").focus();
      await userEvent.keyboard("{ArrowRight}");
    });

    expect(sizings).toEqual([{ b: 110 }, { a: 120, b: 110 }]);
  });

  // Oracle: the pair's 100px columns by hand. A finger drags B 20px wider and holds it there while
  // a mouse drags A 30px wider and releases, so B still previews 120px, and the finger's release
  // commits it beside A's 130px.
  it("keeps one pointer's drag preview when another pointer's drag of a pixel table ends", async () => {
    const { sizings, onSizing } = recordSizings();
    renderInEnglish(<PixelPairTable onSizing={onSizing} />);
    // A handle names its header cell once it has mounted, so wait for the name before measuring.
    await expect.element(page.getByRole("columnheader", { name: "B", exact: true })).toBeInTheDocument();
    const b = handle("B").getBoundingClientRect();
    const finger = { x: b.left + b.width / 2, y: b.top + b.height / 2 };
    const resting = widthOf("B");

    await withTouchscreen(async (screen) => {
      await screen.place([finger]);
      await screen.move([{ ...finger, x: finger.x + 20 }]);
      const previewed = widthOf("B");
      expect(previewed).toBeGreaterThan(resting);

      await dragHandle("A", 30);

      expect(sizings).toEqual([{ a: 130 }]);
      expect(widthOf("B")).toBe(previewed);
      await screen.lift();
    });

    expect(sizings).toEqual([{ a: 130 }, { a: 130, b: 120 }]);
  });

  // Oracle: the ticket rows by hand. A shows each ticket's subject and B its status, so every body
  // cell must sit under the header of its own column, before and after A is hidden, also when the
  // app memoizes its rows.
  it.each(["default", "memoized"] as const)(
    "keeps the body under its headers when a column is hidden behind a narrow selector, with %s rows",
    async (rows) => {
      renderInEnglish(<HidingPairTable rows={rows} />);
      await expect.element(page.getByRole("columnheader", { name: "B", exact: true })).toBeInTheDocument();
      const byColumn = new Map([
        ["A", ["Invoice copy", "Change of address"]],
        ["B", ["Open", "Waiting"]],
      ]);
      const expectCellsUnderTheirHeaders = () => {
        const table = roleNamed("table", "Pair");
        const headers = [...table.querySelectorAll("thead th")].map((cell) => cell.textContent);
        const rows = [...table.querySelectorAll("tbody tr")].map((row) =>
          [...row.querySelectorAll("td")].map((cell) => cell.textContent)
        );
        expect(rows).toEqual([0, 1].map((index) => headers.map((name) => byColumn.get(name)?.[index])));
      };
      expectCellsUnderTheirHeaders();

      await userEvent.click(roleNamed("button", "Hide A"));

      expectCellsUnderTheirHeaders();
    }
  );

  // Oracle: the 10px key step on A's 100px default. A resize changes a width and no column, so a
  // row the app memoizes has nothing new to show. The table keeps its widths out of the selector,
  // so A's new width also shows that `DataTable.Content` lays out again after the commit.
  it("renders no memoized row's cells again when a key resizes a pixel table", async () => {
    const { sizings, onSizing } = recordSizings();
    let cellRenders = 0;
    renderInEnglish(
      <CountingPairTable
        onSizing={onSizing}
        onCellRender={() => {
          cellRenders += 1;
        }}
      />
    );
    await expect.element(page.getByRole("columnheader", { name: "B", exact: true })).toBeInTheDocument();
    const before = cellRenders;
    const restingWidth = widthOf("A");
    handle("A").focus();

    await userEvent.keyboard("{ArrowRight}");

    expect(sizings).toEqual([{ a: 110 }]);
    expect(widthOf("A")).toBeGreaterThan(restingWidth);
    expect(cellRenders).toBe(before);
  });

  describe("with column weights", () => {
    /**
     * Renders `table` in a box `width` px wide and waits for its last header.
     *
     * @param options - The last header's name, Status by default, and a `transform` on the box.
     * @returns The box, a `div` the table's scroll container fills, and a function that renders
     * another table in the same box.
     */
    async function renderInBox(
      table: ReactElement,
      width: number,
      { last = "Status", transform }: { readonly last?: string; readonly transform?: string } = {}
    ): Promise<{ readonly box: Element; readonly rerenderInBox: (next: ReactElement) => void }> {
      const style: CSSProperties = { width };
      if (transform !== undefined) {
        style.transform = transform;
      }
      const inBox = (content: ReactElement) => (
        <div data-testid="box" style={style}>
          {content}
        </div>
      );
      const { rerender } = renderInEnglish(inBox(table));
      await expect
        .element(page.getByRole("columnheader", { name: last, exact: true }).first())
        .toBeInTheDocument();
      return {
        box: page.getByTestId("box").element(),
        rerenderInBox: (next) => {
          rerender(inBox(next));
        },
      };
    }

    /** The A and B header widths of a pair table. */
    function pairWidths(): number[] {
      return ["A", "B"].map(widthOf);
    }

    /** The Ticket, Subject and Status header widths. */
    function widths(): number[] {
      return ["Ticket", "Subject", "Status"].map(widthOf);
    }

    // A box of 401.875px leaves 321.875px beside the 80px Ticket column, which splits 12:3 into
    // 257.5px and 64.375px, both whole 64ths of a pixel, so the browser lays them out exactly and
    // neither is a whole pixel.
    const BOX = 401.875;
    const SPLIT = [80, 257.5, 64.375];

    /** A column's width in the split. */
    function widthOfSplit(name: "Ticket" | "Subject" | "Status"): number {
      return SPLIT[["Ticket", "Subject", "Status"].indexOf(name)] ?? Number.NaN;
    }

    // Oracle: CSS `fr` arithmetic by hand. Beside the 80px Ticket column, the rest of the box splits
    // 12:3 between Subject and Status.
    it.each([
      ["table.Content", 800, [80, 576, 144]],
      ["table.Content", 1200, [80, 896, 224]],
      ["DataTable.Root", 800, [80, 576, 144]],
    ] as const)("fills a %s box of %ipx by weight", async (part, width, expected) => {
      const { box } = await renderInBox(
        part === "table.Content" ? <WeightedTicketTable /> : <PlainWeightedTicketTable />,
        width
      );
      expect(widths()).toEqual(expected);
      expect(box.scrollWidth).toBe(width);
    });

    // Oracle: the 232px minimum by hand, Ticket's 80px beside Subject's 120px `minSize` and the
    // handle's 32px floor for Status. Below it each weighted column stops at its own bound.
    it("overflows a box narrower than its minimum instead of shrinking a weighted column below its bound", async () => {
      await renderInBox(<WeightedTicketTable />, 200);
      expect(widths()).toEqual([80, 120, 32]);
      const scroller = roleNamed("table", "Weighted tickets").closest("[data-slot=table-viewport]");
      if (!(scroller instanceof HTMLElement)) {
        throw new Error("expected the table container");
      }
      // The table is as wide as its columns, wider than the box, so the box scrolls.
      expect(scroller.scrollWidth).toBe(widths().reduce((sum, width) => sum + width, 0));
      expect(scroller.scrollWidth).toBeGreaterThan(scroller.clientWidth);
    });

    // Oracle: the bounds by hand. While the columns can resize, Status stops at the handle's 32px
    // floor. Once they cannot, it stops at TanStack's 20px `minSize`. Subject stops at its 120px.
    it("lays the minimum out anew when the columns stop resizing", async () => {
      const { rerenderInBox } = await renderInBox(<WeightedTicketTable />, 200);
      expect(widths()).toEqual([80, 120, 32]);

      rerenderInBox(<WeightedTicketTable canResize={false} />);

      await expect.poll(widths).toEqual([80, 120, 20]);
    });

    // Oracle: the same bounds by hand, 32px and then 20px for Status, when the app turns resizing off
    // through `table.setOptions`, which leaves the options of the object `useTable` returned as they
    // were.
    it("lays the minimum out anew when table.setOptions stops the columns resizing", async () => {
      await renderInBox(<PlainWeightedTicketTable />, 200);
      expect(widths()).toEqual([80, 120, 32]);

      await userEvent.click(roleNamed("button", "Stop resizing"));

      await expect.poll(widths).toEqual([80, 120, 20]);
    });

    // Oracle: the split by hand, and Subject's 160px `size`, which the handle announces while it
    // cannot measure the header cell. jsdom, which apps run unit tests in, has no `ResizeObserver`.
    it("renders and announces TanStack's width in a window without ResizeObserver", async () => {
      const { ResizeObserver } = window;
      Reflect.deleteProperty(window, "ResizeObserver");
      try {
        await renderInBox(<WeightedTicketTable />, BOX);
        expect(widths()).toEqual(SPLIT);
        expect(handle("Subject").getAttribute("aria-valuenow")).toBe("160");
      } finally {
        window.ResizeObserver = ResizeObserver;
      }
    });

    // Oracle: the cap by hand. Of the 720px beside Ticket, Status's 3 of 15 parts would be 144px, so
    // it stops at its 100px `maxSize` and Subject takes the other 620px.
    it("holds a capped weighted column at its maxSize and gives the width left to the other", async () => {
      await renderInBox(<WeightedTicketTable capped />, 800);
      expect(widths()).toEqual([80, 620, 100]);
      const viewport = roleNamed("table", "Weighted tickets").closest("[data-slot=table-viewport]");
      if (viewport === null) {
        throw new Error("expected the table's viewport");
      }
      expect(viewport.scrollWidth).toBe(viewport.clientWidth);
    });

    // Oracle: the split by hand, which a click and a canceled drag leave as it was, and the app's
    // `columnSizing`, which neither changes.
    it("keeps the proportions after a click and a canceled drag", async () => {
      const { sizings, onSizing } = recordSizings();
      await renderInBox(<WeightedTicketTable onSizing={onSizing} />, BOX);
      expect(widths()).toEqual(SPLIT);

      await userEvent.click(handle("Subject"));
      expect(widths()).toEqual(SPLIT);

      const subject = handle("Subject");
      const pointerId = nextPointerId(subject);
      await dragHandle("Subject", -30, () => {
        // The drag previews 30px off Subject's rounded start.
        expect(widthOf("Subject")).toBe(Math.round(widthOfSplit("Subject")) - 30);
        subject.dispatchEvent(new PointerEvent("pointercancel", { pointerId: pointerId(), bubbles: true }));
      });
      expect(widths()).toEqual(SPLIT);
      expect(sizings).toEqual([]);
    });

    // Oracle: the split by hand. The drag starts from Subject's rendered 257.5px, and only its target
    // rounds, 227.5px to 228px. The release writes every visible column's rendered width, so no
    // column moves.
    it("turns the visible columns into px on the first drag without moving an untouched column", async () => {
      const { sizings, onSizing } = recordSizings();
      await renderInBox(<WeightedTicketTable onSizing={onSizing} />, BOX);
      const subject = handle("Subject");
      // The handle announces the width it measures once its header cell has laid out.
      await expect.poll(() => subject.getAttribute("aria-valuenow")).toBe("257.5");

      await dragHandle("Subject", -30, () => {
        expect(widths()).toEqual([80, 228, 64.375]);
        expect(sizings).toEqual([]);
      });

      expect(sizings).toEqual([{ id: 80, subject: 228, status: 64.375 }]);
      expect(widths()).toEqual([80, 228, 64.375]);
      expect(subject.getAttribute("aria-valuenow")).toBe("228");
    });

    // Oracle: the split by hand, with the box and every drawn width scaled by the root: twice at
    // 32px and 1.25 times at 20px. Subject announces 257.5 at either root. A 30px drag is 15 at a
    // 16px root under the 32px root, so the target 242.5 rounds to 243, and 24 under the 20px root,
    // so 233.5 rounds to 234. Ticket's 80 and Status's 64.375 save as they render at a 16px root.
    it.each([
      { root: 32, box: 803.75, drawn: [160, 515, 128.75], subject: 243, dragged: [160, 486, 128.75] },
      {
        root: 20,
        box: 502.343_75,
        drawn: [100, 321.875, 80.468_75],
        subject: 234,
        dragged: [100, 292.5, 80.468_75],
      },
    ] as const)(
      "measures and saves a weighted table's widths in px at a 16px root under a $root px root font",
      async ({ root, box, drawn, subject: saved, dragged }) => {
        document.documentElement.style.fontSize = `${String(root)}px`;
        onTestFinished(() => {
          document.documentElement.style.removeProperty("font-size");
        });
        const { sizings, onSizing } = recordSizings();
        await renderInBox(<WeightedTicketTable onSizing={onSizing} />, box);
        expect(widths()).toEqual(drawn);
        const subject = handle("Subject");
        await expect.poll(() => subject.getAttribute("aria-valuenow")).toBe("257.5");
        // At this root the table may be wider than the page, so the drag starts from a handle in view.
        subject.scrollIntoView({ block: "nearest", inline: "center" });

        await dragHandle("Subject", -30, () => {
          expect(widths()).toEqual(dragged);
        });

        expect(sizings).toEqual([{ id: 80, subject: saved, status: 64.375 }]);
        expect(subject.getAttribute("aria-valuenow")).toBe(String(saved));
      }
    );

    // Oracle: the split by hand. Arrow Right adds 10px to Status's rendered 64.375px, not to its 100px
    // `size`, and rounds to 74px. Enter drops the entry, so Status takes the rest of the box again.
    it("resizes a weighted column from its rendered width, and gives it back its weight on Enter", async () => {
      const { sizings, onSizing } = recordSizings();
      await renderInBox(<WeightedTicketTable onSizing={onSizing} />, BOX);
      const status = handle("Status");
      await expect.poll(() => status.getAttribute("aria-valuenow")).toBe("64.375");
      status.focus();

      await userEvent.keyboard("{ArrowRight}");
      expect(sizings).toEqual([{ id: 80, subject: 257.5, status: 74 }]);
      expect(widths()).toEqual([80, 257.5, 74]);
      expect(status.getAttribute("aria-valuenow")).toBe("74");

      await userEvent.keyboard("{Enter}");
      expect(sizings.at(-1)).toEqual({ id: 80, subject: 257.5 });
      expect(widths()).toEqual(SPLIT);
      await expect.poll(() => status.getAttribute("aria-valuenow")).toBe("64.375");
    });

    // Oracle: the release commits the drag's own widths, Subject 30px wider than its 257.5px and
    // rounded, and the other columns as the press measured them. A canceled drag commits nothing.
    // Status's Arrow Right during the drag commits nothing in either case.
    it.each([
      ["release", [{ id: 80, subject: 288, status: 64.375 }]],
      ["cancel", []],
    ] as const)("lets one handle resize the table at a time, through a drag's %s", async (end, expected) => {
      const { sizings, onSizing } = recordSizings();
      await renderInBox(<WeightedTicketTable onSizing={onSizing} />, BOX);
      const subject = handle("Subject");
      const pointerId = nextPointerId(subject);

      await dragHandle("Subject", 30, async () => {
        handle("Status").focus();
        await userEvent.keyboard("{ArrowRight}");
        expect(sizings).toEqual([]);
        if (end === "cancel") {
          subject.dispatchEvent(new PointerEvent("pointercancel", { pointerId: pointerId(), bubbles: true }));
        }
      });

      expect(sizings).toEqual(expected);
    });

    // Oracle: the inner table's own column sizes, 70px and 90px, which the outer table's weights and
    // column ids must not reach.
    it("lays out a table nested in a weighted table's cell from its own columns", async () => {
      await renderInBox(<NestedTables />, 800, { last: "Y" });
      expect(["X", "Y"].map(widthOf)).toEqual([70, 90]);
    });

    // Oracle: the commit by hand, 10px onto A's 400px half of the box, and B's 400px kept. The
    // component that made the table never renders again, so only `DataTable.Root`'s own
    // subscription can lay the table out anew.
    it("lays out a composed root anew when a commit changes the widths", async () => {
      const { sizings, onSizing } = recordSizings();
      await renderInBox(<WeightedPairTable onSizing={onSizing} />, 800, { last: "B" });
      expect(pairWidths()).toEqual([400, 400]);

      handle("A").focus();
      await userEvent.keyboard("{ArrowRight}");

      expect(sizings).toEqual([{ a: 410, b: 400 }]);
      await expect.poll(pairWidths).toEqual([410, 400]);
    });

    // Oracle: TanStack's order by hand. It raises a width to `minSize` first and caps it at
    // `maxSize` last, so B's 24px `maxSize` wins over the handle's 32px floor. B renders 24px beside
    // A's 776px and has one width, so it has no handle. A drag of A saves B at the 24px it showed,
    // so B never moves.
    it("keeps a column whose maxSize is below the handle's floor at that maxSize, without a handle", async () => {
      const { sizings, onSizing } = recordSizings();
      await renderInBox(<WeightedPairTable bMaxSize={24} onSizing={onSizing} />, 800, { last: "B" });
      expect(pairWidths()).toEqual([776, 24]);
      expect(
        page
          .getByRole("separator")
          .elements()
          .map((separator) => separator.getAttribute("aria-label"))
      ).toEqual(["Resize A column"]);

      await dragHandle("A", 10, () => {
        expect(pairWidths()).toEqual([786, 24]);
      });

      expect(sizings).toEqual([{ a: 786, b: 24 }]);
      expect(pairWidths()).toEqual([786, 24]);
      expect(
        page
          .getByRole("separator")
          .elements()
          .map((separator) => separator.getAttribute("aria-label"))
      ).toEqual(["Resize A column"]);
    });

    // Oracle: the bounds by hand. A 100.1px bound is not a whole 64th of a px, so layout draws the
    // bounded column a fraction off it, past the bound or short of it by where the column sits:
    // 100.109375px when the capped column is last and 100.09375px when it is first. A 100.03125px
    // bound is a whole 64th, and a computed width reads it back as 100.031px. In an 800px box
    // the capped column sits at its maximum, and in a 150px box the 1:1 split of 75px puts the column
    // with the 100.1px minimum at that minimum. At a 14px root layout draws a 100.2px minimum,
    // 87.675px, as 87.6875px when B is last, and a 100.3px maximum, 87.7625px, as 87.75px when A is
    // first. Divided by 0.875 and rounded to a 64th, they measure 100.21875 and 100.28125, each 3/160px
    // off its bound. A key toward the bound it sits at saves no width and moves no column.
    it.each([
      ["End", "B", { bMaxSize: 100.1 }, 800, 16],
      ["End", "B", { bMaxSize: 100.03125 }, 800, 16],
      ["ArrowRight", "B", { bMaxSize: 100.1 }, 800, 16],
      ["End", "A", { aMaxSize: 100.1 }, 800, 16],
      ["ArrowRight", "A", { aMaxSize: 100.1 }, 800, 16],
      ["Home", "B", { bMinSize: 100.1 }, 150, 16],
      ["ArrowLeft", "B", { bMinSize: 100.1 }, 150, 16],
      ["Home", "A", { aMinSize: 100.1 }, 150, 16],
      ["ArrowLeft", "A", { aMinSize: 100.1 }, 150, 16],
      ["Home", "B", { bMinSize: 100.2 }, 150, 14],
      ["ArrowLeft", "B", { bMinSize: 100.2 }, 150, 14],
      ["End", "A", { aMaxSize: 100.3 }, 800, 14],
      ["ArrowRight", "A", { aMaxSize: 100.3 }, 800, 14],
    ] as const)(
      "leaves a column at a fractional bound where it is on %s, column %s, %j, in a %dpx box at a %dpx root",
      async (key, name, bounds, box, root) => {
        document.documentElement.style.fontSize = `${String(root)}px`;
        onTestFinished(() => {
          document.documentElement.style.removeProperty("font-size");
        });
        const { sizings, onSizing } = recordSizings();
        await renderInBox(<WeightedPairTable {...bounds} onSizing={onSizing} />, box, { last: "B" });
        const bounded = handle(name);
        await expect.poll(() => bounded.getAttribute("aria-valuetext")).toBe("100 pixels");
        const before = pairWidths();

        bounded.focus();
        await userEvent.keyboard(`{${key}}`);

        expect(sizings).toEqual([]);
        expect(pairWidths()).toEqual(before);
      }
    );

    // Oracle: the bounds by hand. In a 400px box the 1:1 pair is 200px a column. B's `maxSize` drops to
    // 100px during a drag of A, which ends the drag without a commit, so A takes the other 300px.
    it("ends a drag without a commit when another column's bound changes", async () => {
      const { sizings, onSizing } = recordSizings();
      const { rerenderInBox } = await renderInBox(<WeightedPairTable onSizing={onSizing} />, 400, {
        last: "B",
      });
      await expect.poll(() => handle("A").getAttribute("aria-valuenow")).toBe("200");

      await dragHandle("A", 40, () => {
        expect(pairWidths()).toEqual([240, 200]);
        rerenderInBox(<WeightedPairTable onSizing={onSizing} bMaxSize={100} />);
      });

      expect(sizings).toEqual([]);
      await expect.poll(pairWidths).toEqual([300, 100]);
    });

    // Oracle: the widths by hand. B's saved 150px renders at its 100px maximum, beside A's 700px. The
    // app saves 180px for B during a drag of A, which renders B as before, and the release commits
    // nothing over it.
    it("commits nothing when the app changes a saved width during a drag", async () => {
      const { sizings, onSizing } = recordSizings();
      let setSizing: ((update: (old: ColumnSizingState) => ColumnSizingState) => void) | undefined;
      await renderInBox(
        <WeightedPairTable
          bMaxSize={100}
          initialSizing={{ b: 150 }}
          onSizing={onSizing}
          onSetSizing={(set) => {
            setSizing = set;
          }}
        />,
        800,
        { last: "B" }
      );
      await expect.poll(() => handle("A").getAttribute("aria-valuenow")).toBe("700");

      await dragHandle("A", 10, () => {
        expect(pairWidths()).toEqual([710, 100]);
        setSizing?.((old) => ({ ...old, b: 180 }));
      });

      expect(sizings).toEqual([{ b: 180 }]);
      expect(pairWidths()).toEqual([700, 100]);
    });

    // Oracle: the widths by hand, as in the case above. The app batches its updates, so B's 180px
    // waits during the drag of A and the release still sees 150px. Applied in order, the release's
    // write meets 180px and leaves it.
    it("commits nothing over a width the app batched during a drag", async () => {
      const { sizings, onSizing } = recordSizings();
      let batch: SizingBatch | undefined;
      await renderInBox(
        <BatchedPairTable
          onSizing={onSizing}
          onBatch={(next) => {
            batch = next;
          }}
        />,
        800,
        { last: "B" }
      );
      await expect.poll(() => handle("A").getAttribute("aria-valuenow")).toBe("700");

      await dragHandle("A", 10, () => {
        batch?.queue((old) => ({ ...old, b: 180 }));
      });
      batch?.flush();

      await expect.poll(() => sizings).toEqual([{ b: 180 }]);
    });

    // Oracle: the drag's own commit by hand, 10px onto A's 400px half of the box beside B's 400px.
    // Arrow Right on B in a second view of the same table commits nothing during the drag, so the
    // release overwrites nothing.
    it("lets one handle resize a table shown twice at a time", async () => {
      const { sizings, onSizing } = recordSizings();
      await renderInBox(<SharedPairViews onSizing={onSizing} />, 800, { last: "B" });
      const inView = (label: string, name: string) => {
        const element = page.getByRole("table", { name: label }).getByRole("separator", { name }).element();
        if (!(element instanceof HTMLElement)) {
          throw new Error(`expected ${name} in ${label}`);
        }
        return element;
      };
      await expect.poll(() => inView("Pair", "Resize A column").getAttribute("aria-valuenow")).toBe("400");

      await dragHandle(inView("Pair", "Resize A column"), 10, async () => {
        inView("Pair copy", "Resize B column").focus();
        await userEvent.keyboard("{ArrowRight}");
        expect(sizings).toEqual([]);
      });

      expect(sizings).toEqual([{ a: 410, b: 400 }]);
    });

    // Oracle: the drag's own commit by hand, 10px onto A's 500px beside B's saved 300px. A
    // double-click on B's handle during the drag resets nothing, so the release overwrites nothing.
    it("resets no other column on a double-click during a drag", async () => {
      const { sizings, onSizing } = recordSizings();
      await renderInBox(<WeightedPairTable initialSizing={{ b: 300 }} onSizing={onSizing} />, 800, {
        last: "B",
      });
      await expect.poll(() => handle("A").getAttribute("aria-valuenow")).toBe("500");

      await dragHandle("A", 10, () => {
        handle("B").dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
        expect(sizings).toEqual([]);
      });

      expect(sizings).toEqual([{ a: 510, b: 300 }]);
    });

    // Oracle: A's rendered 200.75px at a 16px root, half of a 401.5px box, or of a box scaled by
    // the root and drawn at the same scale. A press that moves less than 1px on the screen, at any
    // root, and a drag that comes back to where it pressed, change no width, so neither commits.
    it.each([
      { root: 16, box: 401.5, moves: [0.125], drawn: 200.75 },
      { root: 16, box: 401.5, moves: [30, 0], drawn: 200.75 },
      { root: 14, box: 351.3125, moves: [0.9], drawn: 175.656_25 },
    ] as const)(
      "commits nothing for a drag through $moves px at a $root px root that ends where it started",
      async ({ root, box, moves, drawn }) => {
        document.documentElement.style.fontSize = `${String(root)}px`;
        onTestFinished(() => {
          document.documentElement.style.removeProperty("font-size");
        });
        const { sizings, onSizing } = recordSizings();
        await renderInBox(<WeightedPairTable onSizing={onSizing} />, box, { last: "B" });
        await expect.poll(() => handle("A").getAttribute("aria-valuenow")).toBe("200.75");

        await dragHandle("A", moves);

        expect(sizings).toEqual([]);
        expect(pairWidths()).toEqual([drawn, drawn]);
      }
    );

    // Oracle: A's rendered 200.75px at a 16px root, drawn 401.5px wide at a 32px root in a box of
    // twice 401.5px. A 1.5px move passes the 1px the screen needs, and is 0.75 at a 16px root. Every
    // length is a whole 64th of a px, so A's target is exactly 201.5, which rounds to 202, and B saves
    // its 200.75.
    it("commits a drag that moves 1.5px at a 32px root", async () => {
      document.documentElement.style.fontSize = "32px";
      onTestFinished(() => {
        document.documentElement.style.removeProperty("font-size");
      });
      const { sizings, onSizing } = recordSizings();
      await renderInBox(<WeightedPairTable onSizing={onSizing} />, 803, { last: "B" });
      const a = handle("A");
      await expect.poll(() => a.getAttribute("aria-valuenow")).toBe("200.75");
      // At this root the table is wider than the page, so the drag starts from a handle in view.
      a.scrollIntoView({ block: "nearest", inline: "center" });

      await dragHandle("A", 1.5);

      expect(sizings).toEqual([{ a: 202, b: 200.75 }]);
    });

    // Oracle: the layout by hand. Each column of the pair is 400px wide in the 800px box, though a
    // `scale(0.8)` on the box draws it 320px wide, and Arrow Right adds 10px to the layout width.
    it("saves layout widths, not drawn widths, under a scaled ancestor", async () => {
      const { sizings, onSizing } = recordSizings();
      await renderInBox(<WeightedPairTable onSizing={onSizing} />, 800, {
        last: "B",
        transform: "scale(0.8)",
      });
      const a = handle("A");
      await expect.poll(() => a.getAttribute("aria-valuenow")).toBe("400");

      a.focus();
      await userEvent.keyboard("{ArrowRight}");

      expect(sizings).toEqual([{ a: 410, b: 400 }]);
    });

    // Oracle: the layout by hand, as in the 800px box above. The frame's nodes and computed styles
    // come from its own realm, and the first resize still saves B's 400px beside A's 410px.
    it("saves every visible column's width for a table in a same-origin frame", async () => {
      const view = await navigableFrame()(SAME_ORIGIN);
      await adoptPageStyles(view);
      const { sizings, onSizing } = recordSizings();
      renderInEnglish(
        createPortal(
          <div style={{ width: 800 }}>
            <WeightedPairTable onSizing={onSizing} />
          </div>,
          view.document.body
        )
      );
      // The frame's nodes are out of the page locator's reach, so these find them by role and
      // accessible name: a header cell's name is its `aria-label`, or its text before the handle
      // names it.
      const headerInFrame = (name: string): Element => {
        const header = [...view.document.querySelectorAll("th")].find(
          (cell) => (cell.getAttribute("aria-label") ?? cell.textContent) === name
        );
        if (header === undefined) throw new Error(`expected the ${name} column header in the frame`);
        return header;
      };
      const framePairWidths = (): number[] =>
        ["A", "B"].map((name) => headerInFrame(name).getBoundingClientRect().width);
      await expect.poll(framePairWidths).toEqual([400, 400]);
      const a = view.document.querySelector('[role="separator"][aria-label="Resize A column"]');
      if (!isHTMLElement(a)) throw new Error("expected the A column's handle in the frame");
      // The premise: the frame's nodes are not this window's elements.
      expect(a instanceof HTMLElement).toBe(false);
      // The frame's own `ResizeObserver` announces the rendered width.
      await expect.poll(() => a.getAttribute("aria-valuenow")).toBe("400");

      a.focus();
      await userEvent.keyboard("{ArrowRight}");

      expect(sizings).toEqual([{ a: 410, b: 400 }]);
      await expect.poll(framePairWidths).toEqual([410, 400]);
    });
  });
});
