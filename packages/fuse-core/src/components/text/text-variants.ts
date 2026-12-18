/**
 * The public recipe, which consumers import from `@elmeragroup/fuse/text`. `size` is a
 * type-scale axis, not a control size. It does not read `--control-*`.
 *
 * Color, `variant`, and alignment, `align`, come from the package-private
 * `typographyFragments` recipe through `extend`. This recipe adds `success` and
 * `justify`. `destructive` keeps its old value name for consumer compatibility, but the
 * class is `text-error`. `weight: "bold"` maps to `font-medium` on purpose, to cap the
 * weight of body text.
 *
 * `textAxes` holds the axes Text and Span share, and Span's recipe extends it. `textVariants` adds
 * `breakWordClass`, in `typography-fragments.ts`, so a long word breaks inside the box, and its
 * `truncate` arm. Span's recipe has a `truncate` arm of its own, so Text's `overflow: hidden` never
 * reaches it. The arm's `nowrap` keeps a truncating line whole.
 *
 * Each `size` arm sizes the Text itself and sizes children and descendants with a
 * font-size-only `length:` class. A plain `text-<size>` also sets
 * `line-height: var(--tw-leading, …)`, and `--tw-leading` does not inherit, so on a
 * descendant it would replace the Text's `leading` with the size's own line height.
 * The `length:` form leaves line height inherited.
 * A descendant with its own plain `text-<size>` class still takes the Text's font
 * size but keeps that class's own line-height ratio.
 *
 * Body small, Body and Body large read the document's body metrics. Their children take
 * the same font size through the `length:` form. `xs` stays at 12/16 and `xl` and `2xl`
 * keep a plain `leading-relaxed`.
 * The leading class must follow the arm's size class, because tailwind-merge drops a
 * leading class that a later font-size class follows. An explicit `leading` prop comes after
 * the size arm and replaces the arm's line height, and so does a `className` leading. A
 * `className` size, such as `text-lg`, replaces the arm's font size and line height.
 */
import { tv } from "@elmeragroup/fuse-core/styles/tv";
import { breakWordClass, typographyFragments } from "@elmeragroup/fuse-core/styles/typography-fragments";

/** The axes Text and Span share, without an overflow wrap or `truncate`. It is package-private. */
export const textAxes = tv({
  extend: typographyFragments,
  base: "font-sans",
  variants: {
    variant: {
      success: "text-success",
    },
    size: {
      xs: "text-xs leading-4 *:text-(length:--text-xs) **:text-(length:--text-xs)",
      // Inherit the resolved body size through nested Spans, including a size class on Text.
      sm: "text-(length:--body-sm-text) leading-(--body-sm-leading) *:text-[length:inherit] **:text-[length:inherit]",
      default:
        "text-(length:--body-text) leading-(--body-leading) *:text-[length:inherit] **:text-[length:inherit]",
      lg: "text-(length:--body-lg-text) leading-(--body-lg-leading) *:text-[length:inherit] **:text-[length:inherit]",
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

export const textVariants = tv({
  extend: textAxes,
  base: breakWordClass,
  variants: {
    truncate: {
      true: "truncate",
    },
  },
  defaultVariants: {
    truncate: false,
  },
});
