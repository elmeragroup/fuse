/**
 * How Fuse derives a toast's priority from its status, for every renderer's toast helpers. A `high`
 * toast is an `alertdialog` that screen readers announce at once; a `low` one is announced politely.
 */

/** A toast's priority. */
export type ToastPriority = "low" | "high";

/** The fields the priority rule reads: the toast's status and its own priority. */
type Prioritized = {
  readonly type?: string | undefined;
  readonly priority?: ToastPriority | undefined;
};

/**
 * The priority a status defaults to: `high` for `error`, `low` for every other status or none.
 *
 * @param type - The toast's status.
 * @returns The status's default priority.
 */
export function toastPriorityOf(type: string | undefined): ToastPriority {
  return type === "error" ? "high" : "low";
}

/**
 * A new toast with its priority settled: its own `priority`, else the one its `type` defaults to.
 *
 * @template T - The toast's options, whose other fields pass through unchanged.
 * @param options - The new toast's options.
 * @returns The options with `priority` always set.
 */
export function withAddedToastPriority<T extends Prioritized>(
  options: T
): Omit<T, "priority"> & { readonly priority: ToastPriority } {
  const { priority, ...rest } = options;
  return { ...rest, priority: priority ?? toastPriorityOf(options.type) };
}

/**
 * An update with its priority settled. A set `priority` wins. Otherwise an update that names `type`,
 * even as `undefined`, takes the priority that status defaults to. Otherwise the update has no
 * `priority` key, so the toast keeps its priority: a `priority: undefined` is dropped, where a
 * renderer would clear any other field set to `undefined`.
 *
 * @template T - The update's options, whose other fields pass through unchanged.
 * @param options - The update's options.
 * @returns The options, with `priority` set or left out.
 */
export function withUpdatedToastPriority<T extends Prioritized>(
  options: T
): Omit<T, "priority"> & { readonly priority?: ToastPriority } {
  const { priority, ...rest } = options;
  if (priority !== undefined) return { ...rest, priority };
  return Object.hasOwn(options, "type") ? { ...rest, priority: toastPriorityOf(options.type) } : rest;
}
