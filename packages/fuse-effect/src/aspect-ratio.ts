/**
 * Fuse's AspectRatio for Effect UI: a `<div>` that keeps one of seven width-to-height ratios as its
 * width changes, drawn from Fuse's aspect ratio recipe.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, so it is built in the kit's style. `AspectRatio` takes the consumer's
 *   `h.div` and returns it styled, so the consumer goes on chaining and adds the content with
 *   `.children(...)`. It holds no state and sends no messages.
 * - Parts: `aspect-ratio`, with the ratio in `data-ratio`, as React Fuse writes them. The slot and
 *   the ratio are the component's own and win over the same attributes set on the builder before
 *   the call, as a kit part's attributes do.
 * - Forms and focus: none. The frame is not focusable.
 * - Classes: a consumer class chained on the builder, before or after the call, wins over a
 *   conflicting recipe class, as React Fuse's `className` does. An `aspect-*` class, such as
 *   `aspect-[7/5]`, replaces the ratio.
 *
 * **Decided differences from React Fuse**
 *
 * - None in the markup. React Fuse's `children` and native `div` props are the builder's own
 *   `.children(...)` and attributes.
 */
import { aspectRatioVariants } from "@elmeragroup/fuse-core/components/aspect-ratio/aspect-ratio-variants";

import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

/**
 * A ratio AspectRatio frames content in, written width first. `"16:9"` is wider than tall, and
 * `"9:16"` is the same shape upright.
 */
export type AspectRatioValue = NonNullable<NonNullable<Parameters<typeof aspectRatioVariants>[0]>["ratio"]>;

/** Options for `AspectRatio`. */
export type AspectRatioOptions = {
  /**
   * The frame's width to height, written to `data-ratio`. Give the frame a width, such as
   * `w-full max-w-md`, and its height follows the ratio. For a ratio outside the set, chain an
   * `aspect-*` class on the builder.
   */
  readonly ratio: AspectRatioValue;
};

/**
 * Fuse's AspectRatio drawn on the consumer's `<div>`. Give an `img` or `video` child `size-full`;
 * it covers its box, cropped, unless an `object-*` class says otherwise. Round and fill the child,
 * not the frame. Each direct child is at most the frame's height and clips what draws past its own
 * box, and its own focus ring and shadow still show. The child also clips what its descendants draw
 * past that box, a focus ring included. Give the child `overflow-visible` to show the ring of a
 * control that fills it. Wrap text in an element, such as `h.p`, because text with no element
 * around it still grows the frame.
 *
 * @template Msg - The message the frame's content sends.
 * @template R - The element's requirements.
 * @param element - The consumer's `h.div`.
 * @param options - The ratio.
 * @returns The `<div>` builder.
 */
export const AspectRatio = <Msg, R = never>(
  element: TagBuilder<Msg, R, "div">,
  options: AspectRatioOptions
): TagBuilder<Msg, R, "div"> =>
  styled(element, aspectRatioVariants({ ratio: options.ratio }), {
    "data-slot": "aspect-ratio",
    "data-ratio": options.ratio,
  });
