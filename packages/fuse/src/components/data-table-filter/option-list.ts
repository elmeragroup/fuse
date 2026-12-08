// The rows, order and cap every value list shares: a value submenu, quick search and the chip's
// option editor. These are pure functions the parts call while rendering.

import type {
  FilterKind,
  FilterValue,
} from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";

import type { BooleanFilterField, FilterFieldOfKind, FilterOption } from "./filter-fields";

/**
 * The kinds whose values a list offers. A list commits on each pick, while every other kind edits
 * a draft that settles into one write.
 */
export const LIST_KINDS = ["option", "multiOption", "boolean"] as const;

/** A kind whose values a list offers. */
export type ListKind = (typeof LIST_KINDS)[number];

/** A field whose values a list offers: an option, multi-option or boolean field. */
export type ListField = FilterFieldOfKind<ListKind>;

/**
 * Whether a kind's values come from a list.
 *
 * @param kind - The kind.
 * @returns Whether it is an option, multi-option or boolean kind.
 */
export function isListKind(kind: FilterKind): kind is ListKind {
  const kinds: readonly FilterKind[] = LIST_KINDS;
  return kinds.includes(kind);
}

/**
 * Whether a field's values come from a list. A filter narrows the same way, by its kind.
 *
 * @param field - The field, or its filter.
 * @returns Whether it is an option, multi-option or boolean field.
 */
export function isListField<T extends { readonly kind: FilterKind }>(
  field: T
): field is Extract<T, { readonly kind: ListKind }> {
  return isListKind(field.kind);
}

/** The dictionary's names for a boolean's values, for a field that names none. */
export type BooleanLabels = { readonly yes: string; readonly no: string };

/**
 * A boolean value's name: the field's own label for it, else the dictionary's.
 *
 * @param field - The field's labels, empty for a field that names none.
 * @param value - The value.
 * @param labels - The dictionary's yes and no.
 * @returns The name.
 */
export function booleanLabel(
  field: Pick<BooleanFilterField, "trueLabel" | "falseLabel">,
  value: boolean,
  labels: BooleanLabels
): string {
  return value ? (field.trueLabel ?? labels.yes) : (field.falseLabel ?? labels.no);
}

/** What a list's order reads: its options and, for an option field, its `order`. */
export type ListSource = {
  readonly options: readonly FilterOption[];
  readonly order?: "options" | "count" | undefined;
};

/**
 * The values a list field offers, and their order. A boolean field offers `"true"` and `"false"`
 * in that order, named by its own labels or the dictionary's. A toggle offers only `"true"`, since
 * off is no filter.
 *
 * @param field - The list field.
 * @param labels - The dictionary's yes and no.
 * @returns The list's options and order.
 */
export function listSource(field: ListField, labels: BooleanLabels): ListSource {
  if (field.kind !== "boolean") {
    return field;
  }
  const yes = { value: "true", label: booleanLabel(field, true, labels) };
  return {
    options:
      field.toggle === true ? [yes] : [yes, { value: "false", label: booleanLabel(field, false, labels) }],
  };
}

/**
 * The option values a list field's filter picks. A boolean's value reads as `"true"` or `"false"`.
 *
 * @param field - The list field.
 * @param filter - The field's filter, if any.
 * @returns The picked values, none for a filter of another kind.
 */
export function pickedValues(field: ListField, filter: FilterValue | undefined): readonly string[] {
  if (filter?.kind !== field.kind) {
    return [];
  }
  return filter.kind === "boolean" ? [String(filter.values[0])] : filter.values;
}

/**
 * The most option rows a list renders. An option field may hold thousands of options, and Base
 * UI's menus and comboboxes mount every row they render, so a list shows its first matches and
 * asks for more typing. On a 3,000-option field with the CPU slowed 4x, a keystroke took 28ms at
 * 50 rows, 42ms at 100, 75ms at 200 and 942ms uncapped. 50 rows stay inside a 50ms input budget.
 */
export const OPTION_LIMIT = 50;

/** A list's order while it is open: the values picked when it opened, then the rest. */
export type OptionOrder = {
  readonly pinned: readonly FilterOption[];
  readonly rest: readonly FilterOption[];
};

/**
 * Takes a list's order once, when the list mounts. Picked values come first in config order,
 * then the rest in config order, or by count with the highest first when the field sets
 * `order: "count"`. Equal counts keep config order. A tick never moves a row while the list is
 * open.
 *
 * @param source - The list's options and order, such as an option field.
 * @param picked - The values picked as the list opens.
 * @param counts - The option counts, when known.
 * @returns The order.
 */
export function snapshotOrder(
  source: ListSource,
  picked: readonly string[],
  counts: ReadonlyMap<string, number> | undefined
): OptionOrder {
  const pickedSet = new Set(picked);
  const pinned = source.options.filter((option) => pickedSet.has(option.value));
  const rest = source.options.filter((option) => !pickedSet.has(option.value));
  if (source.order !== "count" || counts === undefined) {
    return { pinned, rest };
  }
  // `toSorted` is stable, so equal counts keep their config order.
  return {
    pinned,
    rest: rest.toSorted((left, right) => (counts.get(right.value) ?? 0) - (counts.get(left.value) ?? 0)),
  };
}

/** Whether an option's label contains a trimmed query. An empty query matches every option. */
function labelMatches(
  option: FilterOption,
  needle: string,
  contains: (text: string, query: string) => boolean
): boolean {
  return needle === "" || contains(option.label, needle);
}

/** The rows a list renders for a query. */
export type OptionMatches = {
  readonly pinned: readonly FilterOption[];
  readonly rest: readonly FilterOption[];
  /** Whether more options match than the list shows, so it shows its "type to narrow" row. */
  readonly more: boolean;
};

/**
 * Walks the order and keeps the first `limit` options whose label contains the query, stopping
 * at the first match past the limit. An empty query matches every option.
 *
 * @param order - The list's order.
 * @param query - The search text.
 * @param contains - The locale's matcher.
 * @param limit - The most rows to keep.
 * @returns The rows to render and whether more match.
 */
export function matchOptions(
  order: OptionOrder,
  query: string,
  contains: (text: string, query: string) => boolean,
  limit: number
): OptionMatches {
  const needle = query.trim();
  const pinned: FilterOption[] = [];
  const rest: FilterOption[] = [];
  let shown = 0;
  for (const [list, into] of [
    [order.pinned, pinned],
    [order.rest, rest],
  ] as const) {
    for (const option of list) {
      if (!labelMatches(option, needle, contains)) {
        continue;
      }
      if (shown === limit) {
        return { pinned, rest, more: true };
      }
      into.push(option);
      shown += 1;
    }
  }
  return { pinned, rest, more: false };
}

/**
 * A list's order against the field's current options, for an action that must reach every option
 * while the list stays open. Options that are still offered keep their place, taken as the list
 * opened, with their current labels. Options offered since then follow the rest in config order,
 * and options the field no longer offers drop out. The rows the list renders keep the order it
 * opened with.
 *
 * @param order - The list's order, taken as it opened.
 * @param options - The field's current options.
 * @returns The order over the current options.
 */
export function currentOrder(order: OptionOrder, options: readonly FilterOption[]): OptionOrder {
  const byValue = new Map(options.map((option) => [option.value, option]));
  const kept = (list: readonly FilterOption[]) =>
    list.flatMap((option) => {
      const current = byValue.get(option.value);
      return current === undefined ? [] : [current];
    });
  const seen = new Set([...order.pinned, ...order.rest].map((option) => option.value));
  return {
    pinned: kept(order.pinned),
    rest: [...kept(order.rest), ...options.filter((option) => !seen.has(option.value))],
  };
}

/**
 * The options a list's Select all adds: every option the query matches that is not picked yet,
 * in the list's order and past the list's row cap. With an empty query that is every option not
 * picked yet. The walk skips a picked value before it matches its label, and it stops at
 * `limit`, so asking whether any is left costs one match on a large field.
 *
 * @param order - The list's order.
 * @param query - The search text.
 * @param contains - The locale's matcher.
 * @param picked - The values picked now.
 * @param limit - The most options to return.
 * @returns The options, at most `limit` of them.
 */
export function unpickedMatches(
  order: OptionOrder,
  query: string,
  contains: (text: string, query: string) => boolean,
  picked: ReadonlySet<string>,
  limit: number
): readonly FilterOption[] {
  const needle = query.trim();
  const found: FilterOption[] = [];
  for (const list of [order.pinned, order.rest]) {
    for (const option of list) {
      if (found.length === limit) {
        return found;
      }
      if (!picked.has(option.value) && labelMatches(option, needle, contains)) {
        found.push(option);
      }
    }
  }
  return found;
}
