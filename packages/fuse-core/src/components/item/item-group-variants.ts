import type { VariantProps } from "tailwind-variants";

import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { itemCompactSmShellClass } from "@elmeragroup/fuse-core/styles/inner-corner/item";
import { tv } from "@elmeragroup/fuse-core/styles/tv";

/**
 * The `Item.Group` recipe. `root` lays out the group, `item` is what each `Item.Root` inside
 * it adds to its own classes, and `separator` spaces `Item.Separator`. The `size` axis is the
 * row's own size, so the compact padding lands as plain classes that a row's `className` can
 * still override.
 *
 * The default variant spaces its rows by `--surface-gap-lg`, or by `--surface-gap-sm` when one
 * of its own rows is `sm` or `xs`: a direct child Item, or the Item inside the `item-listitem`
 * wrapper. An Item nested in a row, such as an Alert in a footer, is not one of its rows. The
 * size rule sets the private `--item-group-gap` rather than `gap`, so a `gap-*` in the group's
 * `className` replaces `gap-(--item-group-gap)` and wins whatever rows the group holds; a `has-`
 * rule that wrote `gap` itself would outrank that class.
 *
 * The compact variant draws one connected list: no gap, small rows padded with the row inset on
 * every side and flush separators. Default and `xs` rows keep their own padding. Outline rows drop
 * their corners and bottom edge, so each shared edge is one line. The group then rounds the outer
 * corners and closes the bottom edge on its first and last visible child. It skips `hidden` ones
 * through `:nth-child(1 of :not([hidden]))` and its `nth-last-child` mirror. That child is the row
 * itself, or the `item-listitem` wrapper around a row with a `render` element, so each corner rule
 * has both forms. The wrapper copies the row's `hidden`. A boolean-`hidden` direct row also gets
 * `display: none` from the group, because without preflight its own `flex` beats the
 * user-agent `[hidden]` rule and the row would still paint between the skipped endpoints.
 * The wrapper carries no display class, so the user-agent rule already hides it.
 *
 * It is package-private and not exported from `package.json#exports` or the `Item` namespace.
 */
export const itemGroupVariants = tv({
  slots: {
    root: "group/item-group flex w-full flex-col",
    item: "",
    separator: "",
  },
  variants: {
    variant: {
      default: {
        root: cn(
          "gap-(--item-group-gap) [--item-group-gap:var(--surface-gap-lg)]",
          "has-[>[data-slot=item]:is([data-size=sm],[data-size=xs]),>[data-slot=item-listitem]>[data-slot=item]:is([data-size=sm],[data-size=xs])]:[--item-group-gap:var(--surface-gap-sm)]"
        ),
        separator: "my-2",
      },
      compact: {
        root: cn(
          "gap-0 [&>[data-slot=item][hidden]:not([hidden=until-found])]:hidden",
          "[&>[data-variant=outline]:nth-child(1_of_:not([hidden]))]:rounded-t-md",
          "[&>[data-variant=outline]:nth-last-child(1_of_:not([hidden]))]:rounded-b-md [&>[data-variant=outline]:nth-last-child(1_of_:not([hidden]))]:border-b",
          "[&>:nth-child(1_of_:not([hidden]))>[data-slot=item][data-variant=outline]]:rounded-t-md",
          "[&>:nth-last-child(1_of_:not([hidden]))>[data-slot=item][data-variant=outline]]:rounded-b-md [&>:nth-last-child(1_of_:not([hidden]))>[data-slot=item][data-variant=outline]]:border-b"
        ),
        item: "data-[variant=outline]:rounded-none data-[variant=outline]:border-b-0",
        separator: "my-0",
      },
    },
    size: {
      default: "",
      sm: "",
      xs: "",
    },
  },
  compoundVariants: [{ variant: "compact", size: "sm", class: { item: itemCompactSmShellClass } }],
  defaultVariants: {
    variant: "default",
    size: "default",
  },
});

/** The look of an `Item.Group`: spaced rows, or one connected compact list. */
export type ItemGroupVariant = NonNullable<VariantProps<typeof itemGroupVariants>["variant"]>;
