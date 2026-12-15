/**
 * Fuse's Link for Effect UI: a text link that sits in a sentence and takes its type, in Fuse's link
 * recipe.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, built on the consumer's `h.a` in the shape of the kit's `Separator`.
 *   It is a view function that returns the builder, so the consumer chains `href`, children and
 *   other attributes on the result.
 * - Parts: `link`, as React Fuse writes it. It adds no markup.
 * - Router: pass the router's anchor as `element`, such as a route's link part drawn on `h.a`, where
 *   React Fuse takes it as `render`. The router handles the click.
 * - Classes: a class on the element merges after the recipe's and wins a conflict, as a `render`
 *   element's `className` does in React Fuse.
 */
import { linkVariants } from "@elmeragroup/fuse-core/components/link/link-variants";
import type { TextColorProps } from "@elmeragroup/fuse-core/styles/typography-fragments";

import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

type LinkRecipe = NonNullable<Parameters<typeof linkVariants>[0]>;

/**
 * An `<a>` builder: what `Link` accepts as `element`, from the consumer's `h.a`, and what it
 * returns.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 */
export type LinkElement<Msg, R = never> = TagBuilder<Msg, R, "a">;

/**
 * Options for `Link`: the recipe axes and the element.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 */
export type LinkOptions<Msg, R> = TextColorProps<LinkRecipe["variant"]> & {
  /** The consumer's `h.a`, or the router's anchor drawn on it. `h.a` when left out. */
  readonly element?: LinkElement<Msg, R> | undefined;
  /**
   * How a user tells the link from its sentence. `"always"` underlines at rest in the text's color
   * and doubles the line's thickness on hover. Keep it in running text, where nothing else marks
   * the link. `"hover"` underlines only on hover, for a place that already reads as links, such as a
   * row of footer links. `"none"` draws no underline at rest or on hover, for a link its place
   * marks at rest, such as a card title or a nav item. `"always"` when left out.
   */
  readonly underline?: LinkRecipe["underline"];
  /** The link's own weight. Unset, the link takes the weight of its sentence. */
  readonly weight?: LinkRecipe["weight"];
  /**
   * Cuts a long link to its container's width with an ellipsis. Give the link a box to fit, such
   * as a flex row with a set width, and keep the full text in reach.
   */
  readonly truncate?: LinkRecipe["truncate"];
};

/**
 * Fuse's Link. It returns the `<a>` builder, with `data-slot="link"` and the recipe's classes. Name
 * the destination in the link text, and use a Button for an action.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - The recipe axes and `element`.
 * @returns The `<a>` builder.
 */
export const Link = <Msg, R = never>(
  h: { readonly a: LinkElement<Msg> },
  options: LinkOptions<Msg, R> = {}
): LinkElement<Msg, R> => {
  const { element, variant = "default", underline = "always", weight, truncate = false } = options;
  const base: LinkElement<Msg, R> = element ?? h.a;
  return styled(base.attrs({ "data-slot": "link" }), linkVariants({ variant, underline, weight, truncate }));
};
