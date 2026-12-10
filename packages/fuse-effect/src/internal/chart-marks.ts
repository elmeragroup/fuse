// The heavy content a chart draws, as keyed plain children: one per series. Each takes its
// placement by identity, so a render of the chart that leaves the placement alone, such as a slot
// step, renders none of them. Each draws its marks at rest. `DrawPlot` moves them from there.
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import type { BarDraw } from "@elmeragroup/fuse-core/components/chart/chart-bar-draw";
import { fillPlot, tickEnds } from "@elmeragroup/fuse-core/components/chart/chart-bar-draw";
import { fillId, fillServer, listDirections } from "@elmeragroup/fuse-core/components/chart/chart-bar-fills";
import {
  glowFilter,
  PATH_GLOW,
  plotGlowRegion,
  valueGlowWiring,
} from "@elmeragroup/fuse-core/components/chart/chart-glow";
import type { Halo } from "@elmeragroup/fuse-core/components/chart/chart-glow";
import type { SeriesPaint } from "@elmeragroup/fuse-core/components/chart/chart-paint";
import { hangs, rectsPath } from "@elmeragroup/fuse-core/components/chart/layout/bar-geometry";
import { DETAIL_PARTS, boxPoints, drawnBar } from "@elmeragroup/fuse-core/components/chart/layout/bar-shapes";
import { tickWidth, valueAt } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import type { PlotFrame } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { topWeight } from "@elmeragroup/fuse-core/dom/chart/chart-bar-writers";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";

import { own } from "./chart-model";
import type { BarSeriesPlace, LinePlace } from "./chart-place";
import { svg } from "./chart-svg";

/** The attribute the view keys each mark node by, its slot id, which `DrawPlot` finds it by. */
export const MARK = "data-mark";

/** A Bar's placement, compared by identity: `barPlace` returns one object per chart, frame and Bar. */
const BarPlaceSchema = own<BarSeriesPlace>("BarSeriesPlace", (left, right) => left === right);

/** A Line's placement, compared by identity: `linePlace` returns one object per chart, frame and Line. */
export const LinePlaceSchema = own<LinePlace>("LinePlace", (left, right) => left === right);

/** The marker of the group a Line's writer draws in, which `DrawPlot` finds it by. */
export const LINE_MARK = "line";

/** The marker of the group Dots' writer draws in, which `DrawPlot` finds it by. */
export const DOTS_MARK = "dots";

/** One bar at rest: its body alone, or a group of the body and the details its look adds. */
const barMark = (place: BarSeriesPlace, bar: BarDraw): View.Content<never> => {
  const { frame, variant, series } = place;
  const negative = bar.cell.negative;
  const top = String(topWeight(bar.geometry));
  const parts = drawnBar(frame, variant, bar.rect, {
    negative: hangs(frame, bar.geometry),
    top: bar.geometry[5],
    place: bar.cell.place,
  });
  const fill = negative ? bar.fills.negative : bar.fills.positive;
  const paint = `${bar.paint === undefined ? "" : `--chart-bar-paint:${bar.paint};`}${fill === undefined ? "" : `--_fill:${fill};`}`;
  const shared = { "data-emphasis": bar.emphasis ? "" : undefined, "data-time": bar.time };
  const plain = DETAIL_PARTS.every((part) => parts[part] === undefined);
  const body = svg("polygon").attrs({
    ...chartPart("bar"),
    [MARK]: plain ? bar.key : undefined,
    "data-series": String(series.seriesIndex),
    "data-stack-top": bar.cell.stackTop ? "" : undefined,
    "data-negative": negative ? "" : undefined,
    "data-quality": bar.quality,
    "data-projected": bar.projected ? "" : undefined,
    ...shared,
    points: boxPoints(parts.body),
    style: plain ? `${paint}--_top:${top}` : `--_top:${top}`,
  });
  if (plain) return body.key(bar.key);
  const detail = (part: string) => ({ ...chartPart("bar-detail"), "data-part": part, ...shared });
  return svg("g")
    .key(bar.key)
    .attrs({ [MARK]: bar.key, style: paint === "" ? undefined : paint })
    .children(
      variant === "blocks"
        ? svg("path").attrs({ ...detail("track"), d: rectsPath(parts.track ?? []), style: `--_top:${top}` })
        : null,
      body,
      parts.cap === undefined
        ? null
        : svg("polygon").attrs({ ...detail("cap"), points: boxPoints(parts.cap) }),
      parts.top === undefined ? null : svg("polygon").attrs({ ...detail("top"), points: parts.top }),
      parts.side === undefined ? null : svg("polygon").attrs({ ...detail("side"), points: parts.side }),
      parts.blocks === undefined
        ? null
        : svg("path").attrs({ ...detail("blocks"), d: rectsPath(parts.blocks) })
    );
};

/**
 * The two role-list gradients of a series, from the bar's tip, the list's first role, to its base.
 * A negative bar's tip is its far end below zero, so it takes the reversed one.
 */
export const listFills = (
  prefix: string,
  stops: readonly string[],
  orientation: "vertical" | "horizontal"
): View.Content<never>[] =>
  listDirections(orientation).map(([sign, [x1, y1, x2, y2]]) =>
    svg("linearGradient")
      .key(`list-${sign}`)
      .attrs({ id: `${prefix}-list-${sign}`, x1: String(x1), y1: String(y1), x2: String(x2), y2: String(y2) })
      .children(
        stops.map((stop, index) =>
          svg("stop")
            .key(String(index))
            .attrs({
              offset: String(stops.length === 1 ? 0 : index / (stops.length - 1)),
              style: `--chart-stop:${stop}`,
            })
        )
      )
  );

/** A Bar's paint servers: one gradient or pattern per fill kind and paint, and a role list's two. */
const barDefs = (place: BarSeriesPlace, prefix: string): View.Content<never>[] => {
  const plot = fillPlot(place.frame);
  const servers = [...place.needs].flatMap(([kind, paints]) =>
    [...paints].map((paint) => {
      const id = fillId(prefix, kind, paint);
      const { attributes, stops } = fillServer(kind, paint, plot);
      return svg("linearGradient")
        .key(id)
        .attrs({ id, ...Object.fromEntries(attributes) })
        .children(
          stops.map(({ offset, paint: stop, opacity }, index) =>
            svg("stop")
              .key(String(index))
              .attrs({
                offset: String(offset),
                style: `--chart-stop:${stop}${opacity === undefined ? "" : `;--chart-stop-opacity:${String(opacity)}`}`,
              })
          )
        );
    })
  );
  const { stops } = place.paint;
  return stops === undefined ? servers : [...servers, ...listFills(prefix, stops, place.frame.orientation)];
};

/**
 * One Bar's marks at rest: its paint servers, a mark per reading and a tick per missing reading,
 * each keyed and marked by its slot id.
 */
export const FuseChartBars = Html.component({
  name: "FuseChartBars",
  props: Schema.Struct({ place: BarPlaceSchema, prefix: Schema.String }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const { place, prefix } = h.props;
    const { frame, series } = place;
    const zero = valueAt(frame, 0);
    return svg("g").children(
      svg("defs").children(barDefs(place, prefix)),
      svg("g")
        .attr("data-slot", "chart-bar-marks")
        .children(
          place.bars.map((bar) => barMark(place, bar)),
          place.missing.map(({ key, span }) => {
            const ends = tickEnds(frame, span, zero);
            return svg("line")
              .key(`missing:${key}`)
              .attrs({
                [MARK]: `missing:${key}`,
                "data-slot": "chart-bar-missing",
                "data-series": String(series.seriesIndex),
                style: `--_tick-width:${String(tickWidth(frame.box))}px`,
                ...Object.fromEntries(Object.entries(ends).map(([name, value]) => [name, String(value)])),
              });
          })
        )
    );
  },
});

/**
 * The filter a series painted by value glows through inside a Glow, as React Fuse's
 * `ValueGlowFilter` draws it over the plot, or nothing for a series of one role or a role list,
 * which glows through the CSS shadow.
 */
export const valueGlowFilter = (paint: SeriesPaint, prefix: string, frame: PlotFrame, halo: Halo) => {
  const wiring = valueGlowWiring(paint, prefix);
  if (wiring === null) return null;
  const { x, y, width, height, deviation, alpha } = glowFilter(plotGlowRegion(frame.box), halo);
  return svg("filter")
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
    );
};

/** A Line's or an Area's paint server along its value axis, or nothing for one role. */
export const pathPaint = (place: LinePlace) => {
  const { gradient, prefix } = place;
  return gradient === null
    ? null
    : svg("linearGradient")
        .attrs({
          id: `${prefix}-paint`,
          gradientUnits: "userSpaceOnUse",
          x1: "0",
          y1: "0",
          x2: String(gradient.x2),
          y2: String(gradient.y2),
        })
        .children(
          // The stops never reorder within one gradient, so the position is their identity.
          gradient.stops.map((stop, index) =>
            svg("stop")
              .key(String(index))
              .attrs({ offset: String(stop.offset), style: `--chart-stop:${stop.paint}` })
          )
        );
};

/**
 * One Line at rest: its paint server, the group its writer draws in, with both clip paths, the
 * solid path and its marked twin, and the empty group a crossfade fades the old path out in.
 */
export const FuseChartLine = Html.component({
  name: "FuseChartLine",
  props: Schema.Struct({ place: LinePlaceSchema }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const { place } = h.props;
    const { prefix, series } = place;
    const seriesIndex = String(series.seriesIndex);
    return svg("g").children(
      svg("defs").children(
        pathPaint(place),
        valueGlowFilter(place.paint, place.prefix, place.frame, PATH_GLOW)
      ),
      svg("g")
        .attr(MARK, LINE_MARK)
        .children(
          svg("clipPath").attrs({ id: `${prefix}-solid`, "data-part": "solid-clip" }),
          svg("clipPath").attrs({ id: `${prefix}-marked`, "data-part": "marked-clip" }),
          svg("path").attrs({
            "data-slot": "chart-line",
            "data-part": "solid",
            "data-series": seriesIndex,
            d: place.d,
          }),
          svg("path").attrs({
            "data-slot": "chart-line",
            "data-part": "marked",
            "data-series": seriesIndex,
            d: "",
          })
        ),
      svg("g").attr("data-part", "outgoing")
    );
  },
});
