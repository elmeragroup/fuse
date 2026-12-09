import * as Predicate from "effect/Predicate";

import type { AnyFilterFacets } from "@elmeragroup/fuse-core/components/data-table-filter/filter-fields";

import type { EngineColumn, EngineFacet, EngineFilter } from "./data-table-engine";
import { fieldOf } from "./filter-fields";
import type { Field, Fields } from "./filter-fields";
import { isList } from "./readonly-array";

/**
 * Reads a row's key, for a field or column whose id names it, as TanStack's `accessorKey` reads
 * `row[key]`: an object's property, an array's index, such as `"0"` of a tuple, an inherited
 * property, such as a getter of a row's class, or a primitive's, such as a string's `length`.
 *
 * @param id - The key.
 * @returns The reader, `undefined` for a row without the key, and for `null` and `undefined`.
 */
export const readKey =
  (id: string) =>
  // oxlint-disable-next-line anti-slop/no-unknown-returns -- a row key's value is untyped here, as a column's is; the cells and filters parse it
  <Row>(row: Row): unknown => {
    if (row === null || row === undefined) return undefined;
    // `Object` wraps a primitive, whose wrapper holds the keys `row[key]` reads, and leaves an
    // object as it is.
    const wrapped: unknown = Object(row);
    return Predicate.hasProperty(wrapped, id) ? wrapped[id] : undefined;
  };

/**
 * How a field's filter reads its column in the engine: its zone, a multi-option field's unique
 * values, and the facets its editor reads, an option, multi-option or boolean field's counts and a
 * number field's range. A text or date field takes none.
 *
 * @template Row - The table's row type.
 * @param field - The field.
 * @param read - How the column reads a row.
 * @returns The engine's filter.
 */
export const engineFilterOf = <Row>(
  field: Field<Row>,
  // oxlint-disable-next-line anti-slop/no-unknown-returns -- a column's value is untyped, as TanStack reads it
  read: (row: Row) => unknown
): EngineFilter<Row> => {
  switch (field.kind) {
    case "date":
      return { match: { timeZone: field.timeZone }, facet: "none" };
    case "number":
      return { match: {}, facet: "range" };
    case "multiOption": {
      const own = field.getUniqueValues;
      return {
        match: {},
        facet: "counts",
        uniqueValues:
          own ??
          ((row) => {
            const cell = read(row);
            return isList(cell) ? cell : [cell];
          }),
      };
    }
    case "option":
    case "boolean":
      return { match: {}, facet: "counts" };
    case "text":
      return { match: {}, facet: "none" };
  }
};

/**
 * The engine columns a fields map adds to a table's: one per field whose id is not one of the
 * table's columns, read as the rule on DataTableFilter's `accessor` says.
 *
 * @template Row - The table's row type.
 * @param fields - The fields, by id.
 * @param columnIds - The ids of the table's own columns.
 * @returns The filter-only columns.
 */
export const filterOnlyColumns = <Row>(
  fields: Fields<Row>,
  columnIds: ReadonlySet<string>
): ReadonlyArray<EngineColumn<Row>> =>
  Object.keys(fields).flatMap((id) => {
    const field = fieldOf(fields, id);
    if (field === undefined || columnIds.has(id)) return [];
    const read = field.accessor ?? readKey(id);
    return [{ id, read, sortable: false, hideable: false, filter: engineFilterOf(field, read) }];
  });

/**
 * Each field's facets by field id, in core's shape: an option, multi-option or boolean field's
 * value counts among the rows every other filter keeps, each value written as its text, and a
 * number field's range. A boolean field counts the rows that hold the boolean `true` or `false`,
 * under `"true"` and `"false"`, since only a boolean matches it. A multi-option field counts each
 * value a row holds. A text or date field has none.
 */
export type Facets = AnyFilterFacets;

/**
 * The engine's facets as plain data, by each field's kind.
 *
 * @template Row - The table's row type.
 * @param facets - The engine's facets.
 * @param fields - The fields, by id.
 * @returns The facets by field id.
 */
export const facetsOf = <Row>(facets: ReadonlyMap<string, EngineFacet>, fields: Fields<Row>): Facets =>
  Object.fromEntries(
    [...facets].flatMap(([id, facet]): ReadonlyArray<readonly [string, Facets[string]]> => {
      const field = fieldOf(fields, id);
      switch (field?.kind) {
        case "boolean":
          return facet.kind === "counts"
            ? [[id, { counts: countsOf(facet.counts, [true, false]) }] as const]
            : [];
        case "option":
        case "multiOption":
          return facet.kind === "counts"
            ? [[id, { counts: countsOf(facet.counts, undefined) }] as const]
            : [];
        case "number":
          return facet.kind === "range" && facet.range !== undefined
            ? [[id, { range: facet.range }] as const]
            : [];
        case "text":
        case "date":
        case undefined:
          return [];
      }
    })
  );

/**
 * Counts by each value's text: of `only`'s values, each present only when a row holds it, or of
 * every string value.
 */
const countsOf = (
  counts: ReadonlyMap<unknown, number>,
  only: ReadonlyArray<boolean> | undefined
): Readonly<Record<string, number>> =>
  Object.fromEntries(
    only === undefined
      ? [...counts].flatMap(([value, count]) => (Predicate.isString(value) ? [[value, count] as const] : []))
      : only.flatMap((value) => {
          const count = counts.get(value);
          return count === undefined ? [] : [[String(value), count] as const];
        })
  );
