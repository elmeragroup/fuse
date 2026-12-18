// The ClockChart's marks: the Line, the Area, the Column, the Dots and the Marker, the ValueLabel,
// the ActiveDot and the Glow.
import { BAR_GLOW } from "@elmeragroup/fuse-core/components/chart/chart-glow";
import {
  DIAL_REGION,
  NOMINAL_RADIUS,
  assertClockBaseline,
  clockDatumSlots,
  paintOf,
  wedgeGroups,
} from "@elmeragroup/fuse-core/components/chart/clock-chart-part";
import { formatValue } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import { slotVertex } from "@elmeragroup/fuse-core/components/chart/layout/clock-path";
import { angleLabel } from "@elmeragroup/fuse-core/components/chart/layout/polar-labels";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";

import { styleOf, withOwnStyle } from "./chart-style";
import { svg, valueGlowIn } from "./chart-svg";
import { areaMask, dialMask, revealClip, zeroRamp } from "./clock-chart-defs";
import type { ClockRender } from "./clock-chart-render";
import type { ClockChartParts } from "./clock-chart-types";
import { CLOCK_EMPHASIS, CLOCK_EMPHASIS_LABEL, CLOCK_SLOTS, slotsText } from "./polar-draw-clock";
import { hatch, layerAttrs } from "./polar-item-parts";
import { POLAR_SERIES_KEY } from "./polar-model";
import { attributed } from "./styled";

/**
 * The marks of one render.
 *
 * @param render - The render's context.
 * @returns The parts.
 */
export const clockMarkParts = <Msg>(
  render: ClockRender<Msg>
): Pick<
  ClockChartParts<Msg>,
  "line" | "area" | "column" | "dots" | "marker" | "valueLabel" | "activeDot" | "glow"
> => {
  const { h, locale, box, drawing, prefixOf, seriesOf, pathLayer, dotLayer } = render;
  return {
    line: (options) =>
      pathLayer(
        "ClockChart.Line",
        "clock-chart-line",
        options,
        options.variant ?? "default",
        options.curve ?? "monotone",
        ["solid", "marked", "lone"],
        () => null
      ),
    area: (options) => {
      assertClockBaseline(drawing("ClockChart.Area"), "ClockChart.Area", "a band");
      const variant = options.variant ?? "gradient";
      return pathLayer(
        "ClockChart.Area",
        "clock-chart-area",
        options,
        variant,
        options.curve ?? "monotone",
        ["solid", "marked"],
        (prefix, clock) => areaMask(prefix, variant, clock)
      );
    },
    column: (options) => {
      const { clock, series } = seriesOf("ClockChart.Column", options.dataKey);
      assertClockBaseline(clock, "ClockChart.Column", "a wedge");
      const picked =
        series === undefined || options.emphasis === undefined
          ? []
          : clockDatumSlots(clock, "ClockChart.Column", series, options.emphasis);
      const prefix = prefixOf("clock-chart-column");
      const glow =
        series === undefined ? null : valueGlowIn(paintOf(clock, series), prefix, DIAL_REGION, BAR_GLOW);
      const steps = series?.steps ?? [{ paint: series?.paint ?? "currentColor", from: 0 }];
      // The wedges draw at rest on the nominal dial, so the server's chart shows them with
      // JavaScript off, and the runtime writes them from then on.
      const first =
        series === undefined
          ? new Map<string, string>()
          : wedgeGroups(series, clock, series.rest, { scale: NOMINAL_RADIUS, dpr: 1 }, new Set(picked), null);
      return withOwnStyle(
        attributed(options.element ?? h.svg, {
          "data-slot": "clock-chart-column",
          "data-variant":
            clock.text.config[options.dataKey]?.barVariant === "gradient" ? "gradient" : "default",
          "data-clock-series": "",
          "data-emphasis": picked.length > 0 ? "" : undefined,
          "data-paint": glow === null ? undefined : "value",
          [POLAR_SERIES_KEY]: options.dataKey,
          [CLOCK_EMPHASIS]: picked.length > 0 ? slotsText(picked) : undefined,
          [CLOCK_EMPHASIS_LABEL]: picked.length > 0 ? options.emphasisLabel : undefined,
          ...layerAttrs(box),
          "data-polar-mark": "",
        }),
        styleOf([
          ["--chart-series", series?.index ?? 0],
          ["--_base", series?.paint ?? "currentColor"],
          ...(glow === null ? [] : [["--_glow", glow.url] as const]),
        ])
      ).children(
        svg("defs").children(
          ...steps.map(({ paint }, index) => hatch(`${prefix}-hatch-${String(index)}`, paint)),
          glow?.filter ?? null,
          revealClip(`${prefix}-reveal`),
          // Each wedge fades toward zero, which sits at its own radius on the scale: solid at
          // the hole's edge and at the rim, where the extremes reach, and faint at zero.
          dialMask(`${prefix}-fade`, `url(#${prefix}-ramp)`, zeroRamp(`${prefix}-ramp`, clock, "far", "near"))
        ),
        svg("g")
          .attr("data-clip", `url(#${prefix}-reveal)`)
          .children(
            ...steps.flatMap(({ paint }, index) =>
              ["", "-past"].flatMap((time) =>
                ["", "-marked"].map((quality) => {
                  const name = `step-${String(index)}${time}${quality}`;
                  return svg("path")
                    .key(name)
                    .attrs({
                      "data-slot": "clock-chart-wedge",
                      "data-group": name,
                      "data-part": quality === "" ? undefined : "marked",
                      "data-time": time === "" ? undefined : "past",
                      d: first.get(name) ?? "",
                      style: styleOf([
                        ["--_wedge", paint],
                        ["--_fade", `url(#${prefix}-fade)`],
                        ["--_hatch-paint", `url(#${prefix}-hatch-${String(index)})`],
                      ]),
                    });
                })
              )
            ),
            svg("path")
              .key("emphasis")
              .attrs({
                "data-slot": "clock-chart-wedge",
                "data-group": "emphasis",
                "data-part": "emphasis",
                d: first.get("emphasis") ?? "",
              })
          )
      );
    },
    dots: (options) =>
      dotLayer("ClockChart.Dots", "clock-chart-dots", options, options.variant ?? "default", null),
    marker: (options) =>
      dotLayer("ClockChart.Marker", "clock-chart-marker", options, options.variant ?? "default", options.at),
    valueLabel: (options) => {
      const { clock, series } = seriesOf("ClockChart.ValueLabel", options.dataKey);
      const slots =
        series === undefined ? [] : clockDatumSlots(clock, "ClockChart.ValueLabel", series, options.at);
      const format = options.format ?? clock.text.config[options.dataKey]?.format ?? {};
      return (options.element ?? h.div)
        .attrs({
          "data-slot": "clock-chart-value-labels",
          "data-polar-layer": "",
          "aria-hidden": "true",
          [POLAR_SERIES_KEY]: options.dataKey,
          [CLOCK_SLOTS]: slotsText(slots),
        })
        .children(
          ...slots.flatMap((slot) => {
            const value = series?.values[slot];
            if (series === undefined || value === null || value === undefined) return [];
            const vertex = slotVertex(series.rest, slot);
            const { point, alignX, alignY } = angleLabel(vertex.angle, vertex.radius + 0.08);
            const left = ((point.x - box.left) / (box.right - box.left)) * 100;
            const top = ((point.y - box.top) / (box.bottom - box.top)) * 100;
            return [
              h.span
                .key(String(slot))
                .attrs({
                  ...chartPart("clock-value-label"),
                  style: styleOf([
                    ["--_x", `${left.toFixed(3)}cqi`],
                    ["--_y", `${top.toFixed(3)}%`],
                    ["--_align-x", `${String(-alignX * 100)}%`],
                    ["--_align-y", `${String(-alignY * 100)}%`],
                  ]),
                })
                .children(formatValue(locale, value, format, "full").text),
            ];
          })
        );
    },
    activeDot: (options) => {
      const { series } = seriesOf("ClockChart.ActiveDot", options.dataKey);
      const variant = options.variant ?? "default";
      const dot = (name: string) =>
        svg("path").key(name).attrs({ "data-slot": "clock-chart-dot", "data-part": name, d: "" });
      return withOwnStyle(
        attributed(options.element ?? h.svg, {
          "data-slot": "clock-chart-active-dot",
          "data-variant": variant,
          "data-clock-series": "",
          [POLAR_SERIES_KEY]: options.dataKey,
          ...layerAttrs(box),
          "data-polar-mark": "",
        }),
        styleOf([
          ["--chart-series", series?.index ?? 0],
          ["--_base", series?.paint ?? "currentColor"],
        ])
      ).children(
        svg("g")
          .attr("data-follow", "")
          .children(variant === "ping" ? dot("ping") : null, dot("halo"), dot("dots"))
      );
    },
    glow: (element, ...marks) => element.attr("data-slot", "clock-chart-glow").children(...marks),
  };
};
