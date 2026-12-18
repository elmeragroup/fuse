/**
 * Fuse's Text for Effect UI: a paragraph of body text, or another text element, in Fuse's text
 * recipe.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, built on the consumer's builder in the shape of the kit's
 *   `Separator`. It is a view function that returns the builder, so the consumer chains children
 *   and attributes on the result.
 * - Parts: `text`, as React Fuse writes it. It adds no markup.
 * - Element: `element` takes any tag's builder, `h.p` when left out. It stands for both React
 *   Fuse's `elementType` and its `render`.
 * - Classes: a class on the element merges after the recipe's and wins a conflict, as
 *   `className` does.
 */
import type * as View from "effect/ui/View";

import { textVariants } from "@elmeragroup/fuse-core/components/text/text-variants";
import type { TextColorProps } from "@elmeragroup/fuse-core/styles/typography-fragments";

import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

type TextRecipe = NonNullable<Parameters<typeof textVariants>[0]>;

/**
 * The recipe axes `Text` takes, each documented as React Fuse's Text documents it. `Span` takes
 * them all, and its `truncate` has a behavior and a JSDoc of its own.
 */
export type TextAxes = TextColorProps<TextRecipe["variant"]> & {
  /**
   * The font size. In dense and comfortable documents, `sm` is 12px and 14px,
   * `default` is 14px and 16px, and `lg` is 16px and 18px. `xs` stays at 12px.
   * Descendants take the same font size. Descendants without their own line height
   * inherit the Text's, so a `<strong>` inside keeps the paragraph's type.
   */
  readonly size?: TextRecipe["size"];
  /** The font weight. `bold` renders at the medium weight, which caps body text weight. */
  readonly weight?: TextRecipe["weight"];
  /**
   * Whether the text stays on one line and ends in an ellipsis where it overflows. The ellipsis
   * needs a box of limited width that holds the text inline: a block such as the default `p`, a
   * flex or grid item, an inline block or a table cell. A Text that is itself a flex or grid
   * container clips its text without an ellipsis. An inline element, such as `h.span` in running
   * text, does not clip; use `Span` there.
   */
  readonly truncate?: TextRecipe["truncate"];
  /** The alignment: `left`, `center`, `right` or `justify`. */
  readonly align?: TextRecipe["align"];
};

/**
 * Options for `Text`: the recipe axes, and the element when one is given.
 *
 * @template E - The element's type, `undefined` for none.
 */
export type TextOptions<E = undefined> = TextAxes & {
  /**
   * The consumer's builder, of any tag, such as `h.span` or `h.div`. `h.p` when left out. Only `h1`
   * to `h6`, `p`, `div` and `li` set an overflow wrap. Another tag, such as `span` or `strong`,
   * inherits `overflow-wrap` and breaks a long word as the text around it does.
   */
  readonly element?: E;
  /**
   * The line height. Without `leading`, `sm`, `default` and `lg` follow document density.
   * They use 16px, 20px and 24px in dense documents and 20px, 24px and 28px in comfortable
   * documents. `xs` uses 16px at both densities. `xl` and `2xl` use `relaxed`. A leading or
   * size class on the element replaces the size's line height too.
   */
  readonly leading?: TextRecipe["leading"];
};

/**
 * Fuse's Text. It returns the builder, with `data-slot="text"` and the recipe's classes, so the
 * consumer chains children on the result: `h.p`'s when no element is given, else the element's own.
 *
 * @template Msg - The message the element's handlers send.
 * @template B - The element's builder.
 * @param h - The consumer's view helper.
 * @param options - The recipe axes and `element`.
 * @returns The builder.
 */
export function Text<Msg>(
  h: { readonly p: TagBuilder<Msg, never, "p"> },
  options?: TextOptions
): TagBuilder<Msg, never, "p">;
export function Text<Msg, B extends View.PartTarget<string>>(
  h: { readonly p: TagBuilder<Msg, never, "p"> },
  options: TextOptions<B> & { readonly element: B }
): ReturnType<B["attr"]>;
export function Text<Msg, B extends View.PartTarget<string>>(
  h: { readonly p: TagBuilder<Msg, never, "p"> },
  options: TextOptions<B | undefined> = {}
): ReturnType<B["attr"]> | TagBuilder<Msg, never, "p"> {
  const { element, variant = "default", size = "default", weight = "normal", ...recipe } = options;
  const classes = textVariants({ ...recipe, variant, size, weight });
  const slot = { "data-slot": "text", "data-size": size };
  return element === undefined ? styled(h.p, classes, slot) : styled(element, classes, slot);
}
