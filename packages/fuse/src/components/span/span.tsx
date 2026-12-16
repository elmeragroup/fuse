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
  Omit<VariantProps<typeof spanVariants>, "variant" | "size" | "leading" | "weight"> &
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
