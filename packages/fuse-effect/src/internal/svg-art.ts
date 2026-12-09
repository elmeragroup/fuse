import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import { instanceIds, svgValueText } from "@elmeragroup/fuse-core/icons/svg-art";
import type { LocalId, SvgArt, SvgAttributes, SvgElement } from "@elmeragroup/fuse-core/icons/svg-art";

import { withForward } from "./styled";

/** An attribute record as text, with each id the artwork defines named by `idOf`. */
export const svgText = (attributes: SvgAttributes, idOf: (id: LocalId) => string): Record<string, string> =>
  Object.fromEntries(Object.entries(attributes).map(([name, value]) => [name, svgValueText(value, idOf)]));

/** A message-free builder for one of an artwork's tags, which no view helper gives. */
const decorative = (tag: string) => new Html.Element<never, never, Html.SvgEvents, Element, string>(tag);

/** One of an artwork's elements, with its children, as a builder that sends nothing. */
const element = (
  [tag, attributes, ...children]: SvgElement,
  idOf: (id: LocalId) => string
): Html.Element<never, never, Html.SvgEvents, Element, string> =>
  decorative(tag)
    .attrs(svgText(attributes, idOf))
    .children(...children.map((child) => element(child, idOf)));

/**
 * Draws on the caller's `<svg>` builder when it is built: each of `defaults` the caller left
 * unwritten, so the caller's own attributes win as a React caller's props do, then the title, if
 * any, then `children`, after the caller's children.
 *
 * @param element - The caller's `<svg>` builder, such as `h.svg.class("size-5")`.
 * @param defaults - The attributes the drawing writes, in order.
 * @param title - The accessible name, drawn as the drawing's first child.
 * @param children - The drawing, which sends nothing.
 * @returns The builder, typed as the caller's.
 */
export const drawOn = <B extends View.PartTarget<"svg">>(
  element: B,
  defaults: Readonly<Record<string, string>>,
  title: string | undefined,
  children: ReadonlyArray<View.Input<never, never>>
): ReturnType<B["attr"]> =>
  withForward(element, (node) => ({
    // Write `defaults` before the caller's attributes so serialized `<svg>` attribute order matches React Fuse.
    attrs: { ...defaults, ...node.elementAttrs },
    append: title ? [decorative("title").children(title), ...children] : children,
  }));

/**
 * The drawing's children, each id named for the instance `key`, or as the artwork writes it when
 * `key` is `undefined`.
 */
export const artChildren = (
  art: SvgArt,
  key: string | undefined
): ReadonlyArray<View.Input<never, never>> => {
  const idOf = instanceIds(key);
  return art.children.map((child) => element(child, idOf));
};

/**
 * One drawn instance of an artwork that defines ids, so its ids are its own: the component's path,
 * which `p.id` turns into an id, is distinct for every instance. Give two instances in one view
 * distinct `key`s.
 */
export const ArtInstance = Html.component({
  name: "FuseArtInstance",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  parts: (p) => ({ key: p.id("art") }),
});
