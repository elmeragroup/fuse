/**
 * Fuse's Badge for Effect UI: a non-interactive label for a status, a count or a tag.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, built on the consumer's `h.span` as the kit builds its `Separator`.
 *   It is a view function that keeps no state and returns the `<span>` builder, so the consumer
 *   chains the label with `.children(...)`.
 * - Parts: `badge`, with `data-skeleton-part="badge"`, as React Fuse writes them. The skeleton part
 *   is written when the element is built, so it wins over the consumer's, as React Fuse writes it
 *   after the spread props.
 * - Focus: none. A badge has no role, no tab stop and no focus ring, so it can sit inside a
 *   sentence's `<p>`, such as `Item.Description`.
 * - Empty label: a badge with no children draws nothing, as React Fuse's does. An icon or a dot
 *   alone still draws.
 *
 * **Decided differences from React Fuse**
 *
 * - The root is the consumer's `element`, `h.span` when left out, in place of `className` and the
 *   spread props: a class chained on it wins over the recipe's, as React Fuse's `className` does.
 */
import { badgeVariants } from "@elmeragroup/fuse-core/components/badge/badge-variants";

import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

type BadgeRecipe = NonNullable<Parameters<typeof badgeVariants>[0]>;

/** The fill and text color: `default`, the status colors, and their `soft-*` and `outline-*` forms. */
export type BadgeVariant = NonNullable<BadgeRecipe["variant"]>;

/** The text size and padding: `sm`, `default` or `lg`. */
export type BadgeSize = NonNullable<BadgeRecipe["size"]>;

/**
 * A `<span>` builder: what `Badge` accepts as `element`, from the consumer's `h.span`, and what it
 * returns.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 */
export type BadgeElement<Msg, R = never> = TagBuilder<Msg, R, "span">;

/**
 * Options for `Badge`.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 */
export type BadgeOptions<Msg, R> = {
  /** The consumer's `h.span`, to stack a part on it. `h.span` when left out. */
  readonly element?: BadgeElement<Msg, R> | undefined;
  /**
   * The fill and text color. The status colors come filled, as `soft-*` on a tinted surface, and as
   * `outline-*` in the border and text. `destructive` draws the theme's error color. `default` when
   * left out.
   */
  readonly variant?: BadgeVariant | undefined;
  /** The text size and padding. `default` when left out. */
  readonly size?: BadgeSize | undefined;
};

/**
 * Fuse's Badge. It returns the `<span>` builder, so the consumer chains the label on the result.
 * Without a label, the badge draws nothing.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - The `variant`, `size` and `element`.
 * @returns The `<span>` builder.
 */
export const Badge = <Msg, R = never>(
  h: { readonly span: BadgeElement<Msg> },
  options: BadgeOptions<Msg, R> = {}
): BadgeElement<Msg, R> => {
  const base: BadgeElement<Msg, R> = options.element ?? h.span;
  return styled(
    base.attr("data-slot", "badge"),
    badgeVariants({ variant: options.variant ?? "default", size: options.size ?? "default" })
  ).forward((node) => node.attr("data-skeleton-part", "badge"));
};
