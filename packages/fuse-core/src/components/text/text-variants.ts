/**
 * The public recipe. Span and other package modules borrow it from
 * `@elmeragroup/fuse/text`. `size` is a type-scale axis, not a control
 * size. It does not read `--control-*`.
 *
 * Color, `variant`, and alignment, `align`, come from the package-private
 * `typographyFragments` recipe through `extend`. This recipe adds `success` and
 * `justify`. `destructive` keeps its old value name for consumer compatibility, but the
 * class is `text-error`. `weight: "bold"` maps to `font-medium` on purpose, to cap the
 * weight of body text.
 *
 * Each `size` arm sizes the Text itself and sizes children and descendants with a
 * font-size-only `text-(length:…)` class. A plain `text-<size>` also sets
 * `line-height: var(--tw-leading, …)`, and `--tw-leading` does not inherit, so on a
 * descendant it would replace the Text's `leading` with the size's own line height.
 * The `length:` form leaves line height inherited.
 * A descendant with its own plain `text-<size>` class still takes the Text's font
 * size but keeps that class's own line-height ratio.
 *
 * The `sm` and `default` arms are the type scale's Body small and Body steps and follow document
 * density: `default` reads `--body-text` and `--body-leading`, 14/20 dense and 16/24 comfortable,
 * and `sm` reads `--body-sm-text` and `--body-sm-leading`, 12/16 dense and 14/20 comfortable. These
 * are density metrics in `fuse.css`, not theme roles, so every brand and identity shares them. Their
 * children take the same font size through the `length:` form. `lg` is 18/28 and `xs` 12/16 at both
 * densities, outside the scale, and `xl` and `2xl` keep a plain `leading-relaxed`.
 * The leading class must follow the arm's size class, because tailwind-merge drops a
 * leading class that a later font-size class follows. An explicit `leading` prop comes after
 * the size arm and replaces the arm's line height, and so does a `className` leading. A
 * `className` size, such as `text-lg`, replaces the arm's font size and line height.
 */
import { tv } from "@elmeragroup/fuse-core/styles/tv";
import { typographyFragments } from "@elmeragroup/fuse-core/styles/typography-fragments";

export const textVariants = tv({
  extend: typographyFragments,
  base: "font-sans",
  variants: {
    variant: {
      success: "text-success",
    },
    size: {
      xs: "text-xs leading-4 *:text-(length:--text-xs) **:text-(length:--text-xs)",
      sm: "text-(length:--body-sm-text) leading-(--body-sm-leading) *:text-(length:--body-sm-text) **:text-(length:--body-sm-text)",
      default:
        "text-(length:--body-text) leading-(--body-leading) *:text-(length:--body-text) **:text-(length:--body-text)",
      lg: "text-lg leading-7 *:text-(length:--text-lg) **:text-(length:--text-lg)",
      xl: "text-xl leading-relaxed *:text-(length:--text-xl) **:text-(length:--text-xl)",
      "2xl": "text-2xl leading-relaxed *:text-(length:--text-2xl) **:text-(length:--text-2xl)",
    },
    leading: {
      none: "leading-none",
      tight: "leading-tight",
      snug: "leading-snug",
      relaxed: "leading-relaxed",
      loose: "leading-loose",
    },
    truncate: {
      true: "truncate",
    },
    align: {
      justify: "text-justify",
    },
    weight: {
      normal: "font-normal",
      medium: "font-medium",
      bold: "font-medium",
    },
  },
  defaultVariants: {
    variant: "default",
    size: "default",
    weight: "normal",
  },
});
