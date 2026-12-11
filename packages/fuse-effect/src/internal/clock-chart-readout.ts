// The ClockChart's readout parts: the Center and its values, the references and the Tooltip.
import { referenceSentence } from "@elmeragroup/fuse-core/components/chart/chart-reference-text";
import { slotLabel } from "@elmeragroup/fuse-core/components/chart/chart-text";
import {
  clockReferenceArea,
  clockReferenceLine,
} from "@elmeragroup/fuse-core/components/chart/clock-chart-references";
import { formatValue } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";

import { styleOf } from "./chart-style";
import { svg } from "./chart-svg";
import { stackTotalPart } from "./chart-tooltip";
import type { ClockRender } from "./clock-chart-render";
import type { ClockChartParts, ClockTooltipContent } from "./clock-chart-types";
import { layerAttrs, polarTooltip, tooltipAt } from "./polar-item-parts";

/**
 * The readout parts of one render.
 *
 * @param render - The render's context.
 * @returns The parts.
 */
export const clockReadoutParts = <Msg>(
  render: ClockRender<Msg>
): Pick<
  ClockChartParts<Msg>,
  "center" | "activeValue" | "headlineValue" | "referenceLine" | "referenceArea" | "tooltip"
> => {
  const {
    h,
    core,
    locale,
    box,
    strings,
    drawing,
    placedLabel,
    shownSlot,
    valueAt,
    activeValue,
    tooltipText,
  } = render;
  return {
    center: (element, ...content) => {
      const clock = drawing("ClockChart.Center");
      const half = (Math.SQRT2 * clock.inner) / 2;
      const width = box.right - box.left;
      const height = box.bottom - box.top;
      const percent = (value: number, of: number) => `${((value / of) * 100).toFixed(3)}%`;
      const first = clock.series[0]?.key;
      const slot = first === undefined ? null : shownSlot(clock, first, "now");
      // With no content the hole prints the first series' value over the shown slot's label.
      const fallbackContent =
        first === undefined
          ? []
          : [
              activeValue({ dataKey: first, element: h.span.key("value") }),
              h.span
                .key("label")
                .attr("data-slot", "clock-chart-center-label")
                .children(slot === null ? null : slotLabel(clock.text, slot).text),
            ];
      return element
        .attrs({ "data-slot": "clock-chart-center", "data-polar-layer": "", "aria-hidden": "true" })
        .children(
          core
            .hole(h.div)
            .attrs({
              style: styleOf([
                ["--_left", percent(-half - box.left, width)],
                ["--_top", percent(-half - box.top, height)],
                ["--_width", percent(2 * half, width)],
                ["--_height", percent(2 * half, height)],
              ]),
            })
            .children(...(content.length === 0 ? fallbackContent : content))
        );
    },
    activeValue,
    headlineValue: (options) => {
      const value = valueAt("ClockChart.ActiveValue", options);
      const text = value === null ? null : formatValue(locale, value.reading, value.format, "full");
      return (options.element ?? h.span)
        .attr("data-slot", "clock-chart-active-value")
        .children(
          text === null || text.text === text.spoken
            ? (text?.text ?? null)
            : [
                h.span.attr("aria-hidden", "true").children(text.text),
                h.span.attr("data-spoken", "").children(text.spoken),
              ]
        );
    },
    referenceLine: (options) => {
      const clock = drawing("ClockChart.ReferenceLine");
      const { d, value, drawn, place } = clockReferenceLine(
        clock,
        box,
        locale,
        "ClockChart.ReferenceLine",
        options.y !== undefined
          ? { y: options.y, format: options.format }
          : { x: options.x, format: options.format }
      );
      const text = referenceSentence(options.label, value, strings.referenceLine);
      return (options.element ?? h.div)
        .attrs({
          ...chartPart("clock-reference-line"),
          "data-variant": options.variant ?? "solid",
          "data-tone": options.tone ?? "default",
          "data-polar-layer": "",
        })
        .children(
          svg("svg")
            .attrs({ viewBox: layerAttrs(box).viewBox, "aria-hidden": "true", focusable: "false" })
            .children(
              svg("path").attrs({ "data-slot": "clock-chart-reference-path", "data-part": "line", d })
            ),
          options.label === undefined || !drawn ? null : placedLabel("label", place, text.text, {}),
          h.span.attr("data-slot", "chart-reference-text").children(text.spoken)
        );
    },
    referenceArea: (options) => {
      const clock = drawing("ClockChart.ReferenceArea");
      const { d, value, drawn, place } = clockReferenceArea(
        clock,
        box,
        locale,
        "ClockChart.ReferenceArea",
        options.y1 !== undefined
          ? { y1: options.y1, y2: options.y2, format: options.format }
          : { x1: options.x1, x2: options.x2, format: options.format }
      );
      const text = referenceSentence(options.label, value, strings.referenceArea);
      return (options.element ?? h.div)
        .attrs({
          ...chartPart("clock-reference-area"),
          "data-tone": options.tone ?? "default",
          "data-polar-layer": "",
        })
        .children(
          svg("svg")
            .attrs({ viewBox: layerAttrs(box).viewBox, "aria-hidden": "true", focusable: "false" })
            .children(
              svg("path").attrs({ "data-slot": "clock-chart-reference-path", "data-part": "area", d })
            ),
          options.label === undefined || !drawn ? null : placedLabel("label", place, text.text, {}),
          h.span.attr("data-slot", "chart-reference-text").children(text.spoken)
        );
    },
    tooltip: (options = {}) => {
      const clock = drawing("ClockChart.Tooltip");
      const content: ClockTooltipContent<Msg> = {
        ...tooltipText,
        total: stackTotalPart(h, clock.text, "ClockChart.TooltipTotal", tooltipAt(core)),
        stacks: clock.text.model.stacks.map(({ id: stack }) => stack),
      };
      const draw =
        options.content ??
        ((parts: ClockTooltipContent<Msg>) => [
          parts.label(),
          parts.items(),
          ...parts.stacks.map((stack) => parts.total({ element: h.div.key(stack), stack })),
        ]);
      return polarTooltip(h, core, options, draw(content));
    },
  };
};
