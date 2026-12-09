/**
 * Fuse's DescriptionList for Effect UI: a semantic `<dl>` of terms and their details.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, built in the shape of the kit's `Separator`. `DescriptionList` holds
 *   one view function per part: each takes the consumer's `h` and an optional `element`, and
 *   returns the builder, so the consumer chains attributes and children on the result.
 * - Parts: `Root` (`<div>`), `Heading` (an `<h2>`, or another heading), `Content` (`<dl>`), `Item`
 *   (`<div>`), `Term` (`<dt>`) and `Details` (`<dd>`), with React Fuse's `description-list-*` slots
 *   and core's classes. `Content` writes `data-layout`, and `data-dividers="false"` for a list
 *   without rules, as React Fuse does.
 * - Layout: `Content`'s `layout` is `responsive` or `inline`, and `dividers` turns a responsive
 *   list's rules off. Wrap each term and its details in an `Item`, as HTML allows around one
 *   name-value group.
 * - The list holds no state, focus or form value.
 *
 * **Decided differences from React Fuse**
 *
 * - React Fuse's `Heading` takes a `render` element for another outline level. Here the consumer
 *   passes the heading's builder, such as `h.h3`, as `DescriptionList.Heading`'s `element`, which
 *   keeps the level-2 type.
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

import { elementPart } from "./internal/element-part";
import { attributed, styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

type HeadingTag = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";

/**
 * The `element` a part takes, of the part's tag.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 * @template T - The part's tag.
 */
export type DescriptionListPartOptions<Msg, R, T extends keyof HTMLElementTagNameMap> = {
  /** The consumer's builder, to stack the part on it. The part's own tag when left out. */
  readonly element?: TagBuilder<Msg, R, T> | undefined;
};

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
 * The `<div>` around the heading and the list.
 *
 * @template Msg - The message the root's children send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - `element`, the consumer's `h.div`.
 * @returns The `<div>` builder.
 */
const Root = <Msg, R = never>(
  h: Html.H<Msg>,
  options: DescriptionListPartOptions<Msg, R, "div"> = {}
): TagBuilder<Msg, R, "div"> => attributed(options.element ?? h.div, { "data-slot": "description-list" });

const drawHeading = <B extends View.PartTarget<HeadingTag>>(element: B): ReturnType<B["attr"]> =>
  styled(element, descriptionListHeadingClass, { "data-slot": "description-list-heading" });

/**
 * The list's heading, drawn in the level-2 type whatever its level. Pass the heading builder whose
 * level fits the list's place in the outline, such as `h.h3`.
 *
 * @template Msg - The message the heading's handlers send.
 * @template R - The heading's requirements.
 * @template T - The heading's tag.
 * @param h - The consumer's view helper.
 * @param options - `element`, `h.h2` when left out.
 * @returns The heading's builder.
 */
const Heading = elementPart<"h2", unknown, HeadingTag>((h) => h.h2, drawHeading);

/**
 * The `<dl>`, drawn as the list in its layout.
 *
 * @template Msg - The message the list's children send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - `element`, the consumer's `h.dl`, the `layout` and `dividers`.
 * @returns The `<dl>` builder.
 */
const Content = <Msg, R = never>(
  h: Html.H<Msg>,
  options: DescriptionListPartOptions<Msg, R, "dl"> & DescriptionListContentOptions = {}
): TagBuilder<Msg, R, "dl"> => {
  const { layout = "responsive", dividers = true } = options;
  const list = styled(options.element ?? h.dl, descriptionListContentClass(layout), {
    "data-slot": "description-list-content",
    "data-layout": layout,
  });
  // Rules are the responsive default, so only their absence is written, as React Fuse does.
  return dividers ? list : list.attr("data-dividers", "false");
};

/**
 * The `<div>` around one term and its details.
 *
 * @template Msg - The message the item's children send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - `element`, the consumer's `h.div`, such as `h.div.key(term)`.
 * @returns The `<div>` builder.
 */
const Item = <Msg, R = never>(
  h: Html.H<Msg>,
  options: DescriptionListPartOptions<Msg, R, "div"> = {}
): TagBuilder<Msg, R, "div"> =>
  styled(options.element ?? h.div, descriptionListItemClass, { "data-slot": "description-list-item" });

/**
 * The `<dt>`, drawn as a term.
 *
 * @template Msg - The message the term's children send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - `element`, the consumer's `h.dt`.
 * @returns The `<dt>` builder.
 */
const Term = <Msg, R = never>(
  h: Html.H<Msg>,
  options: DescriptionListPartOptions<Msg, R, "dt"> = {}
): TagBuilder<Msg, R, "dt"> =>
  styled(options.element ?? h.dt, descriptionListTermClass, { "data-slot": "description-list-term" });

/**
 * The `<dd>`, drawn as a term's details.
 *
 * @template Msg - The message the details' children send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - `element`, the consumer's `h.dd`.
 * @returns The `<dd>` builder.
 */
const Details = <Msg, R = never>(
  h: Html.H<Msg>,
  options: DescriptionListPartOptions<Msg, R, "dd"> = {}
): TagBuilder<Msg, R, "dd"> =>
  styled(options.element ?? h.dd, descriptionListDetailsClass, { "data-slot": "description-list-details" });

/** The DescriptionList and its parts. */
export const DescriptionList = { Root, Heading, Content, Item, Term, Details };
