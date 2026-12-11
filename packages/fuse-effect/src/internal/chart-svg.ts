// The SVG builders every chart family shares: the tag builder and the glow filter of a series painted
// by value. The module imports no chart runtime, so a family that draws SVG loads none of the cartesian
// chart.
import * as Html from "effect/ui/html/Html";

import { glowFilter, valueGlowWiring } from "@elmeragroup/fuse-core/components/chart/chart-glow";
import type { GlowRegion, Halo } from "@elmeragroup/fuse-core/components/chart/chart-glow";
import type { SeriesPaint } from "@elmeragroup/fuse-core/components/chart/chart-paint";

/** A message-free builder for an SVG tag the marks draw. */
export const svg = (tag: string) => new Html.Element<never, never, Html.SvgEvents, Element, string>(tag);

/**
 * The glow wiring of a series painted by value over a region: the url its `--_glow` names and the
 * filter for its `<defs>`, as React Fuse's `valueGlow` builds them, or null for a series of one role
 * or a role list, which glows through the CSS shadow.
 */
export const valueGlowIn = (paint: SeriesPaint, prefix: string, region: GlowRegion, halo: Halo) => {
  const wiring = valueGlowWiring(paint, prefix);
  if (wiring === null) return null;
  const { x, y, width, height, deviation, alpha } = glowFilter(region, halo);
  return {
    url: wiring.url,
    filter: svg("filter")
      .key(wiring.id)
      .attrs({
        id: wiring.id,
        filterUnits: "userSpaceOnUse",
        x: String(x),
        y: String(y),
        width: String(width),
        height: String(height),
        "color-interpolation-filters": "sRGB",
      })
      .children(
        svg("feGaussianBlur").attrs({ in: "SourceGraphic", stdDeviation: String(deviation), result: "blur" }),
        svg("feComponentTransfer")
          .attrs({ in: "blur", result: "halo" })
          .children(svg("feFuncA").attrs({ type: "linear", slope: String(alpha) })),
        svg("feMerge").children(
          svg("feMergeNode").attr("in", "halo"),
          svg("feMergeNode").attr("in", "SourceGraphic")
        )
      ),
  };
};
