// React Fuse's field config: core's field types with a React node as each icon. Core keeps the
// config free of React, so Fuse for Effect UI reads the same fields with its own icon type.

import type { ReactNode } from "react";

import type * as Fields from "@elmeragroup/fuse-core/components/data-table-filter/filter-fields";

export { firstOperator, optionsOf } from "@elmeragroup/fuse-core/components/data-table-filter/filter-fields";
export type {
  AnyFilterFacets,
  FilterFacets,
} from "@elmeragroup/fuse-core/components/data-table-filter/filter-fields";

/**
 * One value an option field offers.
 *
 * @template V - The option's stored value.
 */
export type FilterOption<V extends string = string> = Fields.FilterOption<V, ReactNode>;

/**
 * A field whose cell holds one value from a known set, such as a status.
 *
 * @template V - The option values.
 */
export type OptionFilterField<V extends string = string> = Fields.OptionFilterField<V, ReactNode>;

/**
 * A field whose cell holds an array of values from a known set, such as tags.
 *
 * @template V - The option values.
 */
export type MultiOptionFilterField<V extends string = string> = Fields.MultiOptionFilterField<V, ReactNode>;

/** A field whose cell holds free text, matched case- and accent-insensitively. */
export type TextFilterField = Fields.TextFilterField<ReactNode>;

/** A field whose cell holds a number. */
export type NumberFilterField = Fields.NumberFilterField<ReactNode>;

/** A field whose cell holds a `Date` or an ISO calendar date, compared as a calendar day. */
export type DateFilterField = Fields.DateFilterField<ReactNode>;

/** A field whose cell holds `true` or `false`. A missing cell is neither. */
export type BooleanFilterField = Fields.BooleanFilterField<ReactNode>;

/** Any field. */
export type FilterField = Fields.FilterField<ReactNode>;

/**
 * The field of one kind.
 *
 * @template K - The kind.
 */
export type FilterFieldOfKind<K extends Fields.FilterField<unknown>["kind"]> = Fields.FilterFieldOfKind<
  K,
  ReactNode
>;

/**
 * A fields map for a row type. A key that is a row key takes only the fields its cell type
 * admits. Any other key, such as an accessor function column's id, takes any field.
 *
 * @template TRow - The table's row type.
 */
export type FilterFields<TRow> = Fields.FilterFields<TRow, ReactNode>;

/** Any fields map, as the Root reads it. */
export type FilterFieldMap = Fields.FilterFieldMap<ReactNode>;

/**
 * Pins a fields map to a row type. An option's values must be the column's values, and a kind
 * must fit the column's type. Pass the row type once, as with `createColumnHelper<TRow>()`, and
 * TypeScript infers the map's literal type.
 *
 * @template TRow - The table's row type.
 * @returns A function that returns the map it receives, typed as written.
 */
export function defineFilterFields<TRow>(): <const TFields extends FilterFields<TRow>>(
  fields: TFields
) => TFields {
  return (fields) => fields;
}
