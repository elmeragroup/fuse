import { isOperatorOf } from "./filter-model";
import type { FilterKind } from "./filter-model";
import { enUS } from "./intl/en-US";
import type { DataTableFilterStringKey } from "./intl/index";

/**
 * Whether `key` is a row of the filter's dictionary. Every locale has the en-US rows, which the
 * dictionary's unit test checks.
 *
 * @param key - The key.
 * @returns `true` for a row.
 */
const isRow = (key: string): key is DataTableFilterStringKey => Object.hasOwn(enUS, key);

/**
 * The dictionary row that names `operator` on a filter of `kind`.
 *
 * @param kind - The filter's kind.
 * @param operator - The operator.
 * @returns The row, or `undefined` for an operator the kind does not have.
 */
export const operatorKey = (kind: FilterKind, operator: string): DataTableFilterStringKey | undefined => {
  const key = `${kind}.${operator}`;
  return isOperatorOf(kind, operator) && isRow(key) ? key : undefined;
};
