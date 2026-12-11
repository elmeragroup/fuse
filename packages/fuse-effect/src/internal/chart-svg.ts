// The SVG tag builder every chart family shares. The module imports no chart runtime, so a family
// that draws SVG loads none of the cartesian chart.
import * as Html from "effect/ui/html/Html";

/** A message-free builder for an SVG tag the marks draw. */
export const svg = (tag: string) => new Html.Element<never, never, Html.SvgEvents, Element, string>(tag);
