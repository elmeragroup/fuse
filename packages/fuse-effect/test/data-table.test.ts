import * as Schema from "effect/Schema";
import { afterEach, describe, expect, it, vi } from "vitest";

import * as DataTable from "../src/data-table";
import * as DataTableFilter from "../src/data-table-filter";

// Unit under test: DataTable's and DataTableFilter's `update`, the reset and gating rules over
// TanStack's mutators. Oracle: React Fuse's behavior on a TanStack table, written out by hand: a
// page-size pick keeps the top row (`table_setPageSize`), a sort or a filter change goes back to
// the first page unless the server pages (`table_autoResetPageIndex`), a number column sorts
// descending first (`column_getAutoSortDir`), and Next and Last follow the page total
// (`pageStatus`). An unknown total with no page after this one stands in for a missing server
// total, and a move or a page-size pick past `Number.MAX_SAFE_INTEGER` does nothing. A server total
// that shrank under a later page takes the decided rule in the compatibility record as its oracle:
// the snapshot asks for the last page, holds no rows, and only Last moves there, while First and
// Previous move from the last page.
//
// The row reads take TanStack's own contract as their oracle: `accessorKey` reads `row[key]`, an
// array's index and a primitive's key included, a row's values are the table's columns, and each
// row reads a column's value once per table, so a thousand rows sorted once read the accessor a
// thousand times, and a move that sorts nothing reads it never. A page-size pick builds one table,
// which boxes each row once.
// DataTableFilter's canonical filters and facets take core's `parseColumnFilters` and boolean
// matching as their oracle: only the first admitted entry per field stays, and only a boolean
// matches a toggle, so only booleans count toward its facet.

type Order = { readonly id: string; readonly customer: string; readonly amount: number };

/** Orders 1 to `count`: `Customer <n>` with an amount of `n × 10`. */
const ordersOf = (count: number): ReadonlyArray<Order> =>
  Array.from({ length: count }, (_, index) => ({
    id: String(index + 1),
    customer: `Customer ${String(index + 1)}`,
    amount: (index + 1) * 10,
  }));

const COLUMNS = [
  { id: "customer", name: "Customer" },
  { id: "amount", name: "Amount" },
] as const;

const Client = DataTable.define<Order>()({
  getRowId: (order) => order.id,
  columns: COLUMNS,
  sorting: {},
  pagination: {},
});

const Server = DataTable.define<Order>()({
  getRowId: (order) => order.id,
  columns: COLUMNS,
  sorting: {},
  pagination: { manual: true },
});

/** Twenty-five orders, three pages of ten. */
const ORDERS_25: DataTable.Source<Order> = { data: ordersOf(25) };

/** One server page of ten orders in a known total of five pages. */
const SERVER_PAGE: DataTable.Source<Order> = { data: ordersOf(10), total: { kind: "known", pageCount: 5 } };

const at = (pageIndex: number, pageSize = 10, sorting: DataTable.State["sorting"] = []): DataTable.State => ({
  ...DataTable.makeState({ pageSize, sorting }),
  pagination: { pageIndex, pageSize },
});

describe("DataTable page size", () => {
  it.each([
    // [page index, size, picked size, page index after]: the top row is index × size.
    [2, 10, 5, 4],
    [2, 10, 25, 0],
    [1, 10, 3, 3],
    [0, 10, 50, 0],
  ])(
    "from page index %i at %i rows, a pick of %i keeps the top row on page index %i",
    (from, size, picked, to) => {
      const next = DataTable.update(
        Client,
        ORDERS_25,
        at(from, size),
        DataTable.Intent.PageSizeChanged({ size: picked })
      );
      expect(next.pagination).toEqual({ pageIndex: to, pageSize: picked });
    }
  );

  it("keeps the top row under manual paging too", () => {
    const next = DataTable.update(Server, SERVER_PAGE, at(3), DataTable.Intent.PageSizeChanged({ size: 20 }));
    expect(next.pagination).toEqual({ pageIndex: 1, pageSize: 20 });
  });
});

describe("DataTable resets on the client", () => {
  it("goes back to the first page when a sort changes", () => {
    const next = DataTable.update(
      Client,
      ORDERS_25,
      at(2),
      DataTable.Intent.SortToggled({ columnId: "customer", multi: false })
    );
    expect(next.sorting).toEqual([{ id: "customer", desc: false }]);
    expect(next.pagination.pageIndex).toBe(0);
  });

  it("goes back to the first page when the filters change", () => {
    const next = DataTable.update(Client, ORDERS_25, at(2), DataTable.Intent.FiltersApplied());
    expect(next.pagination).toEqual({ pageIndex: 0, pageSize: 10 });
  });
});

describe("DataTable under manual paging", () => {
  it("keeps the page when a sort changes", () => {
    const next = DataTable.update(
      Server,
      SERVER_PAGE,
      at(3),
      DataTable.Intent.SortToggled({ columnId: "customer", multi: false })
    );
    expect(next.sorting).toEqual([{ id: "customer", desc: false }]);
    expect(next.pagination.pageIndex).toBe(3);
  });

  it("keeps the page when the filters change", () => {
    const state = at(3);
    expect(DataTable.update(Server, SERVER_PAGE, state, DataTable.Intent.FiltersApplied())).toEqual(state);
  });

  it("takes Next for an unknown total from hasMore alone", () => {
    const more: DataTable.Source<Order> = { data: ordersOf(10), total: { kind: "unknown", hasMore: true } };
    const last: DataTable.Source<Order> = { data: ordersOf(10), total: { kind: "unknown", hasMore: false } };
    const next = DataTable.Intent.PageMoved({ to: "next" });
    expect(DataTable.update(Server, more, at(4), next).pagination.pageIndex).toBe(5);
    expect(DataTable.update(Server, last, at(4), next).pagination.pageIndex).toBe(4);
    expect(
      DataTable.update(Server, last, at(4), DataTable.Intent.PageMoved({ to: "last" })).pagination.pageIndex
    ).toBe(4);
  });
});

describe("DataTable page bounds", () => {
  // The state asked for page 9, and the server answered with no rows and a total of two pages.
  const SHRUNK: DataTable.Source<Order> = { data: [], total: { kind: "known", pageCount: 2 } };

  it("asks for the last page of a known server total that shrank under a later page, with no rows until it comes", () => {
    const snapshot = DataTable.derive(Server, SHRUNK, at(8));
    expect(snapshot.refetch).toBe(1);
    expect(snapshot.state.pagination.pageIndex).toBe(1);
    expect(snapshot.rows).toEqual([]);
    expect(snapshot.pageStatus).toEqual({
      kind: "known",
      page: 2,
      pageCount: 2,
      canPrevious: true,
      canNext: false,
    });
    // Rows a server sent for a page past its own total are not the last page's.
    expect(DataTable.derive(Server, { ...SHRUNK, data: ordersOf(10) }, at(8)).rows).toEqual([]);
  });

  it.each([
    ["last", 1],
    ["previous", 0],
    ["first", 0],
    ["next", 8],
  ] as const)("moves %s from there to page index %i", (to, pageIndex) => {
    const next = DataTable.update(Server, SHRUNK, at(8), DataTable.Intent.PageMoved({ to }));
    expect(next.pagination.pageIndex).toBe(pageIndex);
  });

  it.each([
    ["last", 0],
    ["previous", 8],
    ["first", 8],
    ["next", 8],
  ] as const)(
    "opens only Last on a total that shrank to one page: %s lands on page index %i",
    (to, pageIndex) => {
      const one: DataTable.Source<Order> = { data: [], total: { kind: "known", pageCount: 1 } };
      expect(
        DataTable.update(Server, one, at(8), DataTable.Intent.PageMoved({ to })).pagination.pageIndex
      ).toBe(pageIndex);
    }
  );

  it("reads the last page as usual once the state asks for it and its rows arrive", () => {
    const snapshot = DataTable.derive(Server, { ...SHRUNK, data: ordersOf(10) }, at(1));
    expect(snapshot.refetch).toBeUndefined();
    expect(snapshot.rows).toHaveLength(10);
  });
});

describe("DataTable under manual paging without a total", () => {
  const ONE_PAGE: DataTable.Source<Order> = { data: ordersOf(10) };

  it("reads an unknown total with no page after it, and keeps the page the state names", () => {
    const snapshot = DataTable.derive(Server, ONE_PAGE, at(3));
    expect(snapshot.state.pagination.pageIndex).toBe(3);
    expect(snapshot.pageStatus).toEqual({ kind: "unknown", page: 4, canPrevious: true, canNext: false });
    const previous = DataTable.update(
      Server,
      ONE_PAGE,
      at(3),
      DataTable.Intent.PageMoved({ to: "previous" })
    );
    expect(previous.pagination.pageIndex).toBe(2);
  });

  it("keeps the top row of a later page on a page-size pick", () => {
    const next = DataTable.update(Server, ONE_PAGE, at(3), DataTable.Intent.PageSizeChanged({ size: 5 }));
    expect(next.pagination).toEqual({ pageIndex: 6, pageSize: 5 });
  });
});

describe("DataTable page index limit", () => {
  const LAST_SAFE = Number.MAX_SAFE_INTEGER;
  const MORE: DataTable.Source<Order> = { data: ordersOf(10), total: { kind: "unknown", hasMore: true } };

  it("takes no Next past the largest safe page index, though the server has more", () => {
    const state = at(LAST_SAFE);
    expect(DataTable.update(Server, MORE, state, DataTable.Intent.PageMoved({ to: "next" }))).toBe(state);
  });

  it("ignores a page-size pick whose top row lands past the largest safe page index", () => {
    const state = at(LAST_SAFE);
    expect(DataTable.update(Server, MORE, state, DataTable.Intent.PageSizeChanged({ size: 1 }))).toBe(state);
  });
});

describe("DataTable row reads", () => {
  type Pair = readonly [string, number];
  const Pairs = DataTable.define<Pair>()({
    getRowId: (pair) => pair[0],
    columns: [
      { id: "0", name: "Name" },
      { id: "1", name: "Score" },
    ],
  });

  it("reads a tuple row's columns by index", () => {
    const snapshot = DataTable.derive(Pairs, { data: [["Ada", 5]] }, DataTable.makeState());
    expect([...(snapshot.rows[0]?.values ?? [])]).toEqual([
      ["0", "Ada"],
      ["1", 5],
    ]);
  });

  it("reads a key of a primitive row as `row[key]` does, through the value's wrapper", () => {
    const Words = DataTable.define<string>()({
      getRowId: (word) => word,
      columns: [{ id: "length", name: "Length" }],
    });
    const snapshot = DataTable.derive(Words, { data: ["Ada", "Grace"] }, DataTable.makeState());
    expect(snapshot.rows.map((row) => row.values.get("length"))).toEqual([3, 5]);
  });

  it("holds the table's own columns in each row's values, and none a filter adds", () => {
    const source: DataTable.Source<Order> = {
      data: ordersOf(3),
      filter: {
        fields: DataTableFilter.fields<Order>()({
          large: { kind: "boolean", label: "Large", toggle: true, accessor: (order) => order.amount > 10 },
        }),
        filters: [],
      },
    };
    const snapshot = DataTable.derive(Client, source, at(0));
    expect(snapshot.rows.map((row) => [...row.values.keys()])).toEqual([
      ["customer", "amount"],
      ["customer", "amount"],
      ["customer", "amount"],
    ]);
    expect(snapshot.facets.large).toEqual({ counts: { true: 2, false: 1 } });
  });

  it("boxes the rows once for a page-size pick on the client", () => {
    // Each table the engine builds boxes every row once, so it reads the first row once per table.
    const reads = { first: 0 };
    const orders = ordersOf(25);
    const data = [...orders];
    Object.defineProperty(data, 0, {
      get: () => {
        reads.first += 1;
        return orders[0];
      },
    });
    const next = DataTable.update(Client, { data }, at(2), DataTable.Intent.PageSizeChanged({ size: 5 }));
    expect(next.pagination).toEqual({ pageIndex: 4, pageSize: 5 });
    expect(reads.first).toBe(1);
  });

  /** A thousand orders, read through an Amount accessor that counts its calls. */
  const counted = () => {
    const reads = { count: 0 };
    const definition = DataTable.define<Order>()({
      getRowId: (order) => order.id,
      columns: [
        {
          id: "amount",
          name: "Amount",
          accessor: (order) => {
            reads.count += 1;
            return order.amount;
          },
        },
      ],
      sorting: {},
      pagination: {},
    });
    return { reads, definition, source: { data: ordersOf(1000) } };
  };

  it("sorts no row to move to the next page", () => {
    const { reads, definition, source } = counted();
    DataTable.update(
      definition,
      source,
      at(0, 10, [{ id: "amount", desc: true }]),
      DataTable.Intent.PageMoved({ to: "next" })
    );
    expect(reads.count).toBe(0);
  });

  it("reads each row once to show the last page of a later index", () => {
    const { reads, definition, source } = counted();
    const snapshot = DataTable.derive(definition, source, at(500, 10, [{ id: "amount", desc: true }]));
    expect(snapshot.state.pagination.pageIndex).toBe(99);
    expect(snapshot.rows.map((row) => row.id)).toEqual(["10", "9", "8", "7", "6", "5", "4", "3", "2", "1"]);
    expect(reads.count).toBe(1000);
  });
});

describe("DataTable page size rule", () => {
  const withPagination = (pagination: { readonly pageIndex: number; readonly pageSize: number }) => ({
    ...DataTable.makeState(),
    pagination,
  });

  it.each([0, -5, 2.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects a page size of %d in the state, in makeState and in a pick",
    (size) => {
      expect(Schema.is(DataTable.State)(withPagination({ pageIndex: 0, pageSize: size }))).toBe(false);
      expect(DataTable.makeState({ pageSize: size }).pagination.pageSize).toBe(10);
      const state = at(1);
      expect(DataTable.update(Client, ORDERS_25, state, DataTable.Intent.PageSizeChanged({ size }))).toBe(
        state
      );
    }
  );

  it("rejects a page index below zero or between whole pages", () => {
    expect(Schema.is(DataTable.State)(withPagination({ pageIndex: -1, pageSize: 10 }))).toBe(false);
    expect(Schema.is(DataTable.State)(withPagination({ pageIndex: 0.5, pageSize: 10 }))).toBe(false);
    expect(Schema.is(DataTable.State)(withPagination({ pageIndex: 0, pageSize: 10 }))).toBe(true);
  });
});

describe("DataTable page moves", () => {
  it("lands two quick Next presses from the next-to-last page on the last page", () => {
    const next = DataTable.Intent.PageMoved({ to: "next" });
    const once = DataTable.update(Client, ORDERS_25, at(1), next);
    const twice = DataTable.update(Client, ORDERS_25, once, next);
    expect(once.pagination.pageIndex).toBe(2);
    expect(twice.pagination.pageIndex).toBe(2);
  });

  it("goes to the last page and back to the first", () => {
    const last = DataTable.update(Client, ORDERS_25, at(0), DataTable.Intent.PageMoved({ to: "last" }));
    expect(last.pagination.pageIndex).toBe(2);
    const first = DataTable.update(Client, ORDERS_25, last, DataTable.Intent.PageMoved({ to: "first" }));
    expect(first.pagination.pageIndex).toBe(0);
  });

  it("shows the last page of rows that shrank under a later page", () => {
    const snapshot = DataTable.derive(Client, ORDERS_25, at(5));
    expect(snapshot.state.pagination.pageIndex).toBe(2);
    expect(snapshot.pageStatus).toEqual({
      kind: "known",
      page: 3,
      pageCount: 3,
      canPrevious: true,
      canNext: false,
    });
    expect(snapshot.rows.map((row) => row.id)).toEqual(["21", "22", "23", "24", "25"]);
    expect(snapshot.refetch).toBeUndefined();
  });
});

describe("DataTable sorting", () => {
  it("adds a column with Shift, number columns descending first, flips it, then removes it", () => {
    const amount = DataTable.Intent.SortToggled({ columnId: "amount", multi: true });
    const byCustomer = at(0, 10, [{ id: "customer", desc: false }]);
    const added = DataTable.update(Client, ORDERS_25, byCustomer, amount);
    expect(added.sorting).toEqual([
      { id: "customer", desc: false },
      { id: "amount", desc: true },
    ]);
    const flipped = DataTable.update(Client, ORDERS_25, added, amount);
    expect(flipped.sorting).toEqual([
      { id: "customer", desc: false },
      { id: "amount", desc: false },
    ]);
    const removed = DataTable.update(Client, ORDERS_25, flipped, amount);
    expect(removed.sorting).toEqual([{ id: "customer", desc: false }]);
  });

  it("replaces the sort without Shift", () => {
    const next = DataTable.update(
      Client,
      ORDERS_25,
      at(0, 10, [{ id: "customer", desc: false }]),
      DataTable.Intent.SortToggled({ columnId: "amount", multi: false })
    );
    expect(next.sorting).toEqual([{ id: "amount", desc: true }]);
  });
});

type Scoped = { readonly id: string; readonly mine: boolean };

const SCOPE_FIELDS = DataTableFilter.fields<Scoped>()({
  mine: { kind: "boolean", label: "My orders", toggle: true },
});

const MINE_ON = [{ id: "mine", value: { kind: "boolean", operator: "is", values: [true] } }] as const;

describe("DataTableFilter restored filters", () => {
  it("keeps the first entry per field, and drops an id the fields do not own and a value the field does not admit", () => {
    const off = { id: "mine", value: { kind: "boolean", operator: "is", values: [false] } } as const;
    const restored = [...MINE_ON, off, { ...MINE_ON[0], id: "toString" }];
    expect(DataTableFilter.makeState(SCOPE_FIELDS, restored).filters).toEqual(MINE_ON);
    expect(DataTableFilter.makeState(SCOPE_FIELDS, [off, ...MINE_ON]).filters).toEqual(MINE_ON);
  });
});

describe("DataTableFilter toggle picks", () => {
  it("reports a pick that changes nothing as not applied, and keeps the state", () => {
    const state = DataTableFilter.makeState(SCOPE_FIELDS, MINE_ON);
    const result = DataTableFilter.update(
      SCOPE_FIELDS,
      state,
      DataTableFilter.Intent.BooleanPicked({ fieldId: "mine", picked: false })
    );
    expect(result).toEqual({ state, applied: false });
  });

  it("turns a toggle off and on again, each as an applied change", () => {
    const pick = DataTableFilter.Intent.BooleanPicked({ fieldId: "mine", picked: true });
    const off = DataTableFilter.update(SCOPE_FIELDS, DataTableFilter.makeState(SCOPE_FIELDS, MINE_ON), pick);
    expect(off.applied).toBe(true);
    expect(off.state.filters).toEqual([]);
    const on = DataTableFilter.update(SCOPE_FIELDS, off.state, pick);
    expect(on.applied).toBe(true);
    expect(on.state.filters).toEqual(MINE_ON);
  });

  it("reports opening the add menu as not applied", () => {
    const result = DataTableFilter.update(
      SCOPE_FIELDS,
      DataTableFilter.makeState(SCOPE_FIELDS),
      DataTableFilter.Intent.OpenChanged({ open: { kind: "add" } })
    );
    expect(result.applied).toBe(false);
    expect(result.state.open).toEqual({ kind: "add", query: "", fromEditor: false, selectQuery: false });
  });
});

describe("DataTableFilter canonical filters", () => {
  const RETIRED = [{ ...MINE_ON[0], id: "retired" }] as const;

  it("drops a retired entry on Clear, without reporting a change", () => {
    const state = { filters: [...RETIRED], open: null };
    expect(DataTableFilter.update(SCOPE_FIELDS, state, DataTableFilter.Intent.Cleared())).toEqual({
      state: { filters: [], open: null },
      applied: false,
    });
  });

  it("keeps one entry of a duplicated toggle on a pick that changes nothing, without reporting a change", () => {
    const state = { filters: [...MINE_ON, ...MINE_ON], open: null };
    const result = DataTableFilter.update(
      SCOPE_FIELDS,
      state,
      DataTableFilter.Intent.BooleanPicked({ fieldId: "mine", picked: false })
    );
    expect(result).toEqual({ state: { filters: MINE_ON, open: null }, applied: false });
  });
});

describe("DataTableFilter rows and facets", () => {
  type Loose = { readonly id: string; readonly mine: boolean | string };
  const LOOSE_FIELDS = DataTableFilter.fields<Loose>()({
    mine: { kind: "boolean", label: "My orders", toggle: true },
  });

  it("counts a toggle's facet from boolean values only", () => {
    const rows: ReadonlyArray<Loose> = [
      { id: "1", mine: true },
      { id: "2", mine: "true" },
      { id: "3", mine: "true" },
      { id: "4", mine: false },
    ];
    const { facets } = DataTableFilter.derive(LOOSE_FIELDS, rows, DataTableFilter.makeState(LOOSE_FIELDS));
    expect(facets.mine).toEqual({ counts: { true: 1, false: 1 } });
  });

  it("filters a tuple row by an index field", () => {
    type Flagged = readonly [string, boolean];
    const flags = DataTableFilter.fields<Flagged>()({
      "1": { kind: "boolean", label: "Flagged", toggle: true },
    });
    const on = [{ id: "1", value: { kind: "boolean", operator: "is", values: [true] } }] as const;
    const rows: ReadonlyArray<Flagged> = [
      ["a", true],
      ["b", false],
    ];
    expect(DataTableFilter.derive(flags, rows, DataTableFilter.makeState(flags, on)).rows).toEqual([
      ["a", true],
    ]);
  });

  it("filters and counts a field named as TanStack's global facet", () => {
    const reserved = DataTableFilter.fields<Scoped>()({
      __global__: { kind: "boolean", label: "Global", toggle: true, accessor: (row) => row.mine },
      mine: { kind: "boolean", label: "My orders", toggle: true },
    });
    const rows: ReadonlyArray<Scoped> = [
      { id: "1", mine: true },
      { id: "2", mine: false },
      { id: "3", mine: true },
    ];
    const on = [{ id: "__global__", value: { kind: "boolean", operator: "is", values: [true] } }] as const;
    const snapshot = DataTableFilter.derive(reserved, rows, DataTableFilter.makeState(reserved, on));
    expect(snapshot.rows.map((row) => row.id)).toEqual(["1", "3"]);
    expect(snapshot.facets.__global__).toEqual({ counts: { true: 2, false: 1 } });
    expect(snapshot.facets.mine).toEqual({ counts: { true: 2 } });
  });
});

describe("the DataTable engine", () => {
  const realQueueMicrotask = globalThis.queueMicrotask;
  afterEach(() => {
    globalThis.queueMicrotask = realQueueMicrotask;
  });

  // Each memoized row model schedules an `onAfterUpdate` through the reactivity bindings, which the
  // stock store bindings queue as a microtask that would outlive the call.
  it("builds a sorted, paged and filtered table and leaves no queued work behind", () => {
    const queued = vi.fn<(callback: VoidFunction) => void>();
    globalThis.queueMicrotask = queued;
    const scoped: DataTable.Source<Order> = {
      data: ordersOf(25),
      filter: {
        fields: DataTableFilter.fields<Order>()({
          even: {
            kind: "boolean",
            label: "Even",
            toggle: true,
            accessor: (order) => order.amount % 20 === 0,
          },
        }),
        filters: [{ id: "even", value: { kind: "boolean", operator: "is", values: [true] } }],
      },
    };
    const snapshot = DataTable.derive(Client, scoped, at(1, 5, [{ id: "amount", desc: true }]));
    expect(snapshot.rows.map((row) => row.id)).toEqual(["14", "12", "10", "8", "6"]);
    expect(snapshot.rowCount).toBe(12);
    // A later page index than the rows fill moves the same table to the last page.
    const last = DataTable.derive(Client, scoped, at(7, 5, [{ id: "amount", desc: true }]));
    expect(last.rows.map((row) => row.id)).toEqual(["4", "2"]);
    expect(queued).not.toHaveBeenCalled();
  });
});

// Row selection, column visibility and the row-actions menu. Oracle: TanStack's own rules, written
// out by hand from `rowSelectionFeature.utils.ts` and `columnVisibilityFeature.utils.ts`, which React
// Fuse's DataTable runs. A row toggle sets its id or deletes it, and an ineligible row's toggle does
// nothing, as React Fuse's disabled checkbox allows none. Select-all acts on the page shown, selects
// only eligible rows, and on a deselect keeps an ineligible row that is selected. The page reads
// "all" when every eligible row on it is selected, and "some" when some eligible row is. The selected
// rows are the data's rows in data order whose id is selected. Without multi-row selection a
// selection replaces the one before. A column that cannot hide keeps its visibility.

/** Five orders, paged two to a page on the client, whose second order cannot be selected. */
const Selectable = DataTable.define<Order>()({
  getRowId: (order) => order.id,
  columns: [
    { id: "customer", name: "Customer", hideable: false },
    { id: "amount", name: "Amount" },
  ],
  sorting: {},
  pagination: {},
  rowSelection: { canSelect: (order) => order.id !== "2" },
});

const FIVE: DataTable.Source<Order> = { data: ordersOf(5) };

const selecting = (
  rowSelection: DataTable.State["rowSelection"],
  pageIndex = 0,
  pageSize = 2
): DataTable.State => ({ ...at(pageIndex, pageSize), rowSelection });

describe("DataTable state saved before selection", () => {
  it("decodes a model without the selection, visibility and menu keys to their defaults", () => {
    const decoded = Schema.decodeSync(DataTable.State)({
      sorting: [],
      pagination: { pageIndex: 0, pageSize: 10 },
      pageSizeOpen: null,
    });
    expect(decoded).toEqual({
      sorting: [],
      pagination: { pageIndex: 0, pageSize: 10 },
      pageSizeOpen: null,
      rowSelection: {},
      columnVisibility: {},
      columnToggleOpen: null,
      rowActionsOpen: null,
      columnSizing: {},
    });
  });

  it("decodes a model saved before sizing to no saved widths", () => {
    const decoded = Schema.decodeSync(DataTable.State)({
      sorting: [],
      pagination: { pageIndex: 0, pageSize: 10 },
      pageSizeOpen: null,
      rowSelection: { "1": true },
      columnVisibility: { amount: false },
      columnToggleOpen: null,
      rowActionsOpen: null,
    });
    expect(decoded.columnSizing).toEqual({});
    expect(decoded.rowSelection).toEqual({ "1": true });
  });

  it("decodes saved widths with their fractions", () => {
    const decoded = Schema.decodeSync(DataTable.State)({
      sorting: [],
      pagination: { pageIndex: 0, pageSize: 10 },
      pageSizeOpen: null,
      columnSizing: { id: 80, subject: 257.5, status: 64.375 },
    });
    expect(decoded.columnSizing).toEqual({ id: 80, subject: 257.5, status: 64.375 });
  });
});

describe("DataTable row toggles", () => {
  const toggled = (state: DataTable.State, rowId: string, selected: boolean) =>
    DataTable.update(Selectable, FIVE, state, DataTable.Intent.RowToggled({ rowId, selected })).rowSelection;

  it("selects rows one by one and deletes a row's id when it is deselected", () => {
    expect(toggled(selecting({}), "1", true)).toEqual({ "1": true });
    expect(toggled(selecting({ "1": true }), "3", true)).toEqual({ "1": true, "3": true });
    expect(toggled(selecting({ "1": true, "3": true }), "1", false)).toEqual({ "3": true });
  });

  it("ignores an ineligible row and a row the data does not hold", () => {
    expect(toggled(selecting({}), "2", true)).toEqual({});
    expect(toggled(selecting({ "2": true }), "2", false)).toEqual({ "2": true });
    expect(toggled(selecting({}), "99", true)).toEqual({});
  });

  it("replaces the selection when rows select one at a time", () => {
    const Single = DataTable.define<Order>()({
      getRowId: (order) => order.id,
      columns: COLUMNS,
      rowSelection: { multi: false },
    });
    const next = DataTable.update(
      Single,
      FIVE,
      { ...DataTable.makeState(), rowSelection: { "1": true } },
      DataTable.Intent.RowToggled({ rowId: "3", selected: true })
    );
    expect(next.rowSelection).toEqual({ "3": true });
  });
});

describe("DataTable page selection", () => {
  const toggledPage = (state: DataTable.State, selected: boolean) =>
    DataTable.update(Selectable, FIVE, state, DataTable.Intent.PageRowsToggled({ selected })).rowSelection;

  it("selects the eligible rows of the page shown and keeps the other pages' selection", () => {
    expect(toggledPage(selecting({ "1": true }, 1), true)).toEqual({ "1": true, "3": true, "4": true });
    expect(toggledPage(selecting({}, 0), true)).toEqual({ "1": true });
    // Page index 9 shows the last page, which holds order 5 alone.
    expect(toggledPage(selecting({}, 9), true)).toEqual({ "5": true });
  });

  it("deselects the page's eligible rows and keeps an ineligible row that is selected", () => {
    expect(toggledPage(selecting({ "1": true, "3": true, "4": true }, 1), false)).toEqual({ "1": true });
    expect(toggledPage(selecting({ "1": true, "2": true }, 0), false)).toEqual({ "2": true });
  });

  it("selects nothing while a server-paged table waits for its last page", () => {
    const Paged = DataTable.define<Order>()({
      getRowId: (order) => order.id,
      columns: COLUMNS,
      pagination: { manual: true },
    });
    const state = at(8);
    const shrunk: DataTable.Source<Order> = { data: ordersOf(10), total: { kind: "known", pageCount: 2 } };
    expect(DataTable.update(Paged, shrunk, state, DataTable.Intent.PageRowsToggled({ selected: true }))).toBe(
      state
    );
  });

  it.each([
    [{ "1": true }, 0, "all"],
    [{}, 0, "none"],
    [{ "2": true }, 0, "none"],
    [{ "3": true }, 1, "some"],
    [{ "3": true, "4": true }, 1, "all"],
  ] as const)("reads selection %j on page index %i as %s", (rowSelection, pageIndex, page) => {
    expect(DataTable.derive(Selectable, FIVE, selecting(rowSelection, pageIndex)).pageSelection).toBe(page);
  });

  it("lists the selected rows the data holds, in data order, with each page row's own state", () => {
    const snapshot = DataTable.derive(Selectable, FIVE, selecting({ "4": true, "99": true, "1": true }));
    expect(snapshot.selectedRowIds).toEqual(["1", "4"]);
    expect(snapshot.rows.map(({ id, selected, canSelect }) => ({ id, selected, canSelect }))).toEqual([
      { id: "1", selected: true, canSelect: true },
      { id: "2", selected: false, canSelect: false },
    ]);
  });

  it("keeps the selection through a sort", () => {
    const next = DataTable.update(
      Selectable,
      FIVE,
      selecting({ "3": true }, 1),
      DataTable.Intent.SortToggled({ columnId: "amount", multi: false })
    );
    expect(next.rowSelection).toEqual({ "3": true });
  });
});

describe("DataTable column visibility", () => {
  const toggled = (
    columnVisibility: DataTable.State["columnVisibility"],
    columnId: string,
    visible: boolean
  ) =>
    DataTable.update(
      Selectable,
      FIVE,
      { ...at(0, 2), columnVisibility },
      DataTable.Intent.VisibilityToggled({ columnId, visible })
    ).columnVisibility;

  it("hides and shows a column by its id", () => {
    expect(toggled({}, "amount", false)).toEqual({ amount: false });
    expect(toggled({ amount: false }, "amount", true)).toEqual({ amount: true });
  });

  it("keeps a column that cannot hide, and an id no column has", () => {
    expect(toggled({}, "customer", false)).toEqual({});
    expect(toggled({}, "missing", false)).toEqual({});
  });

  it("reads each column's visibility and whether it can hide", () => {
    const snapshot = DataTable.derive(Selectable, FIVE, { ...at(0, 2), columnVisibility: { amount: false } });
    expect(snapshot.columns.map(({ id, visible, canHide }) => ({ id, visible, canHide }))).toEqual([
      { id: "customer", visible: true, canHide: false },
      { id: "amount", visible: false, canHide: true },
    ]);
  });
});

describe("DataTable menus", () => {
  const opened = (overlay: typeof DataTable.Overlay.Type, open: boolean, state = at(0, 2)) =>
    DataTable.update(Selectable, FIVE, state, DataTable.Intent.OverlayOpenChanged({ overlay, open }));

  it("opens and closes a column toggle and a row's actions menu", () => {
    const toggle = opened({ kind: "columnToggle", toggle: "columns" }, true);
    expect(toggle.columnToggleOpen).toBe("columns");
    expect(opened({ kind: "columnToggle", toggle: "columns" }, false, toggle).columnToggleOpen).toBeNull();
    const menu = opened({ kind: "rowActions", rowId: "1" }, true);
    expect(menu.rowActionsOpen).toBe("1");
    expect(opened({ kind: "rowActions", rowId: "1" }, false, menu).rowActionsOpen).toBeNull();
  });

  it("keeps a row's actions menu open through a table intent, as React Fuse's menu of its own row", () => {
    const menu = { ...at(0, 2), rowActionsOpen: "1" };
    const next = DataTable.update(
      Selectable,
      FIVE,
      menu,
      DataTable.Intent.RowToggled({ rowId: "3", selected: true })
    );
    expect(next).toEqual({ ...menu, rowSelection: { "3": true } });
  });

  it("returns the same state for a visibility intent a column ignores while a menu is open", () => {
    const menu = { ...at(0, 2), rowActionsOpen: "1" };
    const ignored = DataTable.Intent.VisibilityToggled({ columnId: "customer", visible: false });
    expect(DataTable.update(Selectable, FIVE, menu, ignored)).toBe(menu);
  });

  it("shows a stored menu only while its row is on the page, and names it lost otherwise", () => {
    const menu = { ...at(0, 2), rowActionsOpen: "1" };
    const shown = DataTable.derive(Selectable, FIVE, menu);
    expect(shown.state.rowActionsOpen).toBe("1");
    expect(shown.lostRowActions).toBeUndefined();
    // Order 4 is on the second page of two rows.
    const away = DataTable.derive(Selectable, FIVE, { ...menu, rowActionsOpen: "4" });
    expect(away.state.rowActionsOpen).toBeNull();
    expect(away.lostRowActions).toBe("4");
    // A saved menu whose row the source has not sent yet.
    const early = DataTable.derive(Selectable, { data: [] }, { ...menu, rowActionsOpen: "1" });
    expect(early.lostRowActions).toBe("1");
    expect(DataTable.derive(Selectable, FIVE, at(0, 2)).lostRowActions).toBeUndefined();
  });

  it("keeps a row's actions menu open when another overlay's close arrives after its open", () => {
    // Opening one overlay and closing another may arrive in either order, as for two pagers.
    const menu = { ...at(0, 2), rowActionsOpen: "1" };
    const next = DataTable.update(
      Selectable,
      FIVE,
      menu,
      DataTable.Intent.OverlayOpenChanged({ overlay: { kind: "pageSize", pager: "pagination" }, open: false })
    );
    expect(next.rowActionsOpen).toBe("1");
  });
});

// Sizing. Unit under test: `derive`'s column widths, and `update`'s `ColumnSizingCommitted` and
// `ColumnSizeReset`. Oracle: React Fuse's ticket tables by hand: TanStack's `getSize`, a saved width
// within `minSize` and `maxSize` else `size` else 150; and React Fuse's handle, which writes
// `{ ...old, ...widths }` and resets a column by dropping its entry. The browser and engines suites
// own the layout the view draws from these widths.

type Ticket = { readonly id: number; readonly subject: string; readonly status: string };

const TICKETS: DataTable.Source<Ticket> = {
  data: [
    { id: 101, subject: "Invoice copy", status: "Open" },
    { id: 102, subject: "Change of address", status: "Waiting" },
  ],
};

/** React Fuse's weighted ticket table: Ticket 80px fixed, Subject 160px from 120, Status 100px. */
const Weighted = DataTable.define<Ticket>()({
  getRowId: (ticket) => String(ticket.id),
  columns: [
    { id: "id", name: "Ticket", size: 80, resizable: false },
    { id: "subject", name: "Subject", size: 160, minSize: 120, weight: 12 },
    { id: "status", name: "Status", size: 100, weight: 3 },
  ],
  sizing: {},
});

/** React Fuse's resizable ticket columns, without weights: Subject 160px between 120 and 200px. */
const Pixels = DataTable.define<Ticket>()({
  getRowId: (ticket) => String(ticket.id),
  columns: [
    DataTable.selectColumn<Ticket>({ getRowLabel: (ticket) => `Select ticket ${String(ticket.id)}` }),
    { id: "id", name: "Ticket", size: 80, resizable: false },
    { id: "subject", name: "Subject", size: 160, minSize: 120, maxSize: 200 },
    { id: "status", name: "Status", size: 100 },
  ],
  sizing: {},
});

const sized = (columnSizing: DataTable.State["columnSizing"]): DataTable.State => ({
  ...DataTable.makeState(),
  columnSizing,
});

describe("DataTable column widths", () => {
  it("reads each column's width as TanStack's getSize: saved, else size, within its bounds", () => {
    const widths = (sizing: DataTable.State["columnSizing"]) =>
      DataTable.derive(Pixels, TICKETS, sized(sizing)).columns.map((column) => [column.id, column.size]);
    expect(widths({})).toEqual([
      ["select", 48],
      ["id", 80],
      ["subject", 160],
      ["status", 100],
    ]);
    expect(widths({ subject: 250, status: 10 })).toEqual([
      ["select", 48],
      ["id", 80],
      ["subject", 200],
      ["status", 20],
    ]);
    // Subject's own 120px `minSize` holds a saved width below it.
    expect(widths({ subject: 50 })).toEqual([
      ["select", 48],
      ["id", 80],
      ["subject", 120],
      ["status", 100],
    ]);
  });

  it("lets a column resize only in a table with sizing, unless the column or the table says no", () => {
    const canResize = (definition: DataTable.Definition<Ticket>) =>
      DataTable.derive(definition, TICKETS, DataTable.makeState()).columns.map((column) => column.canResize);
    expect(canResize(Pixels)).toEqual([false, false, true, true]);
    expect(canResize({ ...Pixels, sizing: { resizing: false } })).toEqual([false, false, false, false]);
    expect(canResize({ ...Pixels, sizing: undefined })).toEqual([false, false, false, false]);
  });
});

describe("DataTable resize commits", () => {
  const commit = (
    definition: DataTable.Definition<Ticket>,
    state: DataTable.State,
    sizing: DataTable.State["columnSizing"]
  ) => DataTable.update(definition, TICKETS, state, DataTable.Intent.ColumnSizingCommitted({ sizing }));

  it("merges a commit's widths over the saved ones", () => {
    expect(commit(Pixels, sized({}), { subject: 170 }).columnSizing).toEqual({ subject: 170 });
    expect(commit(Pixels, sized({ subject: 170 }), { status: 110 }).columnSizing).toEqual({
      subject: 170,
      status: 110,
    });
    // A weighted table's first resize saves every shown column, fractions kept.
    expect(commit(Weighted, sized({}), { id: 80, subject: 228, status: 64.375 }).columnSizing).toEqual({
      id: 80,
      subject: 228,
      status: 64.375,
    });
  });

  it("keeps the state for a commit that changes nothing, in a table without sizing, or for no column", () => {
    const state = sized({ subject: 170 });
    expect(commit(Pixels, state, { subject: 170 })).toBe(state);
    expect(commit({ ...Pixels, sizing: undefined }, state, { subject: 120 })).toBe(state);
    expect(commit(Pixels, state, { missing: 120 })).toBe(state);
  });

  it("drops a column's saved width on a reset, and keeps the others", () => {
    const reset = (state: DataTable.State, columnId: string) =>
      DataTable.update(Weighted, TICKETS, state, DataTable.Intent.ColumnSizeReset({ columnId }));
    expect(reset(sized({ id: 80, subject: 257.5, status: 74 }), "status").columnSizing).toEqual({
      id: 80,
      subject: 257.5,
    });
    expect(reset(sized({ subject: 120 }), "subject").columnSizing).toEqual({});
    expect(reset(sized({ subject: 120 }), "status").columnSizing).toEqual({ subject: 120 });
  });

  // Oracle: React Fuse's drag commit, whose updater keeps `old` when a saved entry differs from the
  // one the press recorded, as `sameEntries` reads them.
  it("commits a weighted drag only over the saved widths its press recorded", () => {
    const drag = { id: 80, subject: 616, status: 144 };
    const unsaved = { id: null, subject: null, status: null };
    const changed = sized({ status: 155 });
    const intent = (saved: Record<string, number | null>) =>
      DataTable.Intent.ColumnSizingCommitted({ sizing: drag, saved });
    expect(DataTable.update(Weighted, TICKETS, changed, intent(unsaved))).toBe(changed);
    expect(DataTable.update(Weighted, TICKETS, sized({}), intent(unsaved)).columnSizing).toEqual(drag);
    expect(
      DataTable.update(Weighted, TICKETS, changed, intent({ ...unsaved, status: 155 })).columnSizing
    ).toEqual(drag);
  });

  it("keeps the state for a reset of a column with no saved width", () => {
    const state = sized({ subject: 120 });
    expect(
      DataTable.update(Weighted, TICKETS, state, DataTable.Intent.ColumnSizeReset({ columnId: "status" }))
    ).toBe(state);
  });

  it("saves and resets a column whose id an object inherits", () => {
    const Inherited = DataTable.define<Ticket>()({
      getRowId: (ticket) => String(ticket.id),
      columns: [{ id: "constructor", name: "Built", accessor: () => "x" }],
      sizing: {},
    });
    const saved = DataTable.update(
      Inherited,
      TICKETS,
      DataTable.makeState(),
      DataTable.Intent.ColumnSizingCommitted({ sizing: { constructor: 90 } })
    );
    expect(Object.hasOwn(saved.columnSizing, "constructor")).toBe(true);
    expect(DataTable.derive(Inherited, TICKETS, saved).columns[0]?.size).toBe(90);
    const reset = DataTable.update(
      Inherited,
      TICKETS,
      saved,
      DataTable.Intent.ColumnSizeReset({ columnId: "constructor" })
    );
    expect(Object.hasOwn(reset.columnSizing, "constructor")).toBe(false);
    expect(DataTable.derive(Inherited, TICKETS, reset).columns[0]?.size).toBe(150);
  });
});
