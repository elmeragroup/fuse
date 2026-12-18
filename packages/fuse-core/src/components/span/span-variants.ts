/**
 * The public recipe. It extends `textAxes`, the axes Text and Span share, sets the `leading`
 * default to `snug` for inline use and gives `truncate` its own arm. `size` is a type-scale axis,
 * not a control size.
 *
 * A Span sets no `overflow-wrap`, so it takes the wrap of the text around it: a Text's
 * `break-word`, `anywhere` from a part that sets it, or a menu row's rule for its children.
 *
 * `overflow` does not apply to an inline box, so the `truncate` arm makes the Span an inline block.
 * Its `max-w-full` resolves against the nearest block, such as the paragraph, and not against an
 * inline parent such as a Link. A long Span moves to its own line and ends in an ellipsis there.
 *
 * The arm clips with `overflow: hidden`, and where the engine paints an ellipsis for
 * `overflow-x: clip` it clips across only, `overflow: clip visible`. Stacked accents above the box
 * and a Link's underline below it then stay in view at a tight line height, where `hidden` cuts
 * them off. WebKit parses `clip` from Safari 16 but paints the ellipsis for it only from Safari 17,
 * so the switch waits on `@supports (contain-intrinsic-size: 1px)`, a feature that came in Safari
 * 17, Chrome 83 and Firefox 107. Safari 16.4 and 16.6 keep `hidden`, with its ellipsis, and clip
 * the accents and the underline at `line-height: 1`. The Effect renderer's floor is Safari 17, so
 * only React Fuse reaches that branch. Both axes switch in one declaration, because `clip` beside
 * `hidden` computes to `hidden`. A clipping box is not a scroll container, so `min-w-0` lets a flex
 * item shrink below its text. Focus cannot scroll it either, so while focus is within the Span the
 * arm returns to `overflow: hidden` and the focused link or control scrolls into view. The
 * `:focus-within` selector outranks the `@supports` switch, which adds no specificity.
 *
 * WebKit takes a clipping inline block's bottom margin edge as its baseline, which would lift the
 * Span's text above the words beside it and grow the line. `align-bottom` sets the box on the
 * line's bottom edge in both engines instead. At equal font sizes the Span's text then sits half
 * the difference between the paragraph's line height and its own below the words beside it: 1px
 * in a 16px body Text, 3px at `2xl` and 5px under `leading="loose"`. A Span smaller than the text
 * around it, as in a Heading, sits less than that below. A Span whose own line height is the larger
 * sits above by half the difference and grows the line, as a Span without `truncate` grows it.
 *
 * An inline block takes no text decoration from its ancestors, so the arm inherits
 * `text-decoration` at zero specificity: a Link's underline reaches the Span, and a consumer's
 * decoration class wins. It inherits from its parent alone, so a `strong` or `em` between the Link
 * and the Span passes on no underline; the emphasis goes inside the Span. A flex item or a
 * `display: block` from the consumer replaces `inline-block` and truncates as before.
 *
 * Internal composition imports `textAxes` from the Text recipe module, not from a shared styles
 * barrel. Consumers use `@elmeragroup/fuse/span`.
 */
import { tv } from "@elmeragroup/fuse-core/styles/tv";

import { textAxes } from "../text/text-variants";

export const spanVariants = tv({
  extend: textAxes,
  variants: {
    truncate: {
      true: "inline-block max-w-full min-w-0 overflow-hidden align-bottom text-ellipsis whitespace-nowrap focus-within:overflow-hidden supports-[contain-intrinsic-size:1px]:[overflow:clip_visible] [:where(&)]:[text-decoration:inherit]",
    },
  },
  defaultVariants: {
    leading: "snug",
  },
});
