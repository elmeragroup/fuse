// One Area at rest, as a keyed plain child: its paint server and the masks of its look, the group its
// writer draws in, with the fill, its hatched twin and the lone readings' dots, and the empty group a
// crossfade fades the old area out in. `DrawPlot` moves it from there.
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";

import { PATH_GLOW } from "@elmeragroup/fuse-core/components/chart/chart-glow";
import { areaRamp } from "@elmeragroup/fuse-core/components/chart/layout/area-ramp";
import type { PlotFrame } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";

import { LinePlaceSchema, MARK, pathPaint, valueGlowFilter } from "./chart-marks";
import { svg } from "./chart-svg";

/** The marker of the group an Area's writer draws in, which `DrawPlot` finds it by. */
export const AREA_MARK = "area";

/** An Area's looks. */
export const AREA_VARIANTS = ["gradient", "gradient-reverse", "solid", "dotted", "lines", "hatched"] as const;

/** An Area's look. */
export type AreaVariant = (typeof AREA_VARIANTS)[number];

/** A mask over the plot that shows the paint through `fill`. */
const mask = (id: string, frame: PlotFrame, fill: string) => {
  const { width, height } = frame.box;
  return svg("mask")
    .attrs({
      id,
      maskUnits: "userSpaceOnUse",
      x: "0",
      y: "0",
      width: String(width),
      height: String(height),
    })
    .children(svg("rect").attrs({ width: String(width), height: String(height), fill }));
};

/** A pattern of one tile, repeated over the plot, turned 45° unless it is the dotted texture. */
const pattern = (id: string, size: number, turned: boolean, tile: ReturnType<typeof svg>) =>
  svg("pattern")
    .attrs({
      id,
      width: String(size),
      height: String(size),
      patternUnits: "userSpaceOnUse",
      patternTransform: turned ? "rotate(45)" : undefined,
    })
    .children(tile);

/**
 * The paint servers of an Area's looks, as React Fuse's `AreaMasks` draws them. Each look is a mask
 * over the series paint: a ramp along the value axis for the gradients, split at the zero line, and a
 * texture for the patterned fills and for the hatched twin that marks estimated, bridged and
 * projected spans.
 */
const areaMasks = (prefix: string, frame: PlotFrame, variant: AreaVariant) => {
  const look = variant === "gradient" || variant === "gradient-reverse" ? "ramp" : variant;
  const ramp = look === "ramp" ? areaRamp(frame) : null;
  return [
    ramp === null
      ? null
      : svg("linearGradient")
          .attrs({
            id: `${prefix}-ramp`,
            gradientUnits: "userSpaceOnUse",
            x1: String(ramp.x1),
            y1: String(ramp.y1),
            x2: String(ramp.x2),
            y2: String(ramp.y2),
          })
          .children(
            ...ramp.stops.map(({ offset, part }) =>
              svg("stop").attrs({ offset: String(offset), "data-part": part })
            )
          ),
    look === "dotted"
      ? pattern(`${prefix}-texture`, 6, false, svg("circle").attrs({ cx: "3", cy: "3", r: "1" }))
      : null,
    look === "lines"
      ? pattern(`${prefix}-texture`, 5, true, svg("rect").attrs({ width: "1", height: "5" }))
      : null,
    pattern(`${prefix}-hatch`, 6, true, svg("rect").attrs({ width: "3", height: "6" })),
    // A hatched fill already draws the hatch, so its marked spans hatch at half the period.
    look === "hatched"
      ? pattern(`${prefix}-hatch-dense`, 3, true, svg("rect").attrs({ width: "1.5", height: "3" }))
      : null,
    look === "solid"
      ? null
      : mask(
          `${prefix}-look`,
          frame,
          look === "ramp"
            ? `url(#${prefix}-ramp)`
            : `url(#${prefix}-${look === "hatched" ? "hatch" : "texture"})`
        ),
    mask(`${prefix}-marks`, frame, `url(#${prefix}-${look === "hatched" ? "hatch-dense" : "hatch"})`),
  ];
};

/** One Area at rest, its look's masks and its paths, and the group a crossfade fades it out in. */
export const FuseChartArea = Html.component({
  name: "FuseChartArea",
  props: Schema.Struct({ place: LinePlaceSchema, variant: Schema.Literals(AREA_VARIANTS) }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const { place, variant } = h.props;
    const { prefix, series, frame, fill } = place;
    const seriesIndex = String(series.seriesIndex);
    const path = (part: string, d: string, pathMask?: string) =>
      svg("path").attrs({
        "data-slot": "chart-area",
        "data-part": part,
        "data-series": seriesIndex,
        mask: pathMask,
        d,
      });
    return svg("g").children(
      svg("defs").children(
        pathPaint(place),
        valueGlowFilter(place.paint, prefix, frame, PATH_GLOW),
        ...areaMasks(prefix, frame, variant)
      ),
      svg("g")
        .attr(MARK, AREA_MARK)
        .children(
          svg("clipPath").attrs({ id: `${prefix}-solid`, "data-part": "solid-clip" }),
          svg("clipPath").attrs({ id: `${prefix}-marked`, "data-part": "marked-clip" }),
          path("solid", fill?.area ?? "", variant === "solid" ? undefined : `url(#${prefix}-look)`),
          path("marked", "", `url(#${prefix}-marks)`),
          // A lone reading draws a dot, dashed where its reading is estimated.
          path("dot", fill?.dots ?? ""),
          path("dot-marked", "")
        ),
      svg("g").attr("data-part", "outgoing")
    );
  },
});
