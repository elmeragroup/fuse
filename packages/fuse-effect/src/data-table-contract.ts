/** Effect schemas for a table's server requests and responses. */
import * as Schema from "effect/Schema";

import type { FilterFacets } from "@elmeragroup/fuse-core/components/data-table-filter/filter-fields";
import { fieldAdmits, isFilterValue } from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
import type {
  DataTableFilterState,
  FilterKind,
  FilterOperator,
  OperatorPolicy,
  FilterValue as CoreFilterValue,
} from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
import type { PaginationTotal } from "@elmeragroup/fuse-core/components/data-table/data-table-pagination-status";

import { PageSize } from "./internal/data-table-pages";

type Options<K extends FilterKind> = K extends "option" | "multiOption"
  ? { readonly options: NonNullable<OperatorPolicy["options"]> }
  : K extends "boolean"
    ? Pick<OperatorPolicy, "toggle">
    : unknown;

type Field = {
  [K in FilterKind]: {
    readonly kind: K;
    readonly operators?: ReadonlyArray<FilterOperator<K>>;
  } & Options<K>;
}[FilterKind];

type Fields = Readonly<Record<string, Field>>;

/** The requested page, ordered sort columns and applied filters that `makeQuery` accepts. */
export type Query = {
  readonly pagination: { readonly pageIndex: number; readonly pageSize: number };
  readonly sorting: ReadonlyArray<{ readonly id: string; readonly desc: boolean }>;
  readonly filters: DataTableFilterState;
};

/**
 * One page of rows with its total and the facets the server supplied.
 *
 * @template A - A row on the decoded or encoded side of the schema.
 * @template F - The fields that determine each facet type.
 */
export type Page<A, F extends Fields> = {
  readonly data: ReadonlyArray<A>;
  readonly total: PaginationTotal;
  readonly facets?: FilterFacets<F>;
};

// Struct drops extra keys before its checks run. Keep them through the property
// check so the same schema rejects them on decode and encode, including in unions.
const closed = <const F extends Schema.Struct.Fields>(fields: F) =>
  Schema.StructWithRest(Schema.Struct(fields), [Schema.Record(Schema.String, Schema.Unknown)]).check(
    Schema.isPropertyNames(Schema.Literals(Object.keys(fields)))
  );

const value = <K extends FilterKind, const O extends ReadonlyArray<FilterOperator<K>>, V extends Schema.Top>(
  kind: K,
  operators: O,
  values: V
) => closed({ kind: Schema.Literal(kind), operator: Schema.Literals(operators), values });

const oneString = Schema.Tuple([Schema.String]);
const manyStrings = Schema.TupleWithRest(Schema.Tuple([Schema.String, Schema.String]), [Schema.String]);
const range = Schema.Tuple([Schema.Finite, Schema.Finite]);

// Keep the tuples visible to JSON Schema. Core checks the calendar, range order,
// distinct options and nonblank text, then the field decides which values it admits.
const FilterValue: Schema.Codec<CoreFilterValue> = Schema.Union([
  value("option", ["is", "isNot"], oneString),
  value("option", ["isAnyOf", "isNoneOf"], manyStrings),
  value("multiOption", ["includes", "excludes"], oneString),
  value("multiOption", ["includesAnyOf", "includesAllOf", "excludesAnyOf", "excludesAllOf"], manyStrings),
  value("text", ["contains", "doesNotContain", "startsWith", "doesNotStartWith"], oneString),
  value(
    "number",
    ["is", "isNot", "isGreaterThan", "isGreaterThanOrEqual", "isLessThan", "isLessThanOrEqual"],
    Schema.Tuple([Schema.Finite])
  ),
  value("number", ["isBetween", "isNotBetween"], range),
  value("date", ["is", "isNot", "isBefore", "isOnOrAfter", "isAfter", "isOnOrBefore"], oneString),
  value("date", ["isBetween", "isNotBetween"], Schema.Tuple([Schema.String, Schema.String])),
  value("boolean", ["is", "isNot"], Schema.Tuple([Schema.Boolean])),
]).check(Schema.makeFilter(isFilterValue, { expected: "a valid Fuse filter value" }));

const distinctIds = Schema.makeFilter<ReadonlyArray<{ readonly id: string }>>(
  (entries) => new Set(entries.map((entry) => entry.id)).size === entries.length,
  { expected: "one entry per id" }
);

/**
 * The schema for a server query. Pass the requested state's `pagination` and `sorting`
 * and the filter state's applied `filters`. Keep drafts and other view state in the host.
 *
 * @param options - The sortable ids, filter fields and largest allowed page size. Use a positive
 * safe integer for `maxPageSize`. An invalid limit rejects every request.
 * @returns A schema that rejects the whole request when any entry fails.
 */
export const makeQuery = ({
  sortIds,
  fields,
  maxPageSize,
}: {
  readonly sortIds: ReadonlyArray<string>;
  readonly fields: Fields;
  readonly maxPageSize: number;
}): Schema.Codec<Query> => {
  const limit = Number.isSafeInteger(maxPageSize) ? maxPageSize : 0;
  const sort = closed({ id: Schema.Literals(sortIds), desc: Schema.Boolean });
  const filter = closed({ id: Schema.Literals(Object.keys(fields)), value: FilterValue }).check(
    Schema.makeFilter(
      ({ id, value }) => {
        const field = fields[id];
        return field !== undefined && fieldAdmits(field, value);
      },
      { expected: "a filter the field admits" }
    )
  );
  return closed({
    pagination: closed({
      pageIndex: Schema.Natural,
      pageSize: PageSize.check(Schema.isLessThanOrEqualTo(limit)),
    }),
    sorting: Schema.Array(sort).check(distinctIds),
    filters: Schema.Array(filter).check(distinctIds),
  });
};

const Total = Schema.Union([
  closed({ kind: Schema.Literal("known"), pageCount: Schema.Natural }),
  closed({ kind: Schema.Literal("unknown"), hasMore: Schema.Boolean }),
]);

const Facet = Schema.Union([
  closed({ counts: Schema.Record(Schema.String, Schema.Natural) }),
  closed({
    range: range.check(Schema.makeFilter(([low, high]) => low <= high, { expected: "an ordered range" })),
  }),
]);

const admitsFacet = (field: OperatorPolicy, facet: typeof Facet.Type): boolean => {
  if ("range" in facet) return field.kind === "number";
  const keys = Object.keys(facet.counts);
  switch (field.kind) {
    case "boolean":
      return keys.every((key) => key === "true" || key === "false");
    case "option":
    case "multiOption": {
      const known = new Set(field.options?.map((option) => option.value));
      return keys.every((key) => known.has(key));
    }
    default:
      return false;
  }
};

/**
 * The schema for one server page. Supply a known page count, including zero, or an unknown
 * total with `hasMore`. Omit unknown facets. Count each field with its own filter excluded.
 *
 * @template Row - The host's row schema.
 * @template F - The fields that determine each facet type.
 * @param options - The row schema and the fields that can have facets.
 * @returns A page schema that preserves the row's encoding and decoding.
 */
export const makePage = <Row extends Schema.Top, const F extends Fields>({
  row,
  fields,
}: {
  readonly row: Row;
  readonly fields: F;
}): Schema.Codec<
  Page<Row["Type"], F>,
  Page<Row["Encoded"], F>,
  Row["DecodingServices"],
  Row["EncodingServices"]
> => {
  const facets = Schema.Record(Schema.String, Facet).pipe(
    Schema.refine(
      (entries): entries is typeof entries & FilterFacets<F> =>
        Object.entries(entries).every(([id, facet]) => {
          const field = Object.hasOwn(fields, id) ? fields[id] : undefined;
          return field !== undefined && admitsFacet(field, facet);
        }),
      { expected: "counts or a range for each supplied field" }
    )
  );
  return closed({ data: Schema.Array(row), total: Total, facets: Schema.optionalKey(Schema.toType(facets)) });
};
