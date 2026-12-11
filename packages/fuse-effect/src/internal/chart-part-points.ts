// The point-mark parts: Dots on every reading of a series, and a Marker on the slots its `at`
// selects, with an optional value pill. Each draws its marks at rest, and DrawPlot attaches them to
// the Line, Area or Bar they sit on, so they move and crossfade with it on a data update.
import { pointCenter } from "@elmeragroup/fuse-core/components/chart/chart-attached";
import { seriesPaintOf } from "@elmeragroup/fuse-core/components/chart/chart-paint";
import type { ChartDatum } from "@elmeragroup/fuse-core/components/chart/chart-types";
import { formatValue } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import type { ValueFormat } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import { assertKnownKey } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import { seriesOf } from "@elmeragroup/fuse-core/components/chart/layout/series-of";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import { DOT_RADIUS } from "@elmeragroup/fuse-core/dom/chart/chart-point-marks";

import type { SvgBuilder } from "./bespoke-svg";
import type { MarkScope } from "./chart-mark-scope";
import { DOTS_MARK, MARK } from "./chart-marks";
import { KEY, MARKER_AT, markId, OWNER, PART } from "./chart-parts";
import { dotsPlace, markerPlace } from "./chart-place-points";
import type { RestingPoint } from "./chart-place-points";
import { underStyle } from "./chart-style";
import { svg } from "./chart-svg";
import type { TagBuilder } from "./styled";

/** Dots' options. */
export type ChartDotsOptions<Msg, R, K extends string> = {
  /** The layer the dots draw in, an `svg`. */
  readonly element?: SvgBuilder<Msg, R> | undefined;
  /** The series whose readings get a dot. */
  readonly dataKey: K;
  /**
   * The dot's look. `default` is a filled dot inside a ring of `--surface`, the color the chart
   * rests on. `ring` is a hollow ring and `halo` a dot inside a faint halo of its color.
   */
  readonly variant?: "default" | "ring" | "halo" | undefined;
};

/** A Marker's options. */
export type ChartMarkerOptions<Msg, R, K extends string> = {
  /** The marker's element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /** The series the marker sits on. */
  readonly dataKey: K;
  /** The slots to mark. An x string on a time axis throws `x-type-mismatch`. */
  readonly at: ChartDatum;
  /** The dot's look. `ping` sends a ring out from the dot once a second. */
  readonly variant?: "default" | "ring" | "halo" | "ping" | undefined;
  /**
   * Adds the value as a pill above each dot, or beside it for `at: "min"`, so it never covers the
   * line that rises on both sides of the lowest reading. `format` defaults to the series' config
   * `format`. The pill is plot output that readers skip, because the option carries the value.
   */
  readonly valueLabel?: { readonly format?: ValueFormat | undefined } | undefined;
};

/** The Dots part over one layout's keys. */
export type ChartDotsPart<Msg, K extends string> = <R = never>(
  options: ChartDotsOptions<Msg, R, K>
) => SvgBuilder<Msg, R>;

/** The Marker part over one layout's keys. */
export type ChartMarkerPart<Msg, K extends string> = <R = never>(
  options: ChartMarkerOptions<Msg, R, K>
) => TagBuilder<Msg, R, "div">;

/** One dot at rest, keyed by its slot's id so a dot an update keeps keeps its node. */
const dot = (
  key: string,
  seriesIndex: string,
  radius: string,
  own: RestingPoint,
  center: { cx: number; cy: number },
  ping = false
) =>
  svg("circle")
    .key(key)
    .attrs({
      ...chartPart("dot"),
      "data-part": ping ? "ping" : undefined,
      "data-series": ping ? undefined : seriesIndex,
      r: radius,
      cx: String(center.cx),
      cy: String(center.cy),
      style: own.paint === undefined ? undefined : `--chart-series-paint:${own.paint}`,
    });

/**
 * The Dots part of one layout.
 *
 * @param scope - The render's mark scope.
 * @param owner - The layout: `ROOT_OWNER` or a Panel's `panelOwner`.
 * @returns The Dots part.
 */
export const dotsPart =
  <Msg>(scope: MarkScope<Msg>, owner: string): ChartDotsPart<Msg, string> =>
  (options) => {
    const { h, derived } = scope;
    const { dataKey, variant = "default" } = options;
    assertKnownKey("Chart.Dots", derived.config, dataKey);
    scope.plotLayout("Chart.Dots", owner);
    scope.inLayout("Chart.Dots", owner, dataKey);
    const series = seriesOf(derived.model, dataKey);
    const paint = seriesPaintOf(dataKey, derived.config[dataKey]?.color ?? "chart-1", series);
    const seriesIndex = series === undefined ? undefined : String(series.seriesIndex);
    const frame = scope.frame(owner);
    const place = frame === null ? null : dotsPlace(derived, frame, dataKey);
    const radius = String(DOT_RADIUS[variant]);
    return (options.element ?? h.svg)
      .attrs({
        ...chartPart("dots"),
        [PART]: "dots",
        [KEY]: dataKey,
        [OWNER]: owner,
        "data-variant": variant,
        "data-series": seriesIndex,
        "aria-hidden": "true",
      })
      .forward((node) =>
        node.attr(
          "style",
          underStyle(
            `--chart-series-paint:${paint.base}${seriesIndex === undefined ? "" : `;--chart-series:${seriesIndex}`}`,
            node.elementAttrs.style
          )
        )
      )
      .children(
        place === null
          ? null
          : svg("g")
              .attr(MARK, DOTS_MARK)
              .children(
                place.points.map((own) =>
                  dot(
                    own.key,
                    seriesIndex ?? "0",
                    radius,
                    own,
                    pointCenter(place.frame, own.point[0], own.point[1])
                  )
                )
              ),
        place === null ? null : svg("g").attr("data-part", "outgoing")
      );
  };

/**
 * The Marker part of one layout.
 *
 * @param scope - The render's mark scope.
 * @param owner - The layout: `ROOT_OWNER` or a Panel's `panelOwner`.
 * @returns The Marker part.
 */
export const markerPart =
  <Msg>(scope: MarkScope<Msg>, owner: string): ChartMarkerPart<Msg, string> =>
  (options) => {
    const { h, derived } = scope;
    const { dataKey, at, variant = "default", valueLabel } = options;
    assertKnownKey("Chart.Marker", derived.config, dataKey);
    scope.plotLayout("Chart.Marker", owner);
    scope.inLayout("Chart.Marker", owner, dataKey);
    const series = seriesOf(derived.model, dataKey);
    const paint = seriesPaintOf(dataKey, derived.config[dataKey]?.color ?? "chart-1", series);
    const seriesIndex = series === undefined ? undefined : String(series.seriesIndex);
    const frame = scope.frame(owner);
    const place = frame === null ? null : markerPlace(derived, frame, dataKey, at);
    const atText = JSON.stringify(at);
    scope.attached(owner, markId("marker", owner, dataKey, atText));
    const radius = String(DOT_RADIUS[variant]);
    const format = valueLabel?.format ?? derived.config[dataKey]?.format ?? {};
    const label = (slot: number) => {
      const reading = series?.readings[slot];
      return reading?.kind === "reading"
        ? formatValue(derived.text.locale, reading.value, format, "tick").text
        : null;
    };
    return (options.element ?? h.div)
      .attrs({
        ...chartPart("marker"),
        [PART]: "marker",
        [KEY]: dataKey,
        [OWNER]: owner,
        [MARKER_AT]: atText,
        "data-variant": variant,
        "data-series": seriesIndex,
        "aria-hidden": "true",
      })
      .forward((node) =>
        node.attr(
          "style",
          underStyle(
            `--chart-series-paint:${paint.base}${seriesIndex === undefined ? "" : `;--chart-series:${seriesIndex}`}`,
            node.elementAttrs.style
          )
        )
      )
      .children(
        place === null
          ? null
          : h.svg.attr("aria-hidden", "true").children(
              place.points.flatMap((own) => {
                const center = pointCenter(place.frame, own.point[0], own.point[1]);
                const solid = dot(`${own.key}-dot`, seriesIndex ?? "0", radius, own, center);
                return variant === "ping"
                  ? [dot(`${own.key}-ping`, seriesIndex ?? "0", radius, own, center, true), solid]
                  : [solid];
              })
            ),
        ...(place === null
          ? []
          : place.points.map((own) => {
              const { cx, cy } = pointCenter(place.frame, own.point[0], own.point[1]);
              const text = valueLabel === undefined ? null : label(own.slot);
              return h.span
                .key(own.key)
                .attrs({
                  "data-part": "anchor",
                  "data-side": at === "min" ? "beside" : undefined,
                  style: `--chart-marker-x:${String(cx)}px;--chart-marker-y:${String(cy)}px`,
                })
                .children(
                  valueLabel === undefined
                    ? null
                    : h.span
                        .attrs({ ...chartPart("value-label"), "aria-hidden": "true" })
                        .children(text ?? "")
                );
            }))
      );
  };
