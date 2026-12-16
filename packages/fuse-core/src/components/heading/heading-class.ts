import type { VariantProps } from "tailwind-variants";

import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { headingVariants } from "./heading-variants";

/** The outline level of a Heading, `1` to `6`. */
export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

/** The levels that have theme roles for their size, line height and weight: every level. */
export const THEMED_HEADING_LEVELS = [1, 2, 3, 4, 5, 6] as const satisfies readonly HeadingLevel[];

/** The classes that read a level's defaults, one for the type pair and one for the weight. */
type LevelRoleClasses = {
  /** The font size and line height, used when the Heading has no `size` prop. */
  readonly type: string;
  /** The font weight, used when the Heading has no `font` prop. */
  readonly weight: string;
};

/**
 * Dense documents supply the first variable. In comfortable documents it is guaranteed
 * invalid, so the heading reads its nearest theme role, or the neutral value without themes.css.
 * Each class is written out whole so Tailwind's source scan finds it. `oxfmt` sorts
 * the classes inside one string, so the leading is its own `cn` argument to stay after the size.
 * tailwind-merge drops a line height that a later font size follows.
 * These merge over the recipe's size and font arms, so `headingVariants()` alone keeps the
 * level-free scale.
 */
const LEVEL_ROLE_CLASSES = {
  1: {
    type: cn(
      "text-(length:--dense-heading-1-size,var(--heading-1-size,2rem))",
      "leading-(--dense-heading-1-leading,var(--heading-1-leading,2.5rem))"
    ),
    weight: cn("font-[number:var(--dense-heading-1-weight,var(--heading-1-weight,500))]"),
  },
  2: {
    type: cn(
      "text-(length:--dense-heading-2-size,var(--heading-2-size,1.75rem))",
      "leading-(--dense-heading-2-leading,var(--heading-2-leading,2.25rem))"
    ),
    weight: cn("font-[number:var(--dense-heading-2-weight,var(--heading-2-weight,500))]"),
  },
  3: {
    type: cn(
      "text-(length:--dense-heading-3-size,var(--heading-3-size,1.5rem))",
      "leading-(--dense-heading-3-leading,var(--heading-3-leading,2rem))"
    ),
    weight: cn("font-[number:var(--dense-heading-3-weight,var(--heading-3-weight,500))]"),
  },
  4: {
    type: cn(
      "text-(length:--dense-heading-4-size,var(--heading-4-size,1.25rem))",
      "leading-(--dense-heading-4-leading,var(--heading-4-leading,1.75rem))"
    ),
    weight: cn("font-[number:var(--dense-heading-4-weight,var(--heading-4-weight,500))]"),
  },
  5: {
    type: cn(
      "text-(length:--dense-heading-5-size,var(--heading-5-size,1.125rem))",
      "leading-(--dense-heading-5-leading,var(--heading-5-leading,1.5rem))"
    ),
    weight: cn("font-[number:var(--dense-heading-5-weight,var(--heading-5-weight,500))]"),
  },
  6: {
    type: cn(
      "text-(length:--dense-heading-6-size,var(--heading-6-size,1rem))",
      "leading-(--dense-heading-6-leading,var(--heading-6-leading,1.5rem))"
    ),
    weight: cn("font-[number:var(--dense-heading-6-weight,var(--heading-6-weight,500))]"),
  },
} as const satisfies Record<HeadingLevel, LevelRoleClasses>;

/** The recipe axes and the outline level that pick a Heading's classes. */
export type HeadingClassOptions = VariantProps<typeof headingVariants> & {
  /** The outline level, whose defaults apply where `size` or `font` is unset. */
  readonly level: HeadingLevel;
};

/**
 * The classes `Heading` renders before a consumer's `className`: the recipe's, with the level's
 * size and line height merged over them where `size` is unset, and the level's weight
 * where `font` is unset. `@elmeragroup/fuse/heading` does not export it.
 *
 * @param options - The recipe axes and the outline level.
 * @returns The merged class string.
 */
export function headingClass({ level, size, font, ...recipe }: HeadingClassOptions): string {
  const roles = LEVEL_ROLE_CLASSES[level];
  return cn(
    headingVariants({ ...recipe, size, font }),
    size === undefined ? roles.type : undefined,
    font === undefined ? roles.weight : undefined
  );
}
