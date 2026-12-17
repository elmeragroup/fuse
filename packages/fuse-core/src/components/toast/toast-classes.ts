import { cn } from "../../styles/cn";
import type { toastViewportVariants } from "./toast-variants";

/** A toast's status, which sets its colors and icon. A toast with none is neutral. */
export type ToastStatus = "error" | "info" | "success" | "warning" | "loading";

/** The recipe's status axis: a `ToastStatus`, or `neutral` for a toast with none. */
export type ToastRecipeStatus = ToastStatus | "neutral";

/**
 * The recipe status for a toast's `type`: the type itself when it names a status, else `neutral`.
 *
 * @param type - The toast's `type`, any string or none.
 * @returns The status the recipe and `data-status` use.
 */
export function toastStatusOf(type: string | undefined): ToastRecipeStatus {
  if (type === "error" || type === "info" || type === "success" || type === "warning" || type === "loading") {
    return type;
  }
  return "neutral";
}

/** Where the toast stack sits from the `sm` breakpoint up: the top or bottom edge, and an alignment. */
export type ToastPlacement = NonNullable<
  NonNullable<Parameters<typeof toastViewportVariants>[0]>["placement"]
>;

/** A direction a swipe can dismiss a toast in. */
export type ToastSwipeDirection = "up" | "down" | "left" | "right";

/**
 * Swipe-to-dismiss directions per anchored edge: toward the horizontal side the stack sits on, or
 * right for a centered stack, and toward the vertical edge.
 */
const SWIPE_DIRECTIONS = {
  "bottom-left": ["down", "left"],
  "bottom-right": ["down", "right"],
  "top-left": ["up", "left"],
  "top-right": ["up", "right"],
} as const satisfies Record<string, ReadonlyArray<ToastSwipeDirection>>;

/**
 * The directions a swipe dismisses a toast in, for the stack's placement. Placement only moves the
 * stack from `sm` up; below `sm` every placement renders the default bottom stack, so it keeps the
 * default down or right swipe too.
 *
 * @param placement - Where the stack sits from `sm` up.
 * @param isSmUp - Whether the viewport is at the `sm` breakpoint or wider.
 * @returns The swipe directions.
 */
export function toastSwipeDirectionsFor(
  placement: ToastPlacement,
  isSmUp: boolean
): ReadonlyArray<ToastSwipeDirection> {
  if (!isSmUp) {
    return SWIPE_DIRECTIONS["bottom-right"];
  }
  const vertical = placement.startsWith("top") ? "top" : "bottom";
  const horizontal = placement.endsWith("left") ? "left" : "right";
  return SWIPE_DIRECTIONS[`${vertical}-${horizontal}`];
}

/** Tailwind's `sm:` breakpoint, where a placement starts to move the stack. */
export const TOAST_SM_UP_MEDIA_QUERY = "(width >= 40rem)";

/** The toast's close button: in its top-right corner, 8px in from each edge, in the muted color. */
export const toastCloseClass = cn("absolute top-2 right-2 text-muted-foreground");

/** The toast's action button, below the description and as wide as its label. */
export const toastActionClass = cn("mt-2 w-fit");

/** The built-in toast's row: the status icon beside the text, clear of the close button. */
export const toastRowClass = cn("flex items-start gap-2 pr-8");

/** The built-in toast's text column: the title, the description and the action. */
export const toastTextClass = cn("flex min-w-0 flex-col gap-1");

/** The heights of one toast before the stack's transforms scale it. */
type ToastBox = {
  readonly offsetHeight: number;
  readonly clientHeight: number;
  readonly scrollHeight: number;
};

/**
 * The toasts that need native scrolling and whether the expanded stack needs it too.
 * A collapsed toast behind the first borrows its height and hides its content, so ignore
 * overflow there until the stack expands. A lone tall toast scrolls only in its own box.
 *
 * @param roots - The shown toasts in stack order.
 * @param expanded - Whether the stack has expanded.
 * @param style - The viewport's computed gap and height limit in pixels.
 * @returns The scroll state of the stack and each toast.
 */
export function toastScrollLayout<T extends ToastBox>(
  roots: ReadonlyArray<T>,
  expanded: boolean,
  style: { readonly rowGap: string; readonly maxHeight: string }
) {
  const gap = Number.parseFloat(style.rowGap);
  const height = roots.reduce((sum, root) => sum + root.offsetHeight + gap, -gap);
  return {
    scrollStack: expanded && roots.length > 1 && height > Number.parseFloat(style.maxHeight),
    items: roots.map((root, index) => ({
      root,
      front: index === 0,
      scrollable: (expanded || index === 0) && root.scrollHeight > root.clientHeight,
    })),
  };
}
