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
    expect(result.state.open).toEqual({ kind: "add" });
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
