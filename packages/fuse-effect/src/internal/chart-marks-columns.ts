// One Bar's path form above 100 slots, as a keyed plain child: per paint step a solid path, a
// projected path and an estimated path, then the missing ticks and the emphasized boxes, drawn at
// rest. `DrawPlot` grows the series in the entrance and moves the columns from there.
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";

import { snapY, tickWidth, valueAt } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { columnsDrawing } from "@elmeragroup/fuse-core/dom/chart/chart-bar-columns";
import type { ColumnPart, ColumnsDrawing } from "@elmeragroup/fuse-core/dom/chart/chart-bar-columns";
import { PART_QUALITY } from "@elmeragroup/fuse-core/dom/chart/chart-bar-paths";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";

import { listFills, MARK } from "./chart-marks";
import { own } from "./chart-model";
import type { ColumnsPlace } from "./chart-place";
import { svg } from "./chart-svg";

/** The marker of the group the columns' writer draws in, which `DrawPlot` finds it by. */
export const COLUMNS_MARK = "columns";

/** A path form's placement, compared by identity: `columnsPlace` returns one object per chart, frame and Bar. */
const ColumnsPlaceSchema = own<ColumnsPlace>("ColumnsPlace", (left, right) => left === right);

/**
 * One path per paint step for one part. A step's position is its identity, since a threshold's two
 * sides may share a role, and a projected or estimated reading keeps its step's paint, so each step
 * has a path of each part.
 */
const stepPaths = (
  part: ColumnPart,
  place: ColumnsPlace,
  resting: ColumnsDrawing,
  listFill: string | undefined
) =>
  place.columns.fills.map((fill, index) =>
    svg("path")
      .key(`${part}-${String(index)}`)
      .attrs({
        ...chartPart("bar-path"),
        "data-part": part,
        "data-fill": String(index),
        "data-series": String(place.series.seriesIndex),
        ...PART_QUALITY[part],
        d: resting[part][index] ?? "",
        style:
          fill !== ""
            ? `--chart-bar-paint:${fill}`
            : part === "fill" && listFill !== undefined
              ? `--_fill:${listFill}`
              : undefined,
      })
  );

/** A mask over the plot's box, in its user space. */
const plotMask = (id: string, box: { readonly width: number; readonly height: number }) =>
  svg("mask").attrs({
    id,
    maskUnits: "userSpaceOnUse",
    x: "0",
    y: "0",
    width: String(box.width),
    height: String(box.height),
  });

/**
 * One series as paths. The gradient look fades through one mask, and `fade="past"` dims the past
 * span through one more. The empty group last is where a crossfade fades the old columns out.
 */
export const FuseChartColumns = Html.component({
  name: "FuseChartColumns",
  props: Schema.Struct({ place: ColumnsPlaceSchema }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const { place } = h.props;
    const { frame, series, columns, prefix, paint, variant, pastEnd } = place;
    const { box } = frame;
    const seriesIndex = String(series.seriesIndex);
    // The snapped zero line, where the list gradient ends.
    const zero = snapY(box, valueAt(frame, 0));
    const listFill = paint.stops === undefined ? undefined : `url(#${prefix}-list)`;
    const resting = columnsDrawing(frame, columns.topology, columns.values);
    return svg("g").children(
      svg("defs").children(
        paint.stops === undefined
          ? null
          : [
              svg("linearGradient")
                .key("list")
                .attrs({
                  id: `${prefix}-list`,
                  gradientUnits: "userSpaceOnUse",
                  x1: "0",
                  y1: "0",
                  x2: "0",
                  y2: String(zero),
                })
                .children(
                  // The roles never reorder, so the position is the stop's identity.
                  paint.stops.map((stop, index, stops) =>
                    svg("stop")
                      .key(String(index))
                      .attrs({
                        offset: String(index / Math.max(1, stops.length - 1)),
                        style: `--chart-stop:${stop}`,
                      })
                  )
                ),
              // The active overlay fills one bar, from its tip to its base.
              ...listFills(prefix, paint.stops, frame.orientation),
            ],
        variant === "gradient"
          ? [
              svg("linearGradient")
                .key("fade-ramp")
                .attrs({
                  id: `${prefix}-fade-ramp`,
                  gradientUnits: "userSpaceOnUse",
                  x1: "0",
                  y1: "0",
                  x2: "0",
                  y2: String(box.height),
                })
                .children(
                  svg("stop").attr("offset", "0.2"),
                  svg("stop").attrs({ offset: "0.9", style: "--chart-stop-opacity:0" })
                ),
              plotMask(`${prefix}-fade`, box)
                .key("fade")
                .children(
                  svg("rect").attrs({
                    width: String(box.width),
                    height: String(box.height),
                    fill: `url(#${prefix}-fade-ramp)`,
                  })
                ),
            ]
          : null,
        pastEnd === null
          ? null
          : plotMask(`${prefix}-past`, box)
              .key("past")
              .children(
                svg("rect").attrs({
                  width: String(pastEnd),
                  height: String(box.height),
                  "fill-opacity": "0.4",
                }),
                svg("rect").attrs({
                  x: String(pastEnd),
                  width: String(Math.max(box.width - pastEnd, 0)),
                  height: String(box.height),
                })
              )
      ),
      svg("g")
        .attrs({
          "data-slot": "chart-bar-marks",
          [MARK]: COLUMNS_MARK,
          mask: pastEnd === null ? undefined : `url(#${prefix}-past)`,
        })
        .children(
          // Every paint and quality path stays drawn, its data empty at rest when nothing draws in
          // it, so a route that still draws a leaving column in it finds it.
          svg("g")
            .attr("mask", variant === "gradient" ? `url(#${prefix}-fade)` : undefined)
            .children(
              stepPaths("fill", place, resting, listFill),
              stepPaths("projected", place, resting, listFill)
            ),
          stepPaths("estimated", place, resting, listFill),
          svg("path").attrs({
            ...chartPart("bar-path"),
            "data-part": "missing",
            "data-series": seriesIndex,
            "data-quality": "missing",
            style: `--_tick-width:${String(tickWidth(box))}px`,
            d: resting.missing,
          }),
          columns.emphasis.map(({ key, paint: own }, index) =>
            svg("rect")
              .key(key)
              .attrs({
                ...chartPart("bar-emphasis"),
                "data-series": seriesIndex,
                ...Object.fromEntries(
                  Object.entries(resting.emphasis[index] ?? {}).map(([name, value]) => [name, String(value)])
                ),
                style: own === undefined ? undefined : `--chart-bar-paint:${own}`,
              })
          )
        ),
      svg("g").attr("data-part", "outgoing")
    );
  },
});
