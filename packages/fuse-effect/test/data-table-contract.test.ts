import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { describe, expect, it } from "vitest";

import { OPERATORS } from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";

import { makePage, makeQuery } from "../src/data-table-contract";

const fields = {
  status: { kind: "option", options: [{ value: "paid" }, { value: "open" }], operators: ["isAnyOf"] },
  tags: { kind: "multiOption", options: [{ value: "rush" }, { value: "gift" }] },
  name: { kind: "text" },
  amount: { kind: "number" },
  placed: { kind: "date" },
  large: { kind: "boolean", toggle: true },
} as const;
const policy = { sortIds: ["amount", "customerName"], fields, maxPageSize: 50 };
const Query = makeQuery(policy);
const pagination = { pageIndex: 2, pageSize: 50 };
const sort = { id: "customerName", desc: false };
const paid = { id: "status", value: { kind: "option", operator: "is", values: ["paid"] } };
const query = { pagination, sorting: [sort], filters: [paid] };

describe("server table requests", () => {
  it("accepts all six kinds, including a singular option under a plural operator and a computed toggle", () => {
    const request = {
      pagination,
      sorting: [sort, { id: "amount", desc: true }],
      filters: [
        paid,
        { id: "tags", value: { kind: "multiOption", operator: "includesAllOf", values: ["rush", "gift"] } },
        { id: "name", value: { kind: "text", operator: "contains", values: ["Ada"] } },
        { id: "amount", value: { kind: "number", operator: "isBetween", values: [10, 50] } },
        { id: "placed", value: { kind: "date", operator: "isBefore", values: ["2024-02-29"] } },
        { id: "large", value: { kind: "boolean", operator: "is", values: [true] } },
      ],
    };
    expect(Schema.decodeUnknownSync(Query)(request)).toEqual(request);
  });

  it.each([
    { ...query, draft: null },
    { ...query, pagination: { ...pagination, cursor: "" } },
    { ...query, sorting: [{ ...sort, label: "Name" }] },
    { ...query, filters: [{ ...paid, label: "Paid" }] },
    { ...query, filters: [{ ...paid, value: { ...paid.value, label: "Paid" } }] },
    { ...query, pagination: { ...pagination, pageIndex: -1 } },
    { ...query, pagination: { ...pagination, pageIndex: 2 ** 53 } },
    { ...query, pagination: { ...pagination, pageSize: 0 } },
    { ...query, pagination: { ...pagination, pageSize: 1.5 } },
    { ...query, pagination: { ...pagination, pageSize: 51 } },
    { ...query, sorting: [{ id: "status", desc: true }] },
    { ...query, sorting: [sort, { ...sort, desc: true }] },
    { ...query, filters: [paid, paid] },
    { ...query, filters: [paid, { ...paid, id: "constructor" }] },
  ])("rejects an invalid request in full, on decode and encode, %#", (request) => {
    expect(Schema.decodeUnknownOption(Query)(request)).toEqual(Option.none());
    expect(Schema.encodeUnknownOption(Query)(request)).toEqual(Option.none());
  });

  it.each([
    ["status", "option", "is", ["missing"]],
    ["status", "option", "isNot", ["paid"]],
    ["status", "option", "isAnyOf", ["paid", "paid"]],
    ["tags", "multiOption", "includesAnyOf", ["rush"]],
    ["name", "text", "contains", ["   "]],
    ["name", "text", "startsWith", ["Ada"]],
    ["name", "option", "is", ["paid"]],
    ["amount", "number", "is", [Infinity]],
    ["amount", "number", "isBetween", [3, 2]],
    ["placed", "date", "is", ["2025-02-29"]],
    ["large", "boolean", "is", [false]],
    ["large", "boolean", "isNot", [true]],
  ])("rejects %s with %s %s %j", (id, kind, operator, values) => {
    const filters = [{ id, value: { kind, operator, values } }];
    expect(Schema.decodeUnknownOption(Query)({ ...query, filters })).toEqual(Option.none());
  });

  it("fails closed for an invalid page limit", () => {
    const invalid = makeQuery({ ...policy, maxPageSize: Infinity });
    expect(Schema.decodeUnknownOption(invalid)(query)).toEqual(Option.none());
  });

  // Unit under test: the generated JSON Schema. Oracle: core's full operator table,
  // including opt-in operators and the arity of each operator's values.
  it("describes every filter operator and its tuple in the wire schema", () => {
    const literals = Schema.Struct({ enum: Schema.Array(Schema.String) });
    const branch = Schema.Struct({
      properties: Schema.Struct({
        kind: literals,
        operator: literals,
        values: Schema.Struct({
          type: Schema.Literal("array"),
          minItems: Schema.Natural,
          maxItems: Schema.optionalKey(Schema.Natural),
        }),
      }),
    });
    const filter = Schema.Struct({
      properties: Schema.Struct({ value: Schema.Struct({ anyOf: Schema.Array(branch) }) }),
    });
    const document = Schema.Struct({
      properties: Schema.Struct({ filters: Schema.Struct({ items: filter }) }),
    });
    const { properties } = Schema.decodeUnknownSync(document)(Schema.toJsonSchemaDocument(Query).schema);
    const variants = properties.filters.items.properties.value.anyOf;
    for (const [kind, operators] of Object.entries(OPERATORS)) {
      for (const [operator, { target }] of Object.entries(operators)) {
        const variant = variants.find(
          ({ properties }) =>
            properties.kind.enum.includes(kind) && properties.operator.enum.includes(operator)
        );
        expect(variant?.properties.values.minItems, operator).toBe(target === "single" ? 1 : 2);
        expect(variant?.properties.values.maxItems, operator).toBe(
          target === "multiple" ? undefined : target === "single" ? 1 : 2
        );
      }
    }
  });
});

const Page = makePage({ row: Schema.Struct({ amount: Schema.FiniteFromString }), fields });
const empty = { data: [], total: { kind: "known", pageCount: 0 } };

describe("server table pages", () => {
  it("preserves zero pages and absent facets", () => {
    expect(Schema.decodeUnknownSync(Page)(empty)).toEqual(empty);
  });

  it("decodes and encodes rows with a cursor total and partial facets", () => {
    const wire = {
      data: [{ amount: "42" }],
      total: { kind: "unknown", hasMore: true },
      facets: {
        status: { counts: { paid: 0 } },
        tags: { counts: { rush: 2 } },
        large: { counts: { true: 1, false: 2 } },
        amount: { range: [0, 42] },
      },
    };
    const page = Schema.decodeUnknownSync(Page)(wire);
    expect(page.data).toEqual([{ amount: 42 }]);
    expect(Schema.encodeSync(Page)(page)).toEqual(wire);
  });

  it.each<object>([
    { ...empty, total: { kind: "known", pageCount: -1 } },
    { ...empty, total: { kind: "unknown", hasMore: true, pageCount: 1 } },
    { ...empty, total: { kind: "unknown" } },
    { ...empty, facets: { constructor: { counts: {} } } },
    { ...empty, facets: { name: { counts: {} } } },
    { ...empty, facets: { large: { counts: { yes: 1 } } } },
    { ...empty, facets: { status: { counts: { canceled: 1 } } } },
    { ...empty, facets: { tags: { counts: { rush: 1.5 } } } },
    { ...empty, facets: { status: { counts: { paid: -1 } } } },
    { ...empty, facets: { status: { range: [1, 2] } } },
    { ...empty, facets: { amount: { range: [1, 2], counts: {} } } },
    { ...empty, facets: { amount: { range: [2, 1] } } },
    { ...empty, facets: { amount: { range: [0, Infinity] } } },
  ])("rejects an invalid total or facet %#", (page) => {
    expect(Schema.decodeUnknownOption(Page)(page)).toEqual(Option.none());
  });
});
