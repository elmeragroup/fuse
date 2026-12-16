"use client";

import type { ReactElement } from "react";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import type { VariantProps } from "tailwind-variants";

import { headingClass } from "@elmeragroup/fuse-core/components/heading/heading-class";
import type { HeadingLevel } from "@elmeragroup/fuse-core/components/heading/heading-class";
import type { headingVariants } from "@elmeragroup/fuse-core/components/heading/heading-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import type { TextColorProps } from "@elmeragroup/fuse-core/styles/typography-fragments";

type HeadingTag = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";

/** Props for `Heading`, which takes a native heading's props plus the recipe axes and the outline `level`. */
export type HeadingProps = useRender.ComponentProps<"h2"> &
  Omit<VariantProps<typeof headingVariants>, "variant" | "size" | "font"> &
  TextColorProps<VariantProps<typeof headingVariants>["variant"]> & {
    /**
     * The outline level, `1` to `6`, which picks the tag and the default type.
     * Dense headings use 24/32, 20/28, 18/24, 16/24, 14/20 and 14/20 at weight 500 in every
     * theme. Comfortable headings use 32/40, 28/36, 24/32, 20/28, 18/24 and 16/24 at weight
     * 500 in neutral themes and 700 in branded themes.
     */
    level?: HeadingLevel;
    /**
     * The type size. Setting it replaces the level's size and line height with the
     * recipe's, so use it only where a heading must differ from its level. A size class in
     * `className` replaces them too.
     */
    size?: VariantProps<typeof headingVariants>["size"];
    /**
     * The font weight. Setting it replaces the level's weight, and so does a weight class
     * in `className`.
     */
    font?: VariantProps<typeof headingVariants>["font"];
  };

/**
 * An `h1` to `h6` heading. Its `size` and `font` can differ from the type its `level` sets.
 *
 * @param props - The recipe axes, the outline level, the host element and the native heading props.
 * @returns The rendered heading element, with `data-slot="heading"`.
 */
export function Heading({
  className,
  variant = "default",
  size,
  font,
  level = 2,
  noMargin,
  uppercase,
  align,
  render,
  ...props
}: HeadingProps): ReactElement {
  const tag: HeadingTag = `h${level}`;
  return useRender({
    defaultTagName: tag,
    props: mergeProps<"h2">(
      {
        className: cn(headingClass({ level, variant, size, font, noMargin, uppercase, align }), className),
      },
      props
    ),
    render,
    state: {
      slot: "heading",
    },
  });
}

Heading.displayName = "Heading";
