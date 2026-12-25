/**
 * Unit project. DataTableFilter's reducer: the rules React Fuse's Root and editors apply, read here
 * through `update`. Every expectation is written out by hand from React Fuse's behavior: the ghost
 * chip and its refill place, the number operator change and its `upper` bound, a draft that settles
 * on each exit and is dropped by a removal, the add menu's search across a drill and Back, and the
 * session each overlay starts.
 */
import * as Schema from "effect/Schema";
import { describe, expect, it } from "vitest";

import * as DataTableFilter from "../src/data-table-filter";

type Order = {
  readonly customer: string;
  readonly status: string;
  readonly tags: ReadonlyArray<string>;
  readonly amount: number;
  readonly created: Date;
  readonly mine: boolean;
};

const FIELDS = DataTableFilter.fields<Order>()({
  customer: { kind: "text", label: "Customer" },
  status: {
    kind: "option",
    label: "Status",
    options: [
      { value: "pending", label: "Pending" },
      { value: "paid", label: "Paid" },
      { value: "overdue", label: "Overdue" },
    ],
  },
  tags: {
    kind: "multiOption",
    label: "Tags",
    options: [
      { value: "priority", label: "Priority" },
      { value: "export", label: "Export" },
    ],
  },
  amount: { kind: "number", label: "Amount", step: 100 },
  created: { kind: "date", label: "Created" },
  mine: { kind: "boolean", label: "My orders", toggle: true },
});

const { Intent } = DataTableFilter;

const CUSTOMER = { id: "customer", value: { kind: "text", operator: "contains", values: ["acme"] } } as const;
const PAID = { id: "status", value: { kind: "option", operator: "is", values: ["paid"] } } as const;
const PRIORITY = {
  id: "tags",
  value: { kind: "multiOption", operator: "includes", values: ["priority"] },
} as const;
const AMOUNT = { id: "amount", value: { kind: "number", operator: "is", values: [500] } } as const;

/** Applies intents in turn, returning each result. */
const run = (state: DataTableFilter.State, ...intents: ReadonlyArray<DataTableFilter.Intent>) => {
  const results: Array<DataTableFilter.Updated> = [];
  let current = state;
  for (const intent of intents) {
    const next = DataTableFilter.update(FIELDS, current, intent);
    results.push(next);
    current = next.state;
  }
  return results;
};

const last = (results: ReadonlyArray<DataTableFilter.Updated>): DataTableFilter.Updated => {
  const result = results.at(-1);
  if (result === undefined) throw new Error("expected a result");
  return result;
};

const ids = (state: DataTableFilter.State) => state.filters.map((entry) => entry.id);

const chip = (fieldId: string) =>
  Intent.OpenChanged({ open: { kind: "chip", fieldId, operatorOpen: false } });
const field = (fieldId: string) =>
  Intent.OpenChanged({ open: { kind: "field", fieldId, operatorOpen: false } });

/** A tick or untick of Tags' Export, Select all over both tags, and the open list closing. */
const TOGGLE = Intent.OptionToggled({ fieldId: "tags", value: "export" });
const SELECT_ALL = Intent.OptionsSet({ fieldId: "tags", values: ["priority", "export"] });
const CLOSE = Intent.OpenChanged({ open: null });

describe("DataTableFilter ghost chip", () => {
  it("keeps an emptied chip as a ghost at its place while its value popover is open, and refills it there", () => {
    const start = DataTableFilter.makeState(FIELDS, [CUSTOMER, PAID, PRIORITY]);
    const [, cleared, refilled] = run(
      start,
      chip("status"),
      Intent.ValuesCleared({ fieldId: "status" }),
      Intent.OptionToggled({ fieldId: "status", value: "pending" })
    );
    expect(cleared?.applied).toBe(true);
    expect(ids(cleared?.state ?? start)).toEqual(["customer", "tags"]);
    expect(cleared?.state.open).toMatchObject({ kind: "chip", ghost: { value: PAID.value, index: 1 } });
    expect(refilled?.state.filters).toEqual([
      CUSTOMER,
      { id: "status", value: { kind: "option", operator: "is", values: ["pending"] } },
      PRIORITY,
    ]);
    expect(refilled?.state.open).toMatchObject({ kind: "chip", ghost: null });
  });

  it("keeps no ghost for the add menu's list, and a value applied there goes last", () => {
    const start = DataTableFilter.makeState(FIELDS, [PAID, CUSTOMER]);
    const result = last(
      run(
        start,
        field("status"),
        Intent.ValuesCleared({ fieldId: "status" }),
        Intent.OptionToggled({ fieldId: "status", value: "paid" })
      )
    );
    expect(ids(result.state)).toEqual(["customer", "status"]);
  });

  it("keeps a ghost and its place when code asks for its field again, and reveals it", () => {
    const start = DataTableFilter.makeState(FIELDS, [CUSTOMER, PAID]);
    const [emptied, asked, refilled] = run(
      start,
      chip("customer"),
      Intent.DraftChanged({ operator: "contains", values: [" "], commit: "settle" }),
      Intent.EditRequested({ fieldId: "customer" }),
      Intent.DraftChanged({ operator: "contains", values: ["bolt"], commit: "settle" })
    ).slice(1);
    expect(ids(emptied?.state ?? start)).toEqual(["status"]);
    expect(asked?.state.open).toMatchObject({
      kind: "chip",
      fieldId: "customer",
      ghost: { value: CUSTOMER.value, index: 0 },
      reveal: 1,
    });
    expect(refilled?.state.filters).toEqual([
      { id: "customer", value: { kind: "text", operator: "contains", values: ["bolt"] } },
      PAID,
    ]);
  });

  it("drops the ghost when the popover moves to another chip", () => {
    const start = DataTableFilter.makeState(FIELDS, [PAID, CUSTOMER]);
    const result = last(
      run(start, chip("status"), Intent.ValuesCleared({ fieldId: "status" }), chip("customer"))
    );
    expect(result.state.open).toMatchObject({ kind: "chip", fieldId: "customer", ghost: null });
  });

  it.each([
    ["value popover", chip("status")],
    ["operator list", Intent.OpenChanged({ open: { kind: "chipOperator", fieldId: "status" } })],
  ])("ends a chip's %s at the next intent once a host drops its filter", (_overlay, open) => {
    const opened = last(run(DataTableFilter.makeState(FIELDS, [PAID, CUSTOMER]), open)).state;
    // The host writes its filters outside `update`, as from a URL.
    const next = last(run({ ...opened, filters: [CUSTOMER] }, Intent.QueryChanged({ query: "" })));
    expect(next.state.open).toBeNull();
  });

  it.each([
    ["removes", DataTableFilter.fields<Order>()({ customer: { kind: "text", label: "Customer" } })],
    [
      "retypes",
      DataTableFilter.fields<Order>()({
        customer: { kind: "text", label: "Customer" },
        status: { kind: "text", label: "Status" },
      }),
    ],
  ])("ends a ghost chip's value popover at the next intent once the app %s its field", (_change, map) => {
    const ghosted = last(
      run(
        DataTableFilter.makeState(FIELDS, [PAID, CUSTOMER]),
        chip("status"),
        Intent.ValuesCleared({ fieldId: "status" })
      )
    ).state;
    const next = DataTableFilter.update(map, ghosted, Intent.QueryChanged({ query: "" }));
    expect(next.state.open).toBeNull();
  });
});

describe("DataTableFilter number operator", () => {
  it("takes the known highest value as a new range's end, or the value itself when it is higher", () => {
    const start = DataTableFilter.makeState(FIELDS, [AMOUNT]);
    const below = DataTableFilter.update(
      FIELDS,
      start,
      Intent.OperatorChanged({ fieldId: "amount", operator: "isBetween", upper: 24_000 })
    );
    expect(below.state.filters).toEqual([
      { id: "amount", value: { kind: "number", operator: "isBetween", values: [500, 24_000] } },
    ]);
    const above = DataTableFilter.update(
      FIELDS,
      start,
      Intent.OperatorChanged({ fieldId: "amount", operator: "isBetween", upper: 300 })
    );
    expect(above.state.filters).toEqual([
      { id: "amount", value: { kind: "number", operator: "isBetween", values: [500, 500] } },
    ]);
  });

  it("closes the chip's operator list with the pick", () => {
    const start = DataTableFilter.makeState(FIELDS, [AMOUNT]);
    const result = last(
      run(
        start,
        Intent.OpenChanged({ open: { kind: "chipOperator", fieldId: "amount" } }),
        Intent.OperatorChanged({ fieldId: "amount", operator: "isNot" })
      )
    );
    expect(result.state.open).toBeNull();
    expect(result.state.filters).toEqual([
      { id: "amount", value: { kind: "number", operator: "isNot", values: [500] } },
    ]);
  });
});

describe("DataTableFilter drafts", () => {
  it("keeps typed text as a draft, then applies it trimmed as the popover closes", () => {
    const start = DataTableFilter.makeState(FIELDS);
    const [typed, closed] = run(
      { ...start, filters: [{ ...CUSTOMER, value: { ...CUSTOMER.value, values: ["old"] } }] },
      chip("customer"),
      Intent.DraftChanged({ operator: "contains", values: ["  acme "] }),
      Intent.OpenChanged({ open: null })
    ).slice(1);
    expect(typed?.applied).toBe(false);
    expect(typed?.state.filters[0]?.value.values).toEqual(["old"]);
    expect(closed?.applied).toBe(true);
    expect(closed?.state).toEqual({ filters: [CUSTOMER], open: null });
  });

  it("removes the filter when its text is emptied and applied", () => {
    const start = DataTableFilter.makeState(FIELDS, [CUSTOMER]);
    const result = last(
      run(
        start,
        chip("customer"),
        Intent.DraftChanged({ operator: "contains", values: [" "] }),
        Intent.DraftSettled({ close: true })
      )
    );
    expect(result.state).toEqual({ filters: [], open: null });
  });

  it("drops a draft that a press on Remove ended before its blur closed the popover", () => {
    const start = DataTableFilter.makeState(FIELDS, [CUSTOMER, AMOUNT]);
    const result = last(
      run(
        start,
        chip("customer"),
        Intent.DraftChanged({ operator: "contains", values: ["typed"] }),
        Intent.Discarded({ fieldId: "customer" }),
        Intent.OpenChanged({ open: null })
      )
    );
    expect(result.state).toEqual({ filters: [CUSTOMER, AMOUNT], open: null });
  });

  it("applies a draft once when it settles twice, so the second settle reports no change", () => {
    const start = DataTableFilter.makeState(FIELDS);
    const [first, second] = run(
      start,
      field("customer"),
      Intent.DraftChanged({ operator: "contains", values: ["acme"] }),
      Intent.DraftSettled({ close: false }),
      Intent.DraftSettled({ close: false })
    ).slice(2);
    expect(first?.applied).toBe(true);
    expect(first?.state.filters).toEqual([CUSTOMER]);
    expect(second?.applied).toBe(false);
  });

  it("writes no filter for a new range across the whole known range, nor for a reversed one", () => {
    const start = DataTableFilter.makeState(FIELDS);
    const whole = last(
      run(
        start,
        field("amount"),
        Intent.DraftChanged({
          operator: "isBetween",
          values: [200, 24_000],
          range: [250, 24_000],
          commit: "settle",
        })
      )
    );
    expect(whole.state.filters).toEqual([]);
    const reversed = last(
      run(
        start,
        field("amount"),
        Intent.DraftChanged({ operator: "isBetween", values: [900, 300], commit: "settle" })
      )
    );
    expect(reversed.state.filters).toEqual([]);
  });

  it("converts an untouched new range to one value on an operator pick without writing, then writes what is typed", () => {
    const start = DataTableFilter.makeState(FIELDS);
    const [picked, typed] = run(
      start,
      field("amount"),
      Intent.DraftOperatorChanged({ operator: "is", range: [250, 24_000] }),
      Intent.DraftChanged({ operator: "is", values: [700] }),
      Intent.DraftSettled({ close: true })
    ).slice(1);
    expect(picked?.state.filters).toEqual([]);
    expect(picked?.state.open).toMatchObject({ draft: { operator: "is", values: [200], edited: false } });
    expect(last(run(typed?.state ?? start, Intent.DraftSettled({ close: true }))).state).toEqual({
      filters: [{ id: "amount", value: { kind: "number", operator: "is", values: [700] } }],
      open: null,
    });
  });

  it("drops a draft the applied filter no longer says, after a change from elsewhere", () => {
    const start = DataTableFilter.makeState(FIELDS, [AMOUNT]);
    const result = last(
      run(
        start,
        chip("amount"),
        Intent.DraftChanged({ operator: "is", values: [800] }),
        Intent.OperatorChanged({ fieldId: "amount", operator: "isGreaterThan" })
      )
    );
    expect(result.state.open).toMatchObject({ kind: "chip", draft: null });
  });

  it("drops a draft whose filter the host replaced, and keeps one over an equal copy or its own write", () => {
    const BOLT = { id: "customer", value: { kind: "text", operator: "contains", values: ["bolt"] } } as const;
    const typed = last(
      run(
        DataTableFilter.makeState(FIELDS, [CUSTOMER]),
        chip("customer"),
        Intent.DraftChanged({ operator: "contains", values: ["nord"] })
      )
    ).state;
    // The host restores another value, as from a URL, while the editor holds its draft.
    const replaced = DataTableFilter.update(
      FIELDS,
      { ...typed, filters: [BOLT] },
      Intent.OpenChanged({ open: null })
    );
    expect(replaced.state).toEqual({ filters: [BOLT], open: null });
    // An equal copy, such as the same URL parsed again, keeps the draft, which then applies.
    const copied = DataTableFilter.update(
      FIELDS,
      { ...typed, filters: [{ id: "customer", value: { ...CUSTOMER.value, values: ["acme"] } }] },
      Intent.OpenChanged({ open: null })
    );
    expect(copied.state.filters).toEqual([
      { id: "customer", value: { kind: "text", operator: "contains", values: ["nord"] } },
    ]);
    // The editor's own write keeps its draft, so typing carries on.
    const settled = last(
      run(typed, Intent.DraftChanged({ operator: "contains", values: ["nordl"], commit: "settle" }))
    );
    expect(settled.state.open).toMatchObject({ kind: "chip", draft: { values: ["nordl"] } });
  });

  it("drops a draft against a replaced filter its editor drew, though the host restored the first before the next intent", () => {
    const BOLT = { id: "customer", value: { kind: "text", operator: "contains", values: ["bolt"] } } as const;
    const typed = last(
      run(
        DataTableFilter.makeState(FIELDS, [CUSTOMER]),
        chip("customer"),
        Intent.DraftChanged({ operator: "contains", values: ["fjell"] })
      )
    ).state;
    // The editor drew Bolt, then the host restored Acme before the editor's report arrived.
    const dropped = DataTableFilter.update(
      FIELDS,
      typed,
      Intent.FilterShown({ fieldId: "customer", value: BOLT.value })
    );
    expect(dropped.state).toEqual({ filters: [CUSTOMER], open: { ...typed.open, draft: null } });
    expect(dropped.applied).toBe(false);
    // A report of the filter the draft started from keeps it, as does one for another field.
    for (const intent of [
      Intent.FilterShown({ fieldId: "customer", value: CUSTOMER.value }),
      Intent.FilterShown({ fieldId: "status", value: null }),
    ]) {
      expect(DataTableFilter.update(FIELDS, typed, intent).state.open).toMatchObject({
        draft: { values: ["fjell"] },
      });
    }
  });

  it("applies a date preset and closes", () => {
    const start = DataTableFilter.makeState(FIELDS);
    const result = last(
      run(
        start,
        field("created"),
        Intent.DraftChanged({ operator: "isBetween", values: ["2026-10-01", "2026-10-31"], commit: "close" })
      )
    );
    expect(result.state).toEqual({
      filters: [
        {
          id: "created",
          value: { kind: "date", operator: "isBetween", values: ["2026-10-01", "2026-10-31"] },
        },
      ],
      open: null,
    });
  });
});

describe("DataTableFilter overlays", () => {
  it("keeps the add menu's search through a drill and Back, and changes no filter while opening", () => {
    const start = DataTableFilter.makeState(FIELDS);
    const results = run(
      start,
      Intent.OpenChanged({ open: { kind: "add" } }),
      Intent.QueryChanged({ query: "cu" }),
      field("customer"),
      Intent.OpenChanged({ open: { kind: "add" } })
    );
    expect(results.map((result) => result.applied)).toEqual([false, false, false, false]);
    expect(results[2]?.state.open).toMatchObject({ kind: "field", fieldId: "customer", query: "cu" });
    expect(last(results).state.open).toEqual({
      kind: "add",
      view: null,
      query: "cu",
      fromEditor: true,
      selectQuery: false,
    });
  });

  it("opens a field's editor from code: its chip's popover, else a drill whose Back searches the field's name", () => {
    const start = DataTableFilter.makeState(FIELDS, [PAID]);
    expect(
      DataTableFilter.update(FIELDS, start, Intent.EditRequested({ fieldId: "status" })).state.open
    ).toMatchObject({
      kind: "chip",
      fieldId: "status",
    });
    const drilled = DataTableFilter.update(FIELDS, start, Intent.EditRequested({ fieldId: "amount" })).state;
    expect(drilled.open).toMatchObject({ kind: "field", fieldId: "amount", origin: "edit" });
    expect(
      DataTableFilter.update(FIELDS, drilled, Intent.OpenChanged({ open: { kind: "add" } })).state.open
    ).toEqual({
      kind: "add",
      view: null,
      query: "Amount",
      fromEditor: true,
      selectQuery: true,
    });
    // A list field without a chip has no editor to open from code.
    expect(DataTableFilter.update(FIELDS, start, Intent.EditRequested({ fieldId: "tags" })).state).toBe(
      start
    );
  });

  it("keeps an editor code asks for in the view whose overlay is open, unless the request names another", () => {
    const phone = Intent.OpenChanged({ open: { kind: "add", view: "phone" } });
    const start = DataTableFilter.makeState(FIELDS, [PAID]);
    const openAfter = (intent: DataTableFilter.Intent) => last(run(start, phone, intent)).state.open;
    expect(openAfter(Intent.EditRequested({ fieldId: "status" }))).toMatchObject({
      kind: "chip",
      view: "phone",
    });
    expect(openAfter(Intent.EditRequested({ fieldId: "amount", view: "desktop" }))).toMatchObject({
      kind: "field",
      view: "desktop",
    });
  });

  it("pins the values picked as a list opens", () => {
    const start = DataTableFilter.makeState(FIELDS, [
      { id: "status", value: { kind: "option", operator: "isAnyOf", values: ["overdue", "paid"] } },
    ]);
    expect(DataTableFilter.update(FIELDS, start, chip("status")).state.open).toMatchObject({
      pinned: ["overdue", "paid"],
      valueQuery: "",
    });
  });

  it("keeps the first order an open list sends, for its own field, until the list opens again", () => {
    const start = DataTableFilter.makeState(FIELDS, [PAID]);
    const [taken, again, other, reopened] = run(
      start,
      chip("status"),
      Intent.ListOrderTaken({ fieldId: "status", pinned: ["paid"], rest: ["overdue", "pending"] }),
      Intent.ListOrderTaken({ fieldId: "status", pinned: [], rest: ["pending", "overdue"] }),
      Intent.ListOrderTaken({ fieldId: "tags", pinned: [], rest: ["export"] }),
      chip("tags")
    ).slice(1);
    const first = { pinned: ["paid"], rest: ["overdue", "pending"] };
    expect(taken?.state.open).toMatchObject({ fieldId: "status", order: first });
    expect(taken?.applied).toBe(false);
    expect(again?.state.open).toMatchObject({ order: first });
    expect(other?.state.open).toMatchObject({ fieldId: "status", order: first });
    expect(reopened?.state.open).toMatchObject({ fieldId: "tags", order: null });
  });

  it("closes the overlay on Clear and on a Remove of its own field, and keeps another field's", () => {
    const start = DataTableFilter.makeState(FIELDS, [CUSTOMER, PAID]);
    const opened = DataTableFilter.update(FIELDS, start, chip("customer")).state;
    expect(
      DataTableFilter.update(FIELDS, opened, Intent.Removed({ fieldId: "status" })).state.open
    ).toMatchObject({
      kind: "chip",
      fieldId: "customer",
    });
    expect(DataTableFilter.update(FIELDS, opened, Intent.Removed({ fieldId: "customer" })).state).toEqual({
      filters: [PAID],
      open: null,
    });
    expect(DataTableFilter.update(FIELDS, opened, Intent.Cleared()).state).toEqual({
      filters: [],
      open: null,
    });
  });

  it("selects every value Select all names, under the count's operator", () => {
    const start = DataTableFilter.makeState(FIELDS, [PAID]);
    const result = DataTableFilter.update(
      FIELDS,
      start,
      Intent.OptionsSet({ fieldId: "status", values: ["paid", "pending", "overdue"] })
    );
    expect(result.state.filters).toEqual([
      {
        id: "status",
        value: { kind: "option", operator: "isAnyOf", values: ["paid", "pending", "overdue"] },
      },
    ]);
  });

  // An open list brings back the "all of" its own untick took away. Nothing else does.
  it.each([
    ["ticked again in the chip's popover", "includesAllOf", [chip("tags"), TOGGLE, TOGGLE], "includesAllOf"],
    [
      "ticked again in the add menu's list",
      "excludesAllOf",
      [field("tags"), TOGGLE, TOGGLE],
      "excludesAllOf",
    ],
    ["picked again by Select all", "includesAllOf", [chip("tags"), TOGGLE, SELECT_ALL], "includesAllOf"],
    ["ticked with no list open", "includesAllOf", [TOGGLE, TOGGLE], "includesAnyOf"],
    [
      "ticked after the list closed and opened again",
      "includesAllOf",
      [chip("tags"), TOGGLE, CLOSE, chip("tags"), TOGGLE],
      "includesAnyOf",
    ],
    [
      "ticked after the filter was emptied",
      "includesAllOf",
      [
        chip("tags"),
        TOGGLE,
        Intent.ValuesCleared({ fieldId: "tags" }),
        Intent.OptionToggled({ fieldId: "tags", value: "priority" }),
        TOGGLE,
      ],
      "includesAnyOf",
    ],
    [
      "ticked after a change to excludes",
      "includesAllOf",
      [
        chip("tags"),
        TOGGLE,
        Intent.OperatorChanged({ fieldId: "tags", operator: "excludes", upper: undefined }),
        TOGGLE,
      ],
      "excludesAnyOf",
    ],
  ] as const)(
    "gives a second value %s, from %s, the right operator",
    (_when, operator, intents, expected) => {
      const start = DataTableFilter.makeState(FIELDS, [
        { id: "tags", value: { kind: "multiOption", operator, values: ["priority", "export"] } },
        PAID,
      ]);
      expect(last(run(start, ...intents)).state.filters.find(({ id }) => id === "tags")?.value).toEqual({
        kind: "multiOption",
        operator: expected,
        values: ["priority", "export"],
      });
    }
  );

  it("gives a field ticked from another field's open list the operator of its own count", () => {
    const fields = DataTableFilter.fields<Order>()({
      tags: FIELDS.tags,
      labels: { ...FIELDS.tags, label: "Labels", accessor: (order) => order.tags },
    });
    let state = DataTableFilter.makeState(fields, [
      {
        id: "tags",
        value: { kind: "multiOption", operator: "includesAllOf", values: ["priority", "export"] },
      },
      { id: "labels", value: PRIORITY.value },
    ]);
    for (const intent of [
      chip("tags"),
      TOGGLE,
      Intent.OptionToggled({ fieldId: "labels", value: "export" }),
    ]) {
      state = DataTableFilter.update(fields, state, intent).state;
    }
    expect(state.filters).toEqual([
      PRIORITY,
      {
        id: "labels",
        value: { kind: "multiOption", operator: "includesAnyOf", values: ["priority", "export"] },
      },
    ]);
  });

  it("decodes a state saved before the overlays held sessions", () => {
    expect(Schema.decodeSync(DataTableFilter.State)({ filters: [], open: { kind: "add" } })).toEqual({
      filters: [],
      open: { kind: "add", view: null, query: "", fromEditor: false, selectQuery: false },
    });
  });
});

/** A chip session as a model saved it before drafts recorded the filter they started from. */
const SavedChip = {
  kind: "chip",
  fieldId: "customer",
  operatorOpen: false,
  draft: { operator: "contains", values: ["nord"], edited: true },
} as const;

describe("DataTableFilter saved drafts", () => {
  it("decodes a session saved before drafts recorded their filter and lists their order and operator", () => {
    expect(Schema.decodeSync(DataTableFilter.State)({ filters: [], open: SavedChip }).open).toMatchObject({
      view: null,
      order: null,
      held: null,
      draft: { operator: "contains", values: ["nord"], seen: null },
    });
  });
});

describe("DataTableFilter facets and matching", () => {
  const rows: ReadonlyArray<Order> = [
    // 23:30 UTC on October 1 is October 2 in Oslo, the unit project's zone, and still October 1 in
    // New York.
    {
      customer: "Acme",
      status: "paid",
      tags: ["priority", "export"],
      amount: 300,
      created: new Date(Date.UTC(2026, 9, 1, 23, 30)),
      mine: true,
    },
    {
      customer: "Brio",
      status: "paid",
      tags: ["export"],
      amount: 1200,
      created: new Date(Date.UTC(2026, 9, 3, 12)),
      mine: false,
    },
    {
      customer: "Cato",
      status: "overdue",
      tags: [],
      amount: 50,
      created: new Date(Date.UTC(2026, 9, 5, 12)),
      mine: true,
    },
  ];
  const ZONED = DataTableFilter.fields<Order>()({
    ...FIELDS,
    created: { kind: "date", label: "Created", timeZone: "America/New_York" },
  });

  it("counts each value a multi-option row holds and an option's values, and takes a number's range among the rows the other filters keep", () => {
    const state = DataTableFilter.makeState(ZONED, [
      { id: "status", value: { kind: "option", operator: "is", values: ["paid"] } },
    ]);
    const { rows: kept, facets } = DataTableFilter.derive(ZONED, rows, state);
    expect(kept.map((row) => row.customer)).toEqual(["Acme", "Brio"]);
    // The status filter leaves its own counts out, as TanStack's faceting does.
    expect(facets.status).toEqual({ counts: { paid: 2, overdue: 1 } });
    expect(facets.tags).toEqual({ counts: { priority: 1, export: 2 } });
    expect(facets.amount).toEqual({ range: [300, 1200] });
    expect(facets.mine).toEqual({ counts: { true: 1, false: 1 } });
    expect(facets.customer).toBeUndefined();
  });

  it("reads a text and a date field no time over unfiltered rows, and a counted or ranged field once a row", () => {
    const reads = { customer: 0, status: 0, amount: 0, created: 0 };
    const COUNTED = DataTableFilter.fields<Order>()({
      customer: {
        kind: "text",
        label: "Customer",
        accessor: (row: Order) => {
          reads.customer += 1;
          return row.customer;
        },
      },
      status: {
        ...FIELDS.status,
        accessor: (row: Order) => {
          reads.status += 1;
          return row.status;
        },
      },
      amount: {
        kind: "number",
        label: "Amount",
        accessor: (row: Order) => {
          reads.amount += 1;
          return row.amount;
        },
      },
      created: {
        kind: "date",
        label: "Created",
        accessor: (row: Order) => {
          reads.created += 1;
          return row.created;
        },
      },
    });
    const many = Array.from({ length: 3000 }, (_, index): Order => ({
      customer: `Customer ${String(index)}`,
      status: "paid",
      tags: [],
      amount: index,
      created: new Date(Date.UTC(2026, 9, (index % 28) + 1)),
      mine: false,
    }));
    const { facets } = DataTableFilter.derive(COUNTED, many, DataTableFilter.makeState(COUNTED));
    expect(facets.amount).toEqual({ range: [0, 2999] });
    expect(reads).toEqual({ customer: 0, status: 3000, amount: 3000, created: 0 });
  });

  it("matches a date cell on its calendar day in the field's own zone", () => {
    const state = DataTableFilter.makeState(ZONED, [
      { id: "created", value: { kind: "date", operator: "is", values: ["2026-10-01"] } },
    ]);
    expect(DataTableFilter.derive(ZONED, rows, state).rows.map((row) => row.customer)).toEqual(["Acme"]);
  });
});

// DataTableFilter's canonical filters and facets take core's `parseColumnFilters` and boolean
// matching as their oracle: only the first admitted entry per field stays, and only a boolean
// matches a toggle, so only booleans count toward its facet.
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
    expect(result.state.open).toEqual({
      kind: "add",
      view: null,
      query: "",
      fromEditor: false,
      selectQuery: false,
    });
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
