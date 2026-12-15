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
  Omit<VariantProps<typeof textVariants>, "variant" | "size" | "leading" | "weight"> &
  TextColorProps<VariantProps<typeof textVariants>["variant"]> & {
    /**
     * The font size. `default` and `sm` follow document density: `default` is 14px dense and 16px
     * comfortable, and `sm` is 12px dense and 14px comfortable. `lg` is 18px and `xs` 12px at both
     * densities. Descendants take the same font size. Descendants without their
     * own line height inherit the Text's, so a `<strong>` inside keeps the paragraph's type. An
     * element's own line height wins, such as a `Span`'s default `snug`.
     */
    size?: VariantProps<typeof textVariants>["size"];
    /**
     * The line height. When unset, `default` and `sm` text reads the density's `--body-leading`
     * and `--body-sm-leading`, `lg` is 28px, `xs` is 16px and the other sizes are relaxed. A
     * leading or size class in `className` replaces the size's line height too.
     */
    leading?: VariantProps<typeof textVariants>["leading"];
    /** The font weight. `bold` renders at the medium weight, which caps body text weight. */
    weight?: VariantProps<typeof textVariants>["weight"];
    /** The tag rendered when `render` is unset, such as `"span"` or `"div"`. */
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
