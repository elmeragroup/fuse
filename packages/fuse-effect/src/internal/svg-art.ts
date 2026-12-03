import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as View from "effect/ui/View";

import { instanceIds, svgValueText } from "@elmeragroup/fuse-core/icons/svg-art";
import type { LocalId, SvgArt, SvgAttributes, SvgElement } from "@elmeragroup/fuse-core/icons/svg-art";

/** An attribute record as text, with each id the artwork defines named by `idOf`. */
export const svgText = (attributes: SvgAttributes, idOf: (id: LocalId) => string): Record<string, string> =>
  Object.fromEntries(Object.entries(attributes).map(([name, value]) => [name, svgValueText(value, idOf)]));

const element = <Msg>(
  h: Html.H<Msg>,
  [tag, attributes, ...children]: SvgElement,
  idOf: (id: LocalId) => string
) =>
  h
    .el(tag)
    .attrs(svgText(attributes, idOf))
    .children(...children.map((child): View.Node<Msg> => View.build(element(h, child, idOf), [])));

/**
 * Draws on the caller's `<svg>` builder: `defaults` first, so the caller's own attributes win as a
 * React caller's props do, then the title, if any, then `children`.
 *
 * @param element - The caller's `<svg>` builder, such as `h.svg.class("size-5")`.
 * @param defaults - The attributes the drawing writes, in order.
 * @param title - The accessible name, drawn as the first child.
 * @param children - The drawing.
 * @returns The builder, typed as the caller's.
 */
export function drawOn<Msg, B extends View.PartTarget<"svg">>(
  h: Html.H<Msg>,
  element: B,
  defaults: Readonly<Record<string, string>>,
  title: string | undefined,
  children: ReadonlyArray<View.Node<Msg>>
): ReturnType<B["attr"]> {
  if (!(element instanceof View.ElementBuilder))
    throw new Error("An icon takes an element builder, such as h.svg");
  const titled = title ? [View.build(h.el("title").children(title), [])] : [];
  const drawn = View.withContent(element, [...titled, ...children]).forward((node) =>
    node.attrs({ ...defaults, ...node.elementAttrs })
  );
  // SAFETY: `forward` and `children` return a copy of the same builder class and tag, which is the
  // builder's `this`, the type its `attr` returns.
  return drawn as ReturnType<B["attr"]>;
}

/**
 * The drawing's children as nodes, each id named for the instance `key`, or as the artwork writes
 * it when `key` is `undefined`.
 */
export const artChildren = <Msg>(
  h: Html.H<Msg>,
  art: SvgArt,
  key: string | undefined
): ReadonlyArray<View.Node<Msg>> => {
  const idOf = instanceIds(key);
  return art.children.map((child) => View.build(element(h, child, idOf), []));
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
