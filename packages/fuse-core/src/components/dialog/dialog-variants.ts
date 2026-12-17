import { cn } from "../../styles/cn";
import { dialogShellClass } from "../../styles/inner-corner/dialog";
import { tv } from "../../styles/tv";
import { selfFocusRingClass } from "../../styles/utils";
import {
  overlayBackdropMotionClass,
  overlayFooterClass,
  overlayLayer,
  overlayModalFillClass,
  overlayModalPopupClass,
  overlayScrimVariants,
  overlaySizeVariants,
  overlayTitleClass,
} from "../overlay/overlay-classes";

/**
 * The module-private recipe for the Dialog popup, with its width axis. It is not exported from
 * `@elmeragroup/fuse/dialog`. Dialog's modal fill and inner-corner shell come after the modal face, so the
 * fill replaces the face's popover fill and the shell's `rounded-xl` overrides the face's
 * `rounded-md`. The shell publishes the corner inside its padding. The popup's one column keeps the
 * popup's width, so a long word or action can't widen it.
 */
export const dialogContentVariants = tv({
  base: cn(
    overlayModalPopupClass,
    overlayModalFillClass,
    dialogShellClass,
    "text-sm fixed top-1/2 left-1/2 grid max-h-[calc(100%-2rem)] w-full max-w-(--overlay-width) -translate-x-1/2 -translate-y-1/2 grid-cols-1 gap-6 overflow-y-auto"
  ),
  variants: {
    // The 13-value overlay width axis, shared with Sheet.
    size: overlaySizeVariants.variants.size,
  },
  defaultVariants: {
    size: "md",
  },
});

/**
 * The module-private recipe for the Dialog parts around the popup. It is not exported from
 * `@elmeragroup/fuse/dialog`.
 *
 * - `overlay` is the scrim over the viewport on the overlay layer. It fades in and out with the
 *   popup's fade and timing, and reverses with it when the dialog is opened or closed mid-fade.
 *   `backdropBlur` takes the shared scrim's blur axis, so Dialog and Sheet drop the same class.
 * - `header` stacks the title and description 8px apart.
 * - `footer` is the shared overlay footer: actions stacked, reversed, then from `sm` a row at the
 *   popup's end. Stacked, it is never narrower than its widest action. A row that doesn't fit wraps
 *   whole actions onto new lines. A consumer's `min-w-*` or `flex-nowrap` class overrides that
 *   minimum or wrapping. Stacked or in a row, an action wider than the popup overflows at
 *   the end, where the popup scrolls to it. Below Chrome 115 and Safari 17.6, which lack safe
 *   alignment, the row ends at the popup's end as before (#1569).
 * - `title` is the shared overlay title. `isFocusable` adds the self focus ring for a title that
 *   takes focus.
 * - `description` is muted 14px copy whose direct links underline and darken on hover.
 */
export const dialogVariants = tv({
  slots: {
    overlay: [overlayBackdropMotionClass, "fixed inset-0 isolate", overlayLayer],
    header: "flex flex-col gap-2",
    footer: [
      overlayFooterClass,
      "sm:justify-end-safe sm:not-supports-[justify-content:safe_flex-end]:[:where(&)]:justify-end sm:[:where(&)]:min-w-0 sm:[:where(&)]:flex-wrap [:where(&)]:min-w-min",
    ],
    title: overlayTitleClass,
    description:
      // oxlint-disable-next-line fuse/state-face -- links in a dialog description have no disabled state
      "text-sm text-pretty text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground",
  },
  variants: {
    isFocusable: {
      true: { title: selfFocusRingClass },
    },
    backdropBlur: {
      true: { overlay: overlayScrimVariants({ backdropBlur: true }) },
      false: { overlay: overlayScrimVariants({ backdropBlur: false }) },
    },
  },
  defaultVariants: {
    isFocusable: false,
    backdropBlur: true,
  },
});
