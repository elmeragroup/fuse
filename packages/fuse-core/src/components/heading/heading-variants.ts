/**
 * PUBLIC recipe. Other package modules import this file relatively.
 * Consumers import it from `@elmeragroup/fuse/heading`.
 *
 * Color, `variant`, and alignment, `align`, come from the package-private
 * `typographyFragments` recipe through `extend`. Size, font, noMargin and uppercase
 * stay here.
 *
 * The base takes `breakWordClass`, in `typography-fragments.ts`, so a long word breaks inside the
 * box.
 *
 * - `destructive` keeps its old value name for consumer compatibility, but the class is
 *   `text-error`. No `destructive` class appears in library source.
 * - `size` is a type-scale axis, not a control size. It does not read `--control-*`.
 * - The recipe knows no level. `Heading` merges the level's density and theme defaults over the
 *   default `size` and `font` arms for every level, so `headingVariants()` on
 *   its own keeps the level-free scale: `text-base leading-snug font-medium` unless a size or
 *   font is given.
 */
import { tv } from "@elmeragroup/fuse-core/styles/tv";

import { breakWordClass, typographyFragments } from "../../styles/typography-fragments";

export const headingVariants = tv({
  extend: typographyFragments,
  base: ["font-heading text-foreground", breakWordClass],
  variants: {
    size: {
      default: "text-base leading-snug",
      sm: "text-sm leading-snug",
      lg: "text-lg leading-snug",
      xl: "text-xl leading-snug",
      "2xl": "text-2xl leading-snug",
      "3xl": "text-3xl leading-snug",
      "4xl": "text-4xl leading-snug",
      "5xl": "text-5xl leading-snug",
      "6xl": "text-6xl leading-tight",
    },
    font: {
      default: "font-medium",
      normal: "font-normal",
      "semi-bold": "font-semibold",
    },
    noMargin: {
      true: "mb-0",
    },
    uppercase: {
      true: "uppercase",
    },
  },
  defaultVariants: {
    variant: "default",
    size: "default",
    font: "default",
  },
});
