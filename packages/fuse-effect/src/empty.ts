/**
 * Fuse's Empty for Effect UI: a centered empty state, in Fuse's empty recipe.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, built in the shape of the kit's `Separator`. Each part is a view
 *   function that takes the consumer's `h` and an optional `element` of the part's tag, and returns
 *   the builder, so the consumer chains children on the result. It has no state.
 * - Parts: `empty`, `empty-header`, `empty-media` with `data-variant`, `empty-title`,
 *   `empty-description` and `empty-content`, as React Fuse's `Empty.Root` to `Empty.Content` write
 *   them, on the same tags.
 * - Corner: the root publishes `--inner-corner`, its corner less its border and padding, for
 *   parts that round with `rounded-inner`.
 * - Skeleton: Media writes `data-skeleton-part="empty-media"` over the consumer's, as React Fuse
 *   does.
 */
import { emptyMediaVariants, emptyVariants } from "@elmeragroup/fuse-core/components/empty/empty-variants";

import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

const styles = emptyVariants();

/** The root's frame: `default`, `outline` or `outline-dashed`. */
export type EmptyVariant = NonNullable<NonNullable<Parameters<typeof emptyVariants>[0]>["variant"]>;

/** The media's box: `default` for an illustration, or `icon`. */
export type EmptyMediaVariant = NonNullable<NonNullable<Parameters<typeof emptyMediaVariants>[0]>["variant"]>;

/**
 * The options of a part drawn on the consumer's builder of tag `T`.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 * @template T - The part's tag.
 */
export type EmptyPartOptions<Msg, R, T extends "div" | "p"> = {
  /** The consumer's builder, to stack a part on it. `h.div`, or `h.p` for the description, when left out. */
  readonly element?: TagBuilder<Msg, R, T> | undefined;
};

/** A part with no options of its own, drawn on `T` with `slot` and the recipe's `recipe` class. */
const part =
  <T extends "div" | "p">(tag: T, slot: string, recipe: string) =>
  <Msg, R = never>(
    h: { readonly [K in T]: TagBuilder<Msg, never, K> },
    options: EmptyPartOptions<Msg, R, T> = {}
  ): TagBuilder<Msg, R, T> => {
    const base: TagBuilder<Msg, R, T> = options.element ?? h[tag];
    return styled(base, recipe, { "data-slot": slot });
  };

/**
 * The empty state's parts.
 *
 * - `Root`: the centered frame. `variant` `outline` draws a border around it, and `outline-dashed`
 *   a dashed one.
 * - `Header`: the media, title and description, centered above the content. A word wider than the
 *   Empty, such as a URL, breaks inside it.
 * - `Media`: the illustration or icon above the title. `variant` `icon` is a muted square that
 *   sizes a bare glyph to 24px.
 * - `Title`: the empty state's title.
 * - `Description`: a `<p>` under the title. A link inside is underlined.
 * - `Content`: the actions below the header, such as a button that creates the first item.
 */
export const Empty = {
  Root: <Msg, R = never>(
    h: { readonly div: TagBuilder<Msg, never, "div"> },
    options: EmptyPartOptions<Msg, R, "div"> & { readonly variant?: EmptyVariant | undefined } = {}
  ): TagBuilder<Msg, R, "div"> => {
    const base: TagBuilder<Msg, R, "div"> = options.element ?? h.div;
    return styled(base, emptyVariants({ variant: options.variant ?? "default" }).root(), {
      "data-slot": "empty",
    });
  },
  Header: part("div", "empty-header", styles.header()),
  Media: <Msg, R = never>(
    h: { readonly div: TagBuilder<Msg, never, "div"> },
    options: EmptyPartOptions<Msg, R, "div"> & { readonly variant?: EmptyMediaVariant | undefined } = {}
  ): TagBuilder<Msg, R, "div"> => {
    const variant = options.variant ?? "default";
    const base: TagBuilder<Msg, R, "div"> = options.element ?? h.div;
    return styled(base, emptyMediaVariants({ variant }), {
      "data-slot": "empty-media",
      "data-variant": variant,
    }).forward((node) => node.attr("data-skeleton-part", "empty-media"));
  },
  Title: part("div", "empty-title", styles.title()),
  Description: part("p", "empty-description", styles.description()),
  Content: part("div", "empty-content", styles.content()),
};
