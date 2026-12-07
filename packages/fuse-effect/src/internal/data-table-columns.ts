import * as Predicate from "effect/Predicate";

import type { AnyFilterFacets } from "@elmeragroup/fuse-core/components/data-table-filter/filter-fields";

import type { EngineColumn } from "./data-table-engine";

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

/** What a filter field tells the engine about itself: how it reads a row. */
type FieldReader<Row> = {
  // oxlint-disable-next-line anti-slop/no-unknown-returns -- a field reads an untyped cell, which core's filter matching parses
  readonly accessor?: ((row: Row) => unknown) | undefined;
};

/**
 * The engine columns a fields map adds to a table's: one per field whose id is not one of the
 * table's columns, read as the rule on DataTableFilter's `ToggleField.accessor` says.
 *
 * @param fields - The fields, by id.
 * @param columnIds - The ids of the table's own columns.
 * @returns The filter-only columns.
 */
export const filterOnlyColumns = <Row>(
  fields: { readonly [fieldId: string]: FieldReader<Row> },
  columnIds: ReadonlySet<string>
): ReadonlyArray<EngineColumn<Row>> =>
  Object.entries(fields).flatMap(([id, field]) =>
    columnIds.has(id)
      ? []
      : [{ id, read: field.accessor ?? readKey(id), sortable: false, hideable: false, filter: {} }]
  );

/**
 * Each field's facets by field id, in core's shape: value counts among the rows every other filter
 * keeps, each value written as its text, or a number field's range. A toggle field counts the rows
 * that hold the boolean `true` or `false`, under `"true"` and `"false"`, and no other value, since
 * only a boolean matches it. This release fills toggle counts only.
 */
export type Facets = AnyFilterFacets;

/**
 * The engine's facets as plain data, for this release's toggle fields: the counts of the boolean
 * values, each present only when a row holds it.
 *
 * @param facets - The engine's facets.
 * @returns The facets by field id.
 */
export const facetsOf = (facets: ReadonlyMap<string, ReadonlyMap<unknown, number>>): Facets =>
  Object.fromEntries(
    [...facets].map(([id, counts]) => [
      id,
      {
        counts: Object.fromEntries(
          [true, false].flatMap((value) => {
            const count = counts.get(value);
            return count === undefined ? [] : [[String(value), count] as const];
          })
        ),
      },
    ])
  );
