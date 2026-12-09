/**
 * Whether a value is an array, typed as a readonly array of unknown items, so a union with a
 * readonly array narrows, where `Array.isArray` narrows only to a mutable one.
 *
 * @param value - The value, such as an untyped cell or event value.
 * @returns Whether the value is an array.
 */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- a guard over an untyped value
export const isList = (value: unknown): value is ReadonlyArray<unknown> => Array.isArray(value);
