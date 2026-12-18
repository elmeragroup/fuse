"use client";

import type { ComponentPropsWithoutRef, JSX, ReactElement } from "react";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import type { VariantProps } from "tailwind-variants";

import { textVariants } from "@elmeragroup/fuse-core/components/text/text-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import type { TextColorProps } from "@elmeragroup/fuse-core/styles/typography-fragments";

/** `Text` takes a native paragraph's props plus the recipe axes, `elementType` and `render`. */
export type TextProps = ComponentPropsWithoutRef<"p"> &
  Omit<VariantProps<typeof textVariants>, "variant" | "size" | "leading" | "weight" | "truncate"> &
  TextColorProps<VariantProps<typeof textVariants>["variant"]> & {
    /**
     * The font size. In dense and comfortable documents, `sm` is 12px and 14px,
     * `default` is 14px and 16px, and `lg` is 16px and 18px. `xs` stays at 12px.
     * Descendants take the same font size. Descendants without their
     * own line height inherit the Text's, so a `<strong>` inside keeps the paragraph's type. An
     * element's own line height wins, such as a `Span`'s default `snug`.
     */
    size?: VariantProps<typeof textVariants>["size"];
    /**
     * The line height. Without `leading`, `sm`, `default` and `lg` follow document density.
     * They use 16px, 20px and 24px in dense documents and 20px, 24px and 28px in comfortable
     * documents. `xs` uses 16px at both densities. `xl` and `2xl` use `relaxed`. A leading or size
     * class in `className` replaces the size's line height too.
     */
    leading?: VariantProps<typeof textVariants>["leading"];
    /** The font weight. `bold` renders at the medium weight, which caps body text weight. */
    weight?: VariantProps<typeof textVariants>["weight"];
    /**
     * Whether the text stays on one line and ends in an ellipsis where it overflows. The ellipsis
     * needs a box of limited width that holds the text inline: a block such as the default `p`, a
     * flex or grid item, an inline block or a table cell. A Text that is itself a flex or grid
     * container clips its text without an ellipsis. An inline element from `elementType` or
     * `render`, such as a `span` in running text, does not clip; use `Span` there.
     */
    truncate?: VariantProps<typeof textVariants>["truncate"];
    /**
     * The tag rendered when `render` is unset, such as `"span"` or `"div"`. Only `h1` to `h6`, `p`,
     * `div` and `li` set an overflow wrap. Another tag, here or through `render`, such as `span` or
     * `strong`, inherits `overflow-wrap` and breaks a long word as the text around it does.
     */
    elementType?: keyof JSX.IntrinsicElements;
    /** Replaces the host element. Prefer it to `elementType` for a component or an element with props. */
    render?: useRender.RenderProp;
  };

/**
 * A paragraph of body text, or another text element through `elementType` or `render`.
 *
 * @param props - The recipe axes, the host element and the native paragraph props.
 * @returns The rendered text element, with `data-slot="text"`.
 */
export function Text({
  className,
  variant = "default",
  size = "default",
  leading,
  truncate,
  weight = "normal",
  align,
  elementType = "p",
  render,
  ...props
}: TextProps): ReactElement {
  return useRender({
    defaultTagName: elementType,
    props: {
      "data-slot": "text",
      "data-size": size,
      ...mergeProps<"p">(
        {
          className: cn(textVariants({ variant, size, leading, truncate, weight, align }), className),
        },
        props
      ),
    },
    render,
  });
}

Text.displayName = "Text";
