// The parts that follow the active slot: the Crosshair and the ActiveDot. Each draws its marks at
// rest and DrawPlot's followers move them, so a pointer move renders nothing.
import * as Html from "effect/ui/html/Html";

import { seriesPaintOf } from "@elmeragroup/fuse-core/components/chart/chart-paint";
import { assertKnownKey } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import { seriesOf } from "@elmeragroup/fuse-core/components/chart/layout/series-of";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";

import type { SvgBuilder } from "./bespoke-svg";
import type { MarkScope } from "./chart-mark-scope";
import { KEY, markId, OWNER, PART } from "./chart-parts";
import { underStyle } from "./chart-style";

/** Each ActiveDot look's radius, in CSS pixels, as React Fuse draws it. */
const DOT_RADIUS = { default: 4, ring: 4, halo: 5, ping: 4 } as const;

/** A Crosshair's options. */
export type ChartCrosshairOptions<Msg, R> = {
  /** The layer the crosshair draws in, an `svg`. */
  readonly element?: SvgBuilder<Msg, R> | undefined;
  /**
   * A band over the active slot or a line through it. Defaults to a band under `xScale="band"` and
   * a line otherwise. A band spans the active slot of the coarsest series in its layout, so an
   * hourly bar's band covers its hour. `--chart-crosshair-width` sets the line's width, 1 px by
   * default. The line glides from slot to slot on a spring that quickens with the pointer, so a slow
   * scrub settles in about half a second and a fast sweep in about 120 ms. It moves at once on a key
   * step and under reduced motion.
   */
  readonly variant?: "line" | "band" | undefined;
  /**
   * The ends of the line that fade out, over 10% of the plot each. `"top"` is the end at the value
   * axis's maximum, the right end under `orientation="horizontal"`. A band never fades. Defaults to
   * `"both"`.
   */
  readonly fade?: "both" | "top" | "bottom" | "none" | undefined;
};

/** An ActiveDot's options. */
export type ChartActiveDotOptions<Msg, R, K extends string> = {
  /** The layer the dot draws in, an `svg`. */
  readonly element?: SvgBuilder<Msg, R> | undefined;
  /** The series the dot marks. An unknown key throws `unknown-key`. */
  readonly dataKey: K;
  /** The dot's look. `"ping"` adds a ring that pulses, unless the reader prefers reduced motion. */
  readonly variant?: "default" | "ring" | "halo" | "ping" | undefined;
};

/** The Crosshair part. */
export type ChartCrosshairPart<Msg> = <R = never>(
  options?: ChartCrosshairOptions<Msg, R>
) => SvgBuilder<Msg, R>;

/** The ActiveDot part over one layout's keys. */
export type ChartActiveDotPart<Msg, K extends string> = <R = never>(
  options: ChartActiveDotOptions<Msg, R, K>
) => SvgBuilder<Msg, R>;

const svgNode = (name: string) => new Html.Element<never, never, Html.SvgEvents, Element, string>(name);

/**
 * The Crosshair part of one layout.
 *
 * @param scope - The render's mark scope.
 * @param owner - The layout: `ROOT_OWNER` or a Panel's `panelOwner`.
 * @returns The Crosshair part.
 */
export const crosshairPart =
  <Msg>(scope: MarkScope<Msg>, owner: string): ChartCrosshairPart<Msg> =>
  (options = {}) => {
    const { h, derived } = scope;
    scope.plotLayout("Chart.Crosshair", owner);
    const { fade = "both" } = options;
    const look = options.variant ?? (derived.xScaleName === "band" ? "band" : "line");
    const element = options.element ?? h.svg;
    return element
      .attrs({
        "data-slot": "chart-crosshair",
        [PART]: "crosshair",
        [KEY]: look,
        [OWNER]: owner,
        "data-orientation": derived.orientation,
        "data-variant": look,
        "data-fade": look === "line" ? fade : undefined,
        "aria-hidden": "true",
      })
      .children(
        scope.frame(owner) === null ? null : svgNode("rect").attr("data-slot", "chart-crosshair-mark")
      );
  };

/**
 * The ActiveDot part of one layout.
 *
 * @param scope - The render's mark scope.
 * @param owner - The layout: `ROOT_OWNER` or a Panel's `panelOwner`.
 * @returns The ActiveDot part.
 */
export const activeDotPart =
  <Msg>(scope: MarkScope<Msg>, owner: string): ChartActiveDotPart<Msg, string> =>
  (options) => {
    const { h, derived } = scope;
    const { dataKey, variant = "default" } = options;
    assertKnownKey("Chart.ActiveDot", derived.config, dataKey);
    scope.attached(owner, markId("active-dot", owner, dataKey));
    scope.plotLayout("Chart.ActiveDot", owner);
    scope.inLayout("Chart.ActiveDot", owner, dataKey);
    const series = seriesOf(derived.model, dataKey);
    const paint = seriesPaintOf(dataKey, derived.config[dataKey]?.color ?? "chart-1", series);
    const index = series === undefined ? undefined : String(series.seriesIndex);
    const radius = String(DOT_RADIUS[variant]);
    const circle = (ping: boolean) =>
      svgNode("circle").attrs({
        ...chartPart("dot"),
        "data-part": ping ? "ping" : undefined,
        "data-series": ping ? undefined : index,
        r: radius,
      });
    return (options.element ?? h.svg)
      .attrs({
        ...chartPart("active-dot"),
        [PART]: "active-dot",
        [KEY]: dataKey,
        [OWNER]: owner,
        "data-variant": variant,
        "data-series": index,
        "data-follow": "",
        "aria-hidden": "true",
      })
      .forward((node) =>
        node.attr(
          "style",
          underStyle(
            `--chart-series-paint:${paint.base}${index === undefined ? "" : `;--chart-series:${index}`}`,
            node.elementAttrs.style
          )
        )
      )
      .children(
        ...(scope.frame(owner) === null
          ? []
          : variant === "ping"
            ? [circle(true), circle(false)]
            : [circle(false)])
      );
  };
