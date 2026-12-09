// The field config is a plain object per filterable column, keyed by column id, discriminated by `kind`
// and checked against the row type. It is serializable apart from icons, so a server module can define
// the map and pass it to the client Root. Each renderer names its own icon type, `TIcon`: a React node
// in React Fuse, an Effect UI view in Fuse for Effect UI.

import type { DatePresetKey } from "./date-presets";
import type { FilterKind, FilterOperator } from "./filter-model";
import { allowedOperators } from "./filter-model";

type FieldBase<TIcon> = {
  /** The field's name, used as the chip's subject, the menu row and the editor's title. */
  readonly label: string;
  /** The field's icon, shown at 16px beside the label and hidden from assistive technology. */
  readonly icon?: TIcon;
};

/**
 * One value an option field offers.
 *
 * @template V - The option's stored value.
 * @template TIcon - The renderer's icon type.
 */
export type FilterOption<V extends string, TIcon> = {
  /** The value the filter stores and the cell holds. */
  readonly value: V;
  /** The value's name in lists and summaries. */
  readonly label: string;
  /** The value's icon, shown at 16px before the label and hidden from assistive technology. */
  readonly icon?: TIcon;
};

/**
 * A field whose cell holds one value from a known set, such as a status.
 *
 * @template V - The option values.
 * @template TIcon - The renderer's icon type.
 */
export type OptionFilterField<V extends string, TIcon> = FieldBase<TIcon> & {
  readonly kind: "option";
  /** The field's options, any number of them. A list shows its first 50 matches and asks for more typing. */
  readonly options: readonly FilterOption<V, TIcon>[];
  /**
   * A subset of the option operators, in menu order. Defaults to all of them. A listed
   * multi-value operator also allows its one-value sibling, so `["isAnyOf"]` starts a filter at
   * `is`. Without a multi-value operator, as in `["is", "isNot"]`, the field is single-select. A
   * second pick replaces the first.
   */
  readonly operators?: readonly FilterOperator<"option">[];
  /** The list order: `"options"` for config order, the default, or `"count"` with the highest count first. */
  readonly order?: "options" | "count";
};

/**
 * A field whose cell holds an array of values from a known set, such as tags.
 *
 * @template V - The option values.
 * @template TIcon - The renderer's icon type.
 */
export type MultiOptionFilterField<V extends string, TIcon> = Omit<
  OptionFilterField<V, TIcon>,
  "kind" | "operators"
> & {
  readonly kind: "multiOption";
  /**
   * A subset of the multi-option operators, in menu order. Defaults to all of them. A listed
   * multi-value operator also allows its one-value sibling, and without one the field is
   * single-select, as for an option field.
   */
  readonly operators?: readonly FilterOperator<"multiOption">[];
};

/**
 * A field whose cell holds free text, matched case- and accent-insensitively.
 *
 * @template TIcon - The renderer's icon type.
 */
export type TextFilterField<TIcon> = FieldBase<TIcon> & {
  readonly kind: "text";
  /** The text editor's placeholder. Defaults to the dictionary's. */
  readonly placeholder?: string;
  /**
   * A subset of the text operators, in menu order. Defaults to `contains` and `doesNotContain`.
   * List `startsWith` or `doesNotStartWith` to offer them.
   */
  readonly operators?: readonly FilterOperator<"text">[];
};

/**
 * A field whose cell holds a number.
 *
 * @template TIcon - The renderer's icon type.
 */
export type NumberFilterField<TIcon> = FieldBase<TIcon> & {
  readonly kind: "number";
  /** The number format for the editor, the chip's summary and the slider's value text. */
  readonly format?: Intl.NumberFormatOptions;
  /** The slider's lower bound when no facet range is known. The filter uses it only together with `max`. */
  readonly min?: number;
  /** The slider's upper bound when no facet range is known. The filter uses it only together with `min`. */
  readonly max?: number;
  /** The slider's and the number fields' step. Defaults to 1. */
  readonly step?: number;
  /** A subset of the number operators, in menu order. Defaults to all of them. */
  readonly operators?: readonly FilterOperator<"number">[];
};

/**
 * A field whose cell holds a `Date` or an ISO calendar date, compared as a calendar day.
 *
 * @template TIcon - The renderer's icon type.
 */
export type DateFilterField<TIcon> = FieldBase<TIcon> & {
  readonly kind: "date";
  /**
   * A subset of the date operators, in menu order. Defaults to all of them. The presets write
   * `isBetween`. Without it, a one-day preset writes `is`, and the editor leaves other presets out.
   */
  readonly operators?: readonly FilterOperator<"date">[];
  /**
   * The presets the editor offers, in this order. Defaults to Today, Last 7 days, Last 30 days,
   * This month and This year. An empty list shows none. A period preset covers the whole period.
   */
  readonly presets?: readonly DatePresetKey[];
};

/**
 * A field whose cell holds `true` or `false`. A missing cell is neither.
 *
 * @template TIcon - The renderer's icon type.
 */
export type BooleanFilterField<TIcon> = FieldBase<TIcon> & {
  readonly kind: "boolean";
  /** `true`'s name in its list and on the chip. Defaults to the dictionary's "Yes". */
  readonly trueLabel?: string;
  /** `false`'s name. Defaults to "No". */
  readonly falseLabel?: string;
  /**
   * Whether the field is a scope that is on or off, such as "My orders". Its add-menu row ticks the
   * filter on and off, its chip is its name and Remove, and it admits only `is` `true`. Off means
   * no filter. In server mode its id need not be a column, since the server gives it meaning.
   */
  readonly toggle?: boolean;
  /** `is`, the default, and `isNot`, which a missing cell passes. A toggle allows `is` only. */
  readonly operators?: readonly FilterOperator<"boolean">[];
};

/**
 * Any field.
 *
 * @template TIcon - The renderer's icon type.
 */
export type FilterField<TIcon> =
  | OptionFilterField<string, TIcon>
  | MultiOptionFilterField<string, TIcon>
  | TextFilterField<TIcon>
  | NumberFilterField<TIcon>
  | DateFilterField<TIcon>
  | BooleanFilterField<TIcon>;

/**
 * The field of one kind.
 *
 * @template K - The kind.
 * @template TIcon - The renderer's icon type.
 */
export type FilterFieldOfKind<K extends FilterKind, TIcon> = Extract<
  FilterField<TIcon>,
  { readonly kind: K }
>;

/** The fields a cell type admits. An ISO date string may be a date field. */
type FieldFor<V, TIcon> = [NonNullable<V>] extends [boolean]
  ? BooleanFilterField<TIcon>
  : [NonNullable<V>] extends [Date]
    ? DateFilterField<TIcon>
    : [NonNullable<V>] extends [number]
      ? NumberFilterField<TIcon>
      : [NonNullable<V>] extends [readonly (infer E extends string)[]]
        ? MultiOptionFilterField<E, TIcon>
        : [NonNullable<V>] extends [string]
          ? string extends NonNullable<V>
            ? TextFilterField<TIcon> | OptionFilterField<string, TIcon> | DateFilterField<TIcon>
            : OptionFilterField<NonNullable<V>, TIcon> | TextFilterField<TIcon>
          : FilterField<TIcon>;

/**
 * A fields map for a row type. A key that is a row key takes only the fields its cell type
 * admits. Any other key, such as an accessor function column's id, takes any field.
 *
 * @template TRow - The table's row type.
 * @template TIcon - The renderer's icon type.
 */
export type FilterFields<TRow, TIcon> = {
  readonly [K in keyof TRow & string]?: FieldFor<TRow[K], TIcon>;
} & {
  readonly [columnId: string]: FilterField<TIcon>;
};

/**
 * Any fields map, as the Root reads it.
 *
 * @template TIcon - The renderer's icon type.
 */
export type FilterFieldMap<TIcon> = { readonly [columnId: string]: FilterField<TIcon> };

/**
 * The facet a field takes. It distributes over a union, so a map typed as `FilterFieldMap`, whose
 * every entry is any field, takes the facet of any kind.
 */
type FacetFor<TField> = TField extends { readonly kind: "option" | "multiOption" | "boolean" }
  ? { readonly counts: Readonly<Record<string, number>> }
  : TField extends { readonly kind: "number" }
    ? { readonly range: readonly [number, number] }
    : never;

/**
 * Server truth per field: counts for option and boolean fields, keyed `"true"` and `"false"` for a
 * boolean, and a range for number fields. An absent entry means unknown, and a list then shows no
 * counts and the number editor no slider.
 *
 * @template TFields - The fields map.
 */
export type FilterFacets<TFields> = { readonly [K in keyof TFields]?: FacetFor<TFields[K]> };

/** The facets shape the Root reads at runtime. */
export type AnyFilterFacets = {
  readonly [columnId: string]:
    | { readonly counts?: Readonly<Record<string, number>>; readonly range?: readonly [number, number] }
    | undefined;
};

/**
 * The operator a new filter starts with: the field's first allowed operator, else the kind's
 * default for one value, or `isBetween` for a number or date.
 *
 * @param field - The field.
 * @returns The operator.
 */
export function firstOperator(field: FilterField<unknown>): FilterOperator {
  const [first] = field.operators === undefined ? [] : allowedOperators(field);
  if (first !== undefined) {
    return first;
  }
  switch (field.kind) {
    case "option":
    case "boolean":
      return "is";
    case "multiOption":
      return "includes";
    case "text":
      return "contains";
    case "number":
    case "date":
      return "isBetween";
  }
}

/**
 * The options of an option field, or none for other kinds.
 *
 * @template TIcon - The renderer's icon type.
 * @param field - The field.
 * @returns Its options.
 */
export function optionsOf<TIcon>(field: FilterField<TIcon>): readonly FilterOption<string, TIcon>[] {
  return field.kind === "option" || field.kind === "multiOption" ? field.options : [];
}
