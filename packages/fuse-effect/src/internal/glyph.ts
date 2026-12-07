import type * as Html from "effect/ui/html/Html";

import { GLYPH_VIEW_BOX } from "@elmeragroup/fuse-core/icons/glyphs";

// A plain record, because the SVG vocabulary lists no `focusable`, which React Fuse writes, and
// `attrs` checks a record's keys only when they are known. These are the attributes Phosphor's SSR
// base writes and the decorative pair Fuse's icon adapter adds to an untitled icon.
const SVG_ATTRIBUTES = Object.fromEntries([
  ["xmlns", "http://www.w3.org/2000/svg"],
  ["width", "1em"],
  ["height", "1em"],
  ["fill", "currentColor"],
  ["viewBox", GLYPH_VIEW_BOX],
  ["aria-hidden", "true"],
  ["focusable", "false"],
]);

/**
 * A decorative `<svg>` of one core glyph, as Fuse's icon adapter draws an untitled icon.
 *
 * @param h - The consumer's view helper.
 * @param path - The glyph's path data, from core's glyphs.
 * @param className - The glyph's classes.
 * @returns The `<svg>`.
 */
export const glyph = <Msg>(h: Html.H<Msg>, path: string, className?: string) =>
  h.svg.attrs(SVG_ATTRIBUTES).class(className).children(h.path.attr("d", path));
