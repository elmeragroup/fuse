import type { ComponentProps, ReactElement, ReactNode } from "react";

import type { VariantProps } from "tailwind-variants";

import { aspectRatioVariants } from "@elmeragroup/fuse-core/components/aspect-ratio/aspect-ratio-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

/**
 * A ratio AspectRatio frames content in, written width first. `"16:9"` is wider than tall, and
 * `"9:16"` is the same shape upright.
 */
export type AspectRatioValue = NonNullable<VariantProps<typeof aspectRatioVariants>["ratio"]>;

/** Props for `AspectRatio`, a native `div`'s props plus the required `ratio`. */
export type AspectRatioProps = Omit<ComponentProps<"div">, "className" | "children"> & {
  /**
   * The frame's width to height, written to `data-ratio`. It is required. For a ratio outside the
   * set, pass an `aspect-*` class in `className`.
   */
  ratio: AspectRatioValue;
  /**
   * Extra classes. Give the frame a width, such as `w-full max-w-md`, and its height follows the
   * ratio. An `aspect-*` class, such as `aspect-[7/5]`, replaces the ratio.
   */
  className?: ComponentProps<"div">["className"];
  /**
   * The content, which fills the frame. Give an `img` or `video` `size-full`; it covers its box,
   * cropped, unless an `object-*` class says otherwise. Round and fill the child, not the frame.
   * Each direct child is at most the frame's height and clips what draws past its own box, and its
   * own focus ring and shadow still show. The child also clips what its descendants draw past that
   * box, a focus ring included. Give the child `overflow-visible` to show the ring of a control that
   * fills it. Wrap text in an element, such as a `p`, because text with no element around it still
   * grows the frame.
   */
  children?: ReactNode;
};

/** A `div` that keeps one of seven fixed width-to-height ratios as its width changes. */
export function AspectRatio({ ratio, className, ...props }: AspectRatioProps): ReactElement {
  return (
    <div
      data-slot="aspect-ratio"
      data-ratio={ratio}
      className={cn(aspectRatioVariants({ ratio }), className)}
      {...props}
    />
  );
}

AspectRatio.displayName = "AspectRatio";
