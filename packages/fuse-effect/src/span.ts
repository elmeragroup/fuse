/**
 * Fuse's Span for Effect UI: an inline `span` with Text's type axes, in Fuse's span recipe.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, built on the consumer's `h.span` in the shape of the kit's
 *   `Separator`. It is a view function that returns the builder, so the consumer chains children
 *   and attributes on the result.
 * - Parts: `span`, as React Fuse writes it. It adds no markup.
 * - Element: `element` stacks a part on the span, where React Fuse's `render` replaces the host
 *   element.
 * - Classes: a class on the element merges after the recipe's and wins a conflict, as
 *   `className` does.
 */
import { spanVariants } from "@elmeragroup/fuse-core/components/span/span-variants";

import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";
import type { TextAxes } from "./text";

/**
 * A `<span>` builder: what `Span` accepts as `element`, from the consumer's `h.span`, and what it
 * returns.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 */
export type SpanElement<Msg, R = never> = TagBuilder<Msg, R, "span">;

/**
 * Options for `Span`: Text's recipe axes with Span's own `truncate`, the line height and the
 * element.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 */
export type SpanOptions<Msg, R> = Omit<TextAxes, "truncate"> & {
  /** The consumer's `h.span`, to stack a part on it. `h.span` when left out. */
  readonly element?: SpanElement<Msg, R> | undefined;
  /**
   * The line height. Span defaults to `snug`, Tailwind's 1.375 ratio, at every size. It does not
   * take the density's body line height, as a Text without `leading` does.
   */
  readonly leading?: NonNullable<Parameters<typeof spanVariants>[0]>["leading"];
  /**
   * Whether the text stays on one line and ends in an ellipsis where it overflows. A truncating
   * Span is an inline block no wider than its nearest block, such as the paragraph. An inline
   * parent, such as a Link, does not cap it. In running text a long one moves to its own line and
   * truncates at that width. The line can break before the Span, so keep brackets and quotes
   * inside it. A Span takes a Link's underline only as the Link's direct child, so put a `strong`
   * or other emphasis inside the Span, not between the Link and the Span. While focus is inside
   * the Span, the Span scrolls to the focused element. Set `title` to the full text.
   */
  readonly truncate?: NonNullable<Parameters<typeof spanVariants>[0]>["truncate"];
};

/**
 * Fuse's Span. It returns the `<span>` builder, with `data-slot="span"` and the recipe's classes,
 * so the consumer chains children on the result.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - The recipe axes and `element`.
 * @returns The `<span>` builder.
 */
export const Span = <Msg, R = never>(
  h: { readonly span: SpanElement<Msg> },
  options: SpanOptions<Msg, R> = {}
): SpanElement<Msg, R> => {
  const {
    element,
    variant = "default",
    size = "default",
    leading = "snug",
    weight = "normal",
    ...recipe
  } = options;
  const base: SpanElement<Msg, R> = element ?? h.span;
  return styled(
    base.attrs({ "data-slot": "span", "data-size": size }),
    spanVariants({ ...recipe, variant, size, leading, weight })
  );
};
