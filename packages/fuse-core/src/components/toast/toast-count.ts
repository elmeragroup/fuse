/** The field the count reads from a toast, in Base UI's store and the Effect kit's alike. */
export type CountedToast = {
  /** Set while the provider's `limit` keeps the toast waiting, hidden, behind the shown ones. */
  readonly limited?: boolean | undefined;
};

/**
 * The number of toasts the stack shows, at least one, which splits the window between them in the
 * toast content's cap. A toast counts from the moment it is shown until it is removed: a closing
 * toast keeps its place while its exit animation runs, so the toasts still shown do not grow
 * while the stack's offsets still hold its height. A toast the `limit` keeps waiting does not
 * count.
 */
export const shownToastCount = (toasts: ReadonlyArray<CountedToast>): number =>
  Math.max(1, toasts.filter((toast) => toast.limited !== true).length);
