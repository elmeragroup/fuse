"use client";

import type { ComponentPropsWithoutRef, ReactElement } from "react";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import type { VariantProps } from "tailwind-variants";

import { spanVariants } from "@elmeragroup/fuse-core/components/span/span-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import type { TextColorProps } from "@elmeragroup/fuse-core/styles/typography-fragments";

/** Props for `Span`: a native span's props, the recipe axes and `render`. */
export type SpanProps = ComponentPropsWithoutRef<"span"> &
  Omit<VariantProps<typeof spanVariants>, "variant" | "size" | "leading" | "weight" | "truncate"> &
  TextColorProps<VariantProps<typeof spanVariants>["variant"]> & {
    /**
     * The font size. Span follows Text at each density. In dense documents, `sm`, `default`
     * and `lg` use 12px, 14px and 16px. In comfortable documents they use 14px, 16px and 18px.
     */
    size?: VariantProps<typeof spanVariants>["size"];
    /**
     * The line height. Span defaults to `snug`, Tailwind's 1.375 ratio, at every size. It does not
     * take the density's body line height, as a Text without `leading` does.
     */
    leading?: VariantProps<typeof spanVariants>["leading"];
    /** The font weight. `bold` renders at the medium weight, which caps body text weight. */
    weight?: VariantProps<typeof spanVariants>["weight"];
    /**
     * Whether the text stays on one line and ends in an ellipsis where it overflows. A truncating
     * Span is an inline block no wider than its nearest block, such as the paragraph. An inline
     * parent, such as a Link, does not cap it. In running text a long one moves to its own line and
     * truncates at that width. The line can break before the Span, so keep brackets and quotes
     * inside it. A Span takes a Link's underline only as the Link's direct child, so put a `strong`
     * or other emphasis inside the Span, not between the Link and the Span. While focus is inside
     * the Span, the Span scrolls to the focused element. Below Safari 17 the Span clips in both
     * directions, so at `leading="none"` it cuts off the underline and stacked accents. Set `title`
     * to the full text.
     */
    truncate?: VariantProps<typeof spanVariants>["truncate"];
    /** The element that replaces the host `span`. */
    render?: useRender.RenderProp;
  };

/**
 * An inline `span` with Text's type axes.
 *
 * @param props - The recipe axes, the host element and the native span props.
 * @returns The rendered span element, with `data-slot="span"`.
 */
export function Span({
  className,
  variant = "default",
  size = "default",
  leading = "snug",
  truncate,
  weight = "normal",
  align,
  render,
  ...props
}: SpanProps): ReactElement {
  return useRender({
    defaultTagName: "span",
    props: {
      "data-slot": "span",
      "data-size": size,
      ...mergeProps<"span">(
        {
          className: cn(spanVariants({ variant, size, leading, truncate, weight, align }), className),
        },
        props
      ),
    },
    render,
  });
}

Span.displayName = "Span";
