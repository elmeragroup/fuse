import type * as Component from "effect/ui/Component";
// One ClockChart render's context: what its part groups read, and the helpers they share.
import type * as Html from "effect/ui/html/Html";

import { PATH_GLOW } from "@elmeragroup/fuse-core/components/chart/chart-glow";
import { stackedScaleError } from "@elmeragroup/fuse-core/components/chart/chart-paint";
import { clockDrawingIn } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import type { ClockDrawing, SeriesModel } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import { fallbackSlot, readingAt } from "@elmeragroup/fuse-core/components/chart/chart-series-table";
import type {
  ChartCurve,
  ChartDatum,
  ChartFallback,
} from "@elmeragroup/fuse-core/components/chart/chart-types";
import type { LabelPlace } from "@elmeragroup/fuse-core/components/chart/clock-chart-dial";
import {
  DIAL_REGION,
  areaPaths,
  clockDatumSlots,
  dotGroups,
  linePaths,
  paintOf,
} from "@elmeragroup/fuse-core/components/chart/clock-chart-part";
import { CHART_STRINGS } from "@elmeragroup/fuse-core/components/chart/format/chart-strings";
import { formatValueRun } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import { assertKnownKey } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import type { ChartConfig } from "./chart-config";
import { styleOf, withOwnStyle } from "./chart-style";
import { svg, valueGlowIn } from "./chart-svg";
import { tooltipContentParts } from "./chart-tooltip";
import { valueRun } from "./chart-value-run";
import { dialMask, revealClip, roleStops, stepGradient } from "./clock-chart-defs";
import type { ClockChartActiveValueOptions, ClockChartSeriesOptions } from "./clock-chart-types";
import type { PolarCore } from "./polar-core";
import { CLOCK_CURVE, CLOCK_SLOTS, slotsText } from "./polar-draw-clock";
import { hatch, layerAttrs, tooltipAt } from "./polar-item-parts";
import { POLAR_SERIES_KEY } from "./polar-model";
import { polarSeriesReadout } from "./polar-readout";
import { attributed } from "./styled";

/**
 * What every part group of one ClockChart render reads: the core, the model, and the helpers the
 * parts share, such as a layer's SVG id prefix, which counts up across the render.
 *
 * @param h - The view helper.
 * @param core - The polar core's parts for this render.
 * @param polar - The clock's model.
 * @param config - The consumer's config, whose icons the model leaves out.
 * @param locale - The chart's language.
 * @returns The render's context.
 */
export const clockRender = <Msg>(
  h: Html.H<Msg>,
  core: Component.Headless.Parts<typeof PolarCore>,
  polar: SeriesModel,
  config: ChartConfig,
  locale: SupportedLocale
) => {
  const { id, box } = core;
  const strings = CHART_STRINGS[locale];
  const drawing = (part: string) => clockDrawingIn(polar, part);
  let layers = 0;
  /** A fresh SVG id prefix for one layer of this render. */
  const prefixOf = (slot: string) => {
    layers += 1;
    return `${id}-${slot}-${String(layers)}`.replace(/[^\w-]/gu, "_");
  };
  /** The readout's check of a part's series, as every React Fuse series part makes it. */
  const seriesOf = (part: string, dataKey: string) => {
    assertKnownKey(part, polar.reader.known, dataKey);
    const clock = drawing(part);
    return { clock, series: clock.series.find(({ key: name }) => name === dataKey) };
  };
  /** A label placed past the rim or on a hand, as React Fuse's `PlacedLabel`. */
  const placedLabel = (
    name: string,
    place: LabelPlace,
    text: string,
    fit: {
      readonly part?: "clock-angle-label";
      readonly min?: number | undefined;
      readonly hidden?: boolean;
    }
  ) =>
    h.span
      .key(name)
      .attrs({
        ...(fit.part === undefined ? { "data-part": "label" } : chartPart(fit.part)),
        "aria-hidden": "true",
        "data-min": fit.min === undefined ? undefined : String(fit.min),
        "data-hidden": fit.hidden === true ? "" : undefined,
        style: styleOf([
          ["--_x", place.x],
          ["--_y", place.y],
          ["--_align-x", place.alignX],
          ["--_align-y", place.alignY],
        ]),
      })
      .children(text);
  /** A Line's or an Area's layer at rest: its paint servers, its masks and its paths. */
  const pathLayer = <R>(
    part: string,
    slot: string,
    layer: ClockChartSeriesOptions<Msg, R>,
    variant: string,
    curve: ChartCurve,
    parts: readonly string[],
    look: (prefix: string, clock: ClockDrawing) => ReturnType<typeof svg> | null
  ) => {
    const { clock, series } = seriesOf(part, layer.dataKey);
    // A path painted by value draws at stacked values its gradient does not follow.
    const color = clock.text.config[layer.dataKey]?.color;
    if (series !== undefined && color !== undefined) {
      const error = stackedScaleError(part, color, series.stack !== undefined, clock.stackOffset);
      if (error !== null) throw error;
    }
    const prefix = prefixOf(slot);
    const glow =
      series === undefined ? null : valueGlowIn(paintOf(clock, series), prefix, DIAL_REGION, PATH_GLOW);
    const first =
      series === undefined
        ? new Map<string, string>()
        : slot === "clock-chart-line"
          ? linePaths(series.rest, series.slots, curve)
          : areaPaths(series.rest, series.slots, curve);
    const paint =
      series === undefined
        ? "currentColor"
        : series.steps !== null
          ? `url(#${prefix}-steps)`
          : series.stops !== undefined
            ? `url(#${prefix}-role)`
            : series.paint;
    return withOwnStyle(
      attributed(layer.element ?? h.svg, {
        "data-slot": slot,
        "data-variant": variant,
        "data-clock-series": "",
        "data-paint": glow === null ? undefined : "value",
        [POLAR_SERIES_KEY]: layer.dataKey,
        [CLOCK_CURVE]: curve,
        ...layerAttrs(box),
        "data-polar-mark": "",
      }),
      styleOf([
        ["--chart-series", series?.index ?? 0],
        ["--_paint", paint],
        ["--_base", series?.paint ?? "currentColor"],
        ["--_quality", `url(#${prefix}-quality)`],
        ["--_look", `url(#${prefix}-look)`],
        ...(glow === null ? [] : [["--_glow", glow.url] as const]),
      ])
    ).children(
      svg("defs").children(
        series === undefined ? null : stepGradient(`${prefix}-steps`, series),
        series?.stops === undefined
          ? null
          : svg("linearGradient")
              .key("role")
              .attrs({ id: `${prefix}-role`, x1: "0", y1: "0", x2: "1", y2: "1" })
              .children(...roleStops(series.stops)),
        // The quality texture is a mask over the mark's own value paint, so a threshold or a
        // scale keeps its colors where readings are estimated or projected. Its stripes take
        // the stylesheet's mask ink.
        hatch(`${prefix}-quality-stripes`, "var(--_quality-ink)"),
        dialMask(`${prefix}-quality`, `url(#${prefix}-quality-stripes)`),
        glow?.filter ?? null,
        revealClip(`${prefix}-reveal`),
        look(`${prefix}-look`, clock)
      ),
      svg("g")
        .attr("data-clip", `url(#${prefix}-reveal)`)
        .children(
          ...parts.map((name) =>
            svg("path")
              .key(name)
              .attrs({ "data-slot": `${slot}-path`, "data-part": name, d: first.get(name) ?? "" })
          )
        )
    );
  };
  /** A Dots' or a Marker's layer at rest: a dot on every reading, or on the slots it names. */
  const dotLayer = <R>(
    part: string,
    slot: string,
    layer: ClockChartSeriesOptions<Msg, R>,
    variant: string,
    at: ChartDatum | null
  ) => {
    const { clock, series } = seriesOf(part, layer.dataKey);
    const picked = series === undefined || at === null ? null : clockDatumSlots(clock, part, series, at);
    const first =
      series === undefined
        ? new Map<string, string>()
        : dotGroups(series, clock, picked === null ? null : new Set(picked), series.rest);
    const steps = series?.steps ?? [{ paint: series?.paint ?? "currentColor", from: 0 }];
    const prefix = prefixOf(slot);
    const dot = (name: string, group: string) =>
      svg("path")
        .key(name)
        .attrs({
          "data-slot": "clock-chart-dot",
          "data-part": name,
          "data-group": group,
          d: first.get(group) ?? "",
        });
    return withOwnStyle(
      attributed(layer.element ?? h.svg, {
        "data-slot": slot,
        "data-variant": variant,
        "data-clock-series": "",
        [POLAR_SERIES_KEY]: layer.dataKey,
        [CLOCK_SLOTS]: picked === null ? undefined : slotsText(picked),
        ...layerAttrs(box),
        "data-polar-mark": "",
      }),
      styleOf([
        ["--chart-series", series?.index ?? 0],
        ["--_base", series?.paint ?? "currentColor"],
      ])
    ).children(
      svg("defs").children(revealClip(`${prefix}-reveal`)),
      svg("g")
        .attr("data-clip", `url(#${prefix}-reveal)`)
        .children(
          ...steps.map(({ paint }, index) => {
            const group = `step-${String(index)}`;
            return svg("g")
              .key(String(index))
              .attr("style", `--_dot:${paint}`)
              .children(
                variant === "ping" ? dot("ping", group) : null,
                dot("halo", group),
                dot("dots", group)
              );
          })
        )
    );
  };
  /** The slot a value part prints: the active slot, or the fallback's. */
  const shownSlot = (clock: ClockDrawing, dataKey: string, fallback: ChartFallback) =>
    core.point.slot ?? fallbackSlot(clock.text, dataKey, fallback);
  /** One series' value at the shown slot, as text and spoken text, or null. */
  const valueAt = (part: string, options: ClockChartActiveValueOptions<Msg, unknown>) => {
    const clock = drawing(part);
    assertKnownKey(part, clock.text.config, options.dataKey);
    const slot = shownSlot(clock, options.dataKey, options.fallback ?? "now");
    const reading = slot === null ? undefined : readingAt(clock.text, options.dataKey, slot);
    const format = options.format ?? clock.text.config[options.dataKey]?.format ?? {};
    return reading?.kind === "reading" ? { reading: reading.value, format } : null;
  };
  const activeValue = <R>(options: ClockChartActiveValueOptions<Msg, R>) => {
    const value = valueAt("ClockChart.ActiveValue", options);
    return (options.element ?? h.span)
      .attrs({ "data-slot": "clock-chart-active-value", "aria-hidden": "true" })
      .children(
        ...(value === null
          ? []
          : valueRun(h, formatValueRun(locale, value.reading, value.format, "full"), "plain"))
      );
  };
  const tooltipText = tooltipContentParts(
    h,
    { readout: polarSeriesReadout(core, polar), at: tooltipAt(core) },
    config
  );
  return {
    h,
    core,
    polar,
    locale,
    id,
    box,
    strings,
    drawing,
    prefixOf,
    seriesOf,
    placedLabel,
    pathLayer,
    dotLayer,
    shownSlot,
    valueAt,
    activeValue,
    tooltipText,
  };
};

/** What every part group of one ClockChart render reads. */
export type ClockRender<Msg> = ReturnType<typeof clockRender<Msg>>;
