/**
 * Fuse's DescriptionList for Effect UI: a semantic `<dl>` of terms and their details.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, built in the kit's style on the consumer's builders. `DescriptionList`
 *   takes a `view` that gets the parts, and each part takes the consumer's builder and returns it,
 *   so the consumer chains attributes and children on the result. It returns the view's content.
 * - Parts: `root` (`<div>`), `heading` (an `<h2>`, or another heading), `content` (`<dl>`), `item`
 *   (`<div>`), `term` (`<dt>`) and `details` (`<dd>`), with React Fuse's `description-list-*` slots
 *   and core's classes. `content` writes `data-layout`, and `data-dividers="false"` for a list
 *   without rules, as React Fuse does.
 * - Layout: `content`'s `layout` is `responsive` or `inline`, and `dividers` turns a responsive
 *   list's rules off. Wrap each term and its details in an `item`, as HTML allows around one
 *   name-value group.
 * - The list holds no state, focus or form value.
 *
 * **Decided differences from React Fuse**
 *
 * - React Fuse's `Heading` takes a `render` element for another outline level. Here the consumer
 *   passes the heading's builder, such as `h.h3`, to `heading`, which keeps the level-2 type.
 */
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import {
  descriptionListContentClass,
  descriptionListDetailsClass,
  descriptionListHeadingClass,
  descriptionListItemClass,
  descriptionListTermClass,
} from "@elmeragroup/fuse-core/components/description-list/description-list-classes";
import type { DescriptionListLayout } from "@elmeragroup/fuse-core/components/description-list/description-list-classes";

import { attributed, styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

type Heading = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";

/** How a list's Items sit, and whether a responsive list draws rules between them. */
export type DescriptionListContentOptions = {
  /**
   * How each Item's terms and details sit. `responsive`, the default, stacks the details under the
   * term on phones and sets them in two columns from `sm` up, with a rule between Items. `inline`
   * shares each Item's row between its term and its details, for label and value rows such as a
   * receipt's.
   */
  readonly layout?: DescriptionListLayout | undefined;
  /** Whether a responsive list draws a rule above every Item but the first. `true` when left out. */
  readonly dividers?: boolean | undefined;
};

/**
 * The parts a Fuse description list gives its `view`. Each takes the consumer's builder and
 * returns it.
 *
 * @template Msg - The message the view sends.
 */
export type DescriptionListParts<Msg> = {
  /** The consumer's `h.div`, drawn around the heading and the list. */
  readonly root: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /** The consumer's heading, such as `h.h2`, drawn in the level-2 type whatever its level. */
  readonly heading: <R = never, T extends Heading = Heading>(
    element: TagBuilder<Msg, R, T>
  ) => TagBuilder<Msg, R, T>;
  /** The consumer's `h.dl`, drawn as the list in its layout. */
  readonly content: <R = never>(
    element: TagBuilder<Msg, R, "dl">,
    options?: DescriptionListContentOptions
  ) => TagBuilder<Msg, R, "dl">;
  /** The consumer's `h.div`, drawn around one term and its details. */
  readonly item: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /** The consumer's `h.dt`, drawn as a term. */
  readonly term: <R = never>(element: TagBuilder<Msg, R, "dt">) => TagBuilder<Msg, R, "dt">;
  /** The consumer's `h.dd`, drawn as a term's details. */
  readonly details: <R = never>(element: TagBuilder<Msg, R, "dd">) => TagBuilder<Msg, R, "dd">;
};

const parts = <Msg>(): DescriptionListParts<Msg> => ({
  root: (element) => attributed(element, { "data-slot": "description-list" }),
  heading: (element) =>
    styled(element, descriptionListHeadingClass, { "data-slot": "description-list-heading" }),
  content: (element, options = {}) => {
    const { layout = "responsive", dividers = true } = options;
    const list = styled(element, descriptionListContentClass(layout), {
      "data-slot": "description-list-content",
      "data-layout": layout,
    });
    // Rules are the responsive default, so only their absence is written, as React Fuse does.
    return dividers ? list : list.attr("data-dividers", "false");
  },
  item: (element) => styled(element, descriptionListItemClass, { "data-slot": "description-list-item" }),
  term: (element) => styled(element, descriptionListTermClass, { "data-slot": "description-list-term" }),
  details: (element) =>
    styled(element, descriptionListDetailsClass, { "data-slot": "description-list-details" }),
});

/**
 * Fuse's DescriptionList.
 *
 * @template Msg - The message the view sends.
 * @template RV - What the view requires.
 * @param _h - The consumer's view helper, which types the parts' messages.
 * @param options - The `view` over the parts.
 * @returns The view's content.
 */
export const DescriptionList = <Msg, RV = never>(
  _h: Html.H<Msg>,
  options: { readonly view: (parts: DescriptionListParts<Msg>) => View.Content<NoInfer<Msg>, RV> }
): View.Content<Msg, RV> => options.view(parts<Msg>());
