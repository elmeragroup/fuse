/**
 * DataTableFilter's field config for Effect UI: core's fields with an Effect UI view as each icon,
 * and what a field needs to read and match rows on the client.
 */
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import type * as Core from "@elmeragroup/fuse-core/components/data-table-filter/filter-fields";

/**
 * An icon in a field's menu row, chip and editor title, or an option's row and chip: a view that
 * draws for any message, such as `User` from `@elmeragroup/fuse-effect/icons`.
 */
export type FilterIcon = <M>(h: Html.H<M>) => View.Input<M>;

/**
 * How a field reads a row.
 *
 * @template Row - The table's row type.
 */
type Reads<Row> = {
  /**
   * How the field reads a row. Composed with a DataTable that has a column of the field's id, the
   * field reads that column, as the column's own `accessor` or key. Otherwise it reads through this,
   * else `row[id]`, as TanStack's `accessorKey` does. That key may be an array's index, such as
   * `"1"` of a tuple, or an inherited property, such as a getter of the row's class. A server field
   * needs none.
   */
  // oxlint-disable-next-line anti-slop/no-unknown-returns -- a field reads an untyped cell, which core's filter matching parses
  readonly accessor?: ((row: Row) => unknown) | undefined;
};

/**
 * One value an option field offers.
 *
 * @template V - The option's stored value.
 */
export type FilterOption<V extends string = string> = Core.FilterOption<V, FilterIcon>;

/**
 * A field whose cell holds one value from a known set, such as a status.
 *
 * @template Row - The table's row type.
 */
export type OptionField<Row> = Core.OptionFilterField<string, FilterIcon> & Reads<Row>;

/**
 * A field whose cell holds an array of values from a known set, such as tags.
 *
 * @template Row - The table's row type.
 */
export type MultiOptionField<Row> = Core.MultiOptionFilterField<string, FilterIcon> &
  Reads<Row> & {
    /**
     * The values a row counts toward in the field's facets. The cell's items when it is an array,
     * else the cell itself, when left out.
     */
    readonly getUniqueValues?: ((row: Row) => ReadonlyArray<string>) | undefined;
  };

/**
 * A field whose cell holds free text, matched case- and accent-insensitively.
 *
 * @template Row - The table's row type.
 */
export type TextField<Row> = Core.TextFilterField<FilterIcon> & Reads<Row>;

/**
 * A field whose cell holds a number.
 *
 * @template Row - The table's row type.
 */
export type NumberField<Row> = Core.NumberFilterField<FilterIcon> & Reads<Row>;

/**
 * A field whose cell holds a `Date` or an ISO calendar date, compared as a calendar day.
 *
 * @template Row - The table's row type.
 */
export type DateField<Row> = Core.DateFilterField<FilterIcon> &
  Reads<Row> & {
    /**
     * The zone a `Date` cell's calendar day, the presets and the editor's today are read in. The
     * runtime zone when left out. Give the server's zone, so the matches and the presets agree.
     */
    readonly timeZone?: string | undefined;
  };

/**
 * A field whose cell holds `true` or `false`. With `toggle: true` it is a scope such as "My orders"
 * that is on or off: its menu row ticks the filter on and off, its chip is its name and Remove, and
 * it admits only `is` `true`.
 *
 * @template Row - The table's row type.
 */
export type BooleanField<Row> = Core.BooleanFilterField<FilterIcon> & Reads<Row>;

/**
 * A boolean toggle field, the field of `BooleanField` with `toggle: true`.
 *
 * @template Row - The table's row type.
 */
export type ToggleField<Row> = BooleanField<Row> & { readonly toggle: true };

/**
 * One filter field.
 *
 * @template Row - The table's row type.
 */
export type Field<Row> =
  | OptionField<Row>
  | MultiOptionField<Row>
  | TextField<Row>
  | NumberField<Row>
  | DateField<Row>
  | BooleanField<Row>;

/**
 * A fields map, by field id: the column id or row key it filters. A key that is a row key takes only
 * the kinds its cell type admits, as React Fuse's `defineFilterFields` checks. Any other key, such as
 * a computed column's id, takes any field. A tuple or array row's index keys take any field, since
 * the check would read the array's methods as keys too.
 *
 * @template Row - The table's row type.
 */
export type Fields<Row> = (Row extends ReadonlyArray<unknown>
  ? unknown
  : Core.FilterFields<Row, FilterIcon>) & {
  readonly [fieldId: string]: Field<Row>;
};

/**
 * Pins a fields map to a row type. Pass the row type once, and TypeScript keeps the map's literal
 * type.
 *
 * @template Row - The table's row type.
 * @returns A function that returns the map it receives.
 */
export const fields =
  <Row>() =>
  <const F extends Fields<Row>>(map: F): F =>
    map;

/**
 * The field of an id, when the map owns one. An id such as `"toString"` names no field, though the
 * map inherits a member of that name.
 *
 * @template Row - The table's row type.
 * @param map - The fields.
 * @param id - The field id.
 * @returns The field, or `undefined`.
 */
export const fieldOf = <Row>(map: Fields<Row>, id: string): Field<Row> | undefined =>
  Object.hasOwn(map, id) ? map[id] : undefined;
