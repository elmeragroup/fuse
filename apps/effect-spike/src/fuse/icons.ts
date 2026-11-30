// @effect-diagnostics experimentalApiUsage:off -- @effect/ui and @effect/ui-kit mark every export experimental, and this spike exists to try them
import type { Html } from "@effect/ui/html";

// Fuse's icons are React components over Phosphor's React package, so no React-free import draws
// them. These are Phosphor 2.1.10's bold `CaretDown` and `X` paths, the weight Fuse's icon adapter
// defaults to, copied with the attributes Phosphor's SSR base writes and the decorative pair Fuse's
// adapter adds to an untitled icon.
const CARET_DOWN =
  "M216.49,104.49l-80,80a12,12,0,0,1-17,0l-80-80a12,12,0,0,1,17-17L128,159l71.51-71.52a12,12,0,0,1,17,17Z";
const X =
  "M208.49,191.51a12,12,0,0,1-17,17L128,145,64.49,208.49a12,12,0,0,1-17-17L111,128,47.51,64.49a12,12,0,0,1,17-17L128,111l63.51-63.52a12,12,0,0,1,17,17L145,128Z";

// A plain record, because the SVG vocabulary lists no `focusable`, which React Fuse writes, and
// `attrs` checks a record's keys only when they are known.
const SVG_ATTRIBUTES = Object.fromEntries([
  ["xmlns", "http://www.w3.org/2000/svg"],
  ["width", "1em"],
  ["height", "1em"],
  ["fill", "currentColor"],
  ["viewBox", "0 0 256 256"],
  ["aria-hidden", "true"],
  ["focusable", "false"],
]);

const glyph = <Msg>(h: Html.H<Msg>, path: string, className: string | undefined) =>
  h.svg.attrs(SVG_ATTRIBUTES).class(className).children(h.path.attr("d", path));

/**
 * The decorative caret Fuse's Accordion trigger draws after its label.
 *
 * @param h - The consumer's view helper.
 * @param className - The caret's classes.
 * @returns The `<svg>`.
 */
export const caretDown = <Msg>(h: Html.H<Msg>, className?: string) => glyph(h, CARET_DOWN, className);

/**
 * The decorative cross Fuse's overlay close button draws.
 *
 * @param h - The consumer's view helper.
 * @param className - The cross's classes.
 * @returns The `<svg>`.
 */
export const cross = <Msg>(h: Html.H<Msg>, className?: string) => glyph(h, X, className);
