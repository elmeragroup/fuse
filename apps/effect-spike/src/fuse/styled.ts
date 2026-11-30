// @effect-diagnostics experimentalApiUsage:off -- @effect/ui and @effect/ui-kit mark every export experimental, and this spike exists to try them
import type { Html } from "@effect/ui/html";

import { cn } from "@elmeragroup/fuse/recipe-catalog";

/**
 * The consumer's builder for one HTML tag, such as `h.button`, `h.button.class("x")` or
 * `field.control(h.button)`: the type a kit part takes for that tag.
 *
 * A builder generic over any `ElementBuilder` cannot be styled: `forward` hands its hook
 * `View.WithRequirements<B, never>`, which stays unresolved for a free `B`, so the hook cannot read
 * `node.elementAttrs` or call `node.attr`. Fixing the tag resolves it.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 * @template T - The tag.
 */
export type TagBuilder<Msg, R, T extends keyof HTMLElementTagNameMap> = Html.Element<
  Msg,
  R,
  Html.EventsOf<T>,
  HTMLElementTagNameMap[T],
  T
>;

/**
 * Registers a `forward` hook that writes `class` as the recipe merged with the element's own class
 * through `cn`, so a consumer class that conflicts with a recipe class wins. The hook reads the
 * class when the element is built, so a class chained after this call is merged too.
 *
 * A hook the consumer registers on the builder before this one runs after it, so a class written
 * there replaces the merge instead of joining it.
 *
 * @param b - The consumer's builder.
 * @param recipe - The recipe's classes.
 * @returns The builder with the hook, as the kit's own builder methods return it.
 */
export const styled = <Msg, R, T extends keyof HTMLElementTagNameMap>(
  b: TagBuilder<Msg, R, T>,
  recipe: string
) => b.forward((node) => node.attr("class", cn(recipe, node.elementAttrs.class)));
