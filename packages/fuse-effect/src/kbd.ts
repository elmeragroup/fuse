/**
 * Fuse's Kbd for Effect UI: one key cap, and `KbdGroup`, the caps of one combination, in Fuse's
 * kbd recipe.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, built on the consumer's `h.kbd` in the shape of the kit's
 *   `Separator`. Each is a view function that returns the builder, so the consumer chains the key
 *   as children on the result.
 * - Parts: `kbd` and `kbd-group`, as React Fuse writes them. A group is an outer `<kbd>` around the
 *   caps, which is how HTML marks keys pressed together.
 * - Skeleton: a cap writes `data-skeleton-part="kbd"` over the consumer's, as React Fuse does.
 * - Screen readers read the cap. Set `aria-hidden="true"` when it only repeats a shortcut its
 *   control declares in `aria-keyshortcuts`. Kbd never detects the platform.
 */
import { kbdVariants } from "@elmeragroup/fuse-core/components/kbd/kbd-variants";

import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

const styles = kbdVariants();

/**
 * A `<kbd>` builder: what `Kbd` and `KbdGroup` accept as `element`, from the consumer's `h.kbd`,
 * and what they return.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 */
export type KbdElement<Msg, R = never> = TagBuilder<Msg, R, "kbd">;

/**
 * Options for `Kbd` and `KbdGroup`.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 */
export type KbdOptions<Msg, R> = {
  /** The consumer's `h.kbd`, to stack a part on it. `h.kbd` when left out. */
  readonly element?: KbdElement<Msg, R> | undefined;
};

/**
 * One key cap, such as `Esc`. It returns the `<kbd>` builder, so the consumer chains the key as
 * its children. The cap keeps its key on one line.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - The element.
 * @returns The `<kbd>` builder.
 */
export const Kbd = <Msg, R = never>(
  h: { readonly kbd: KbdElement<Msg> },
  options: KbdOptions<Msg, R> = {}
): KbdElement<Msg, R> => {
  const base: KbdElement<Msg, R> = options.element ?? h.kbd;
  return styled(base.attrs({ "data-slot": "kbd" }), styles.cap()).forward((node) =>
    node.attr("data-skeleton-part", "kbd")
  );
};

/**
 * A key combination, such as `⌘` and `K`: an outer `<kbd>` around `Kbd` caps. In an InputGroup
 * addon, make the group, or a lone cap, the addon's direct child, so the caps round with the
 * addon's inner corner.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - The element.
 * @returns The `<kbd>` builder.
 */
export const KbdGroup = <Msg, R = never>(
  h: { readonly kbd: KbdElement<Msg> },
  options: KbdOptions<Msg, R> = {}
): KbdElement<Msg, R> => {
  const base: KbdElement<Msg, R> = options.element ?? h.kbd;
  return styled(base.attrs({ "data-slot": "kbd-group" }), styles.group());
};
