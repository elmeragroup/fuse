/**
 * Fuse's Link for Effect UI: a text link that sits in a sentence and takes its type, in Fuse's link
 * recipe.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, built on Effect UI's `Html` as the kit builds its own. It is a view
 *   function that takes the consumer's `h` and options and returns a builder, so the consumer
 *   chains `href`, children and other attributes on the result. It keeps no state.
 * - Element: Link draws on the consumer's `element`, an `<a>` or a `<button>` builder, and returns
 *   that builder's own type. Left out, it draws on `h.a`, the tag React Fuse renders.
 * - Parts: `link`, as React Fuse writes it. It adds no markup.
 * - Router: pass the router's anchor as `element`, such as a route's link part drawn on `h.a`, where
 *   React Fuse takes it as `render`. The router handles the click.
 * - Action: for an action inside a sentence, pass the consumer's `h.button` as `element`, where
 *   React Fuse takes `<button type="button" />` as `render`. Link returns the `<button>` builder,
 *   so the consumer chains its click on the result.
 * - Disabled: a button with `disabled`, or an element with `aria-disabled="true"`, dims to 50%
 *   under the `not-allowed` cursor and keeps still on hover, as React Fuse's does. A link takes no
 *   `disabled`, so an element with `aria-disabled="true"` also cancels its activation, as React
 *   Fuse's does: a click or Enter neither follows the link nor sends the click message, and a
 *   middle-click opens no new tab.
 * - Focus: the link or button takes focus in the browser's order, and keyboard focus draws Fuse's
 *   shared ring, as in React Fuse.
 * - Classes: a class on the element merges after the recipe's and wins a conflict, as a `render`
 *   element's `className` does in React Fuse.
 *
 * **Decided differences from React Fuse**
 *
 * - Forms: `Link` gives a `<button>` `type="button"` unless the element names its own type, so it
 *   submits no form by accident. React Fuse renders the `render` element's `type` as the consumer
 *   wrote it.
 * - Disabled handlers: on an element with `aria-disabled="true"`, the guard replaces the
 *   consumer's `click` and `auxclick` handlers with handlers that send nothing and prevent the
 *   default. React Fuse skips the handlers merged onto `Link` and still runs a handler on the
 *   `render` element itself.
 * - Composed with another part: in React Fuse, set `disabled` on `Dialog.Trigger`. In Effect UI,
 *   `dialog.trigger` reads the button's native `disabled` when it takes the builder, and its click
 *   runs on its own layer, which the guard does not replace. So `aria-disabled="true"` alone still
 *   lets a click, Enter or Space open the dialog. Write the native `disabled` on the button before
 *   the part: `Link(h, { element: dialog.trigger(h.button.attr("disabled", "")) })`.
 * - Children: a child that handles its own click takes the click before the link. The child sends
 *   its message and the link navigates, so keep click handlers off the children of a link marked
 *   `aria-disabled="true"`. In React Fuse, the child's `onClick` runs first. When the click
 *   bubbles to `Link`, the guard cancels navigation.
 */
import type * as View from "effect/ui/View";

import { linkVariants } from "@elmeragroup/fuse-core/components/link/link-variants";
import type { TextColorProps } from "@elmeragroup/fuse-core/styles/typography-fragments";

import { elementPart } from "./internal/element-part";
import { guardAriaDisabled, styled, withButtonType } from "./internal/styled";

type LinkRecipe = NonNullable<Parameters<typeof linkVariants>[0]>;

/** The tags `Link` draws: an anchor for a destination, a button for an action. */
type LinkTag = "a" | "button";

/** The recipe axes `Link` takes. */
type LinkAxes = TextColorProps<LinkRecipe["variant"]> & {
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
 * Options for `Link`: the recipe axes and the element.
 *
 * @template E - The element's builder, `undefined` for none.
 */
export type LinkOptions<E = undefined> = LinkAxes & {
  /**
   * The consumer's `h.a`, or the router's anchor drawn on it. `h.a` when left out. For an action
   * inside a sentence, pass the consumer's `h.button`. Link draws the button as text in the
   * sentence's type, and a screen reader announces a button. The button is one box that moves to
   * the next line whole, so keep its label to a few words. Set `disabled` on the button to dim it
   * and keep it still on hover. A link takes no `disabled`, so mark an unavailable one
   * `aria-disabled="true"`. It dims the same way, and a click or Enter neither follows the link nor
   * sends its click message. A middle-click opens no new tab. Keep click handlers off the link's
   * children, because a child that handles its own click takes it before the link. A dialog's
   * trigger still opens its dialog from a button marked only `aria-disabled="true"`, so write the
   * native `disabled` on the button before that part takes it, as in
   * `dialog.trigger(h.button.attr("disabled", ""))`.
   */
  readonly element?: E | undefined;
};

const drawLink = <B extends View.PartTarget<LinkTag>>(
  element: B,
  options: LinkAxes | undefined
): ReturnType<B["attr"]> =>
  withButtonType(
    guardAriaDisabled(
      styled(
        element,
        linkVariants({
          variant: options?.variant ?? "default",
          underline: options?.underline ?? "always",
          weight: options?.weight,
          truncate: options?.truncate ?? false,
        }),
        { "data-slot": "link" }
      )
    )
  );

/**
 * Fuse's Link. It returns the element's builder, with `data-slot="link"` and the recipe's classes.
 * Name the destination in the link text. For an action, use a Button, or inside a sentence pass a
 * `<button>` builder as `element`.
 *
 * @template Msg - The message the element's handlers send.
 * @template B - The consumer's builder, an `<a>` or a `<button>`.
 * @param h - The consumer's view helper.
 * @param options - The recipe axes and `element`, `h.a` when left out.
 * @returns The builder, styled, with `type="button"` on a `<button>` that names no type.
 */
export const Link = elementPart<"a", LinkAxes, LinkTag>((h) => h.a, drawLink);
