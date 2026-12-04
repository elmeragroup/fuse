import type * as Html from "effect/ui/html/Html";
import * as View from "effect/ui/View";

import { cn } from "@elmeragroup/fuse-core/styles/cn";

/**
 * The consumer's builder for one HTML tag that takes children, such as `h.button`,
 * `h.button.class("x")` or `field.control(h.button)`: the type a kit part takes for that tag.
 *
 * A builder generic over any element cannot be styled: `forward` hands its hook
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
 * The consumer's builder for one void HTML tag, such as `h.input`.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 * @template T - The tag.
 */
export type VoidTagBuilder<Msg, R, T extends keyof HTMLElementTagNameMap> = Html.VoidElement<
  Msg,
  R,
  Html.EventsOf<T>,
  HTMLElementTagNameMap[T],
  T
>;

/**
 * Styles the builder a part takes, whatever its tag: a tagged builder such as `h.button`, a void
 * one such as `h.input`, or a tagless one such as `h.el("x-field")`. It writes `attributes`, then
 * registers a `forward` hook that writes `class` as the recipe merged with the element's own class
 * through `cn`, so a consumer class that conflicts with a recipe class wins. The hook reads the
 * class when the element is built, so a class chained after this call is merged too. A hook the
 * consumer registers on the builder before this one runs after it, so a class written there
 * replaces the merge instead of joining it. It keeps the builder's own type, as a kit part does.
 *
 * @param element - The consumer's builder.
 * @param recipe - The recipe's classes.
 * @param attributes - The attributes to write first, such as the `data-slot`.
 * @returns The builder with the attributes and the hook, typed as its `attr` returns it.
 */
export const styled = <B extends View.PartTarget<string>>(
  element: B,
  recipe: string,
  attributes: Readonly<Record<string, string>> = {}
): ReturnType<B["attr"]> => {
  // The kit's parts throw on anything but an element builder, so this only fails earlier.
  if (!(element instanceof View.ElementBuilder))
    throw new Error("A part takes an element builder, such as h.div");
  const out = element
    .attrs(attributes)
    .forward((node) => node.attr("class", cn(recipe, node.elementAttrs.class)));
  // SAFETY: `attrs` and `forward` return a copy of the same builder class and tag, which is the
  // builder's `this`, the type its `attr` returns.
  return out as ReturnType<B["attr"]>;
};

/**
 * Writes `attributes`, such as a part's `data-slot`, on the builder a part takes, whatever its tag,
 * for a part the recipe gives no class. It keeps the builder's own type, as `styled` does.
 *
 * @param element - The consumer's builder.
 * @param attributes - The attributes to write.
 * @returns The builder with the attributes, typed as its `attr` returns it.
 */
export const attributed = <B extends View.PartTarget<string>>(
  element: B,
  attributes: Readonly<Record<string, string>>
): ReturnType<B["attr"]> => {
  if (!(element instanceof View.ElementBuilder))
    throw new Error("A part takes an element builder, such as h.div");
  // SAFETY: `attrs` returns a copy of the same builder class and tag, the type its `attr` returns.
  return element.attrs(attributes) as ReturnType<B["attr"]>;
};
