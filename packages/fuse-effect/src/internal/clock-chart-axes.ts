// The ClockChart's dial parts: the Grid, the AngleAxis and the RadiusAxis, the Scrubber and Now.
import { minOf, rayPlace, spokePath } from "@elmeragroup/fuse-core/components/chart/clock-chart-dial";
import { clockCover } from "@elmeragroup/fuse-core/components/chart/clock-chart-part";
import { formatSlot } from "@elmeragroup/fuse-core/components/chart/format/time-format";
import { formatValue } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import { layoutTicks } from "@elmeragroup/fuse-core/components/chart/layout/cartesian-model";
import { ringPath, sectorPath } from "@elmeragroup/fuse-core/components/chart/layout/clock-path";
import { labelBound } from "@elmeragroup/fuse-core/components/chart/layout/label-bound";
import { labelWidth } from "@elmeragroup/fuse-core/components/chart/layout/label-width";
import { boxPercent, polarPoint } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import { fitHandLabel, ringAnchor } from "@elmeragroup/fuse-core/components/chart/layout/ring-labels";
import { pathNumber } from "@elmeragroup/fuse-core/components/chart/layout/rounding";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";

import { styleOf } from "./chart-style";
import { svg } from "./chart-svg";
import type { ClockRender } from "./clock-chart-render";
import type { ClockChartParts } from "./clock-chart-types";
import { layerAttrs } from "./polar-item-parts";
import { attributed } from "./styled";

/** The padding either side of Now's label on its chip, in CSS pixels. */
const NOW_CHIP = 4;

/**
 * The dial parts of one render.
 *
 * @param render - The render's context.
 * @returns The parts.
 */
export const clockAxisParts = <Msg>(
  render: ClockRender<Msg>
): Pick<ClockChartParts<Msg>, "grid" | "angleAxis" | "radiusAxis" | "scrubber" | "now"> => {
  const { h, core, locale, box, drawing, placedLabel } = render;
  return {
    grid: (options = {}) => {
      const clock = drawing("ClockChart.Grid");
      const rings = clock.ticks.flatMap((tick) => {
        const radius = clock.radius(tick);
        return radius > clock.inner + 1e-9 && radius <= 1 + 1e-9 ? [{ tick, radius }] : [];
      });
      return attributed(options.element ?? h.svg, {
        "data-slot": "clock-chart-grid",
        "data-variant": options.variant ?? "solid",
        ...layerAttrs(box),
      }).children(
        svg("path")
          .key("hole")
          .attrs({
            "data-slot": "clock-chart-grid-ring",
            "data-part": "hole",
            d: ringPath(clock.inner),
          }),
        ...rings.map(({ tick, radius }) =>
          svg("path")
            .key(String(tick))
            .attrs({
              "data-slot": "clock-chart-grid-ring",
              "data-zero": clock.zero !== null && tick === 0 ? "" : undefined,
              d: ringPath(radius),
            })
        ),
        ...clock.labels.map((label) =>
          svg("path")
            .key(`spoke-${String(label.start)}`)
            .attrs({ "data-slot": "clock-chart-spoke", d: spokePath(label.angle, clock.inner, 1) })
        )
      );
    },
    angleAxis: (options = {}) => {
      const clock = drawing("ClockChart.AngleAxis");
      const { domain } = clock.text.model;
      const timeZone = domain.kind === "time" ? domain.timeZone : "UTC";
      const { format } = options;
      const texts = clock.labels.map((label) =>
        format === undefined
          ? label.text.text
          : formatSlot(locale, timeZone, label.start, label.unit, format, "tick").text
      );
      // A format of its own thins its labels by the widths it prints, as the cycle's labels thin by theirs.
      const visibility =
        format === undefined ? clock.labels.map((label) => label.visibility) : clock.fitLabels(texts);
      return core
        .labelInk(options.element ?? h.div)
        .attrs({
          "data-slot": "clock-chart-angle-axis",
          "data-polar-layer": "",
          "data-outside": "",
          "aria-hidden": "true",
        })
        .children(
          ...clock.labels.map((label, index) => {
            const text = texts[index] ?? "";
            const shown = visibility[index] ?? "none";
            return placedLabel(
              String(label.start),
              rayPlace(box, label.angle, labelWidth(text), "outside"),
              text,
              {
                part: "clock-angle-label",
                min: minOf(shown),
                hidden: shown === "none",
              }
            );
          })
        );
    },
    radiusAxis: (options = {}) => {
      const clock = drawing("ClockChart.RadiusAxis");
      const format = options.format ?? clock.format;
      const rings = layoutTicks(clock, format).flatMap((tick) => {
        const radius = clock.radius(tick);
        return radius < clock.inner - 1e-9 || radius > 1 + 1e-9 ? [] : [{ tick, radius }];
      });
      const text = (tick: number) => formatValue(locale, tick, format, "tick").text;
      // Values stay clear of the angle labels past the rim, of the marks at rest, and of the
      // center text in the hole, along whichever of 12 and 6 o'clock leaves them more room.
      const { anchor, shown } = ringAnchor(
        rings.map(({ tick, radius }) => ({ radius, width: labelBound(text(tick)) })),
        {
          inner: (clock.inner * Math.SQRT2) / 2,
          angles: clock.labels.map((label) => ({
            angle: label.angle,
            width: labelBound(label.text.text),
            shownAt: label.visibility,
          })),
          marks: clockCover(clock),
        }
      );
      return (options.element ?? h.div)
        .attrs({
          "data-slot": "clock-chart-radius-axis",
          "data-polar-layer": "",
          "aria-hidden": "true",
        })
        .children(
          ...rings.map(({ tick, radius }, index) => {
            const [left, top] = boxPercent(box, 0, anchor === 180 ? radius : -radius);
            const min = shown[index] ?? "none";
            return h.span
              .key(String(tick))
              .attrs({
                ...chartPart("clock-radius-label"),
                "data-min": min === "none" ? undefined : String(min),
                "data-hidden": min === "none" ? "" : undefined,
                style: styleOf([
                  ["--_x", left],
                  ["--_y", top],
                ]),
              })
              .children(text(tick));
          })
        );
    },
    scrubber: (options = {}) => {
      const { count, inner } = drawing("ClockChart.Scrubber");
      const variant = options.variant ?? "line";
      const width = count === 0 ? 0 : 360 / count;
      return attributed(options.element ?? h.svg, {
        "data-slot": "clock-chart-scrubber",
        "data-variant": variant,
        ...layerAttrs(box),
      }).children(
        svg("g")
          .attr("data-part", "hand")
          .children(
            svg("path").attrs({
              "data-slot": "clock-chart-scrubber-path",
              "data-part": variant === "band" ? "band" : "line",
              d: variant === "band" ? sectorPath(0, width, inner, 1) : spokePath(0, inner, 1),
            })
          )
      );
    },
    now: (options = {}) => {
      const clock = drawing("ClockChart.Now");
      const { now } = clock;
      const { label: text } = options;
      // The label shows from the narrowest width that keeps it clear of the hole.
      const fit =
        now === null || text === undefined
          ? "none"
          : fitHandLabel({ angle: now.angle, width: labelWidth(text) + 2 * NOW_CHIP }, clock.inner);
      const tip = now === null ? null : polarPoint(now.angle, 1);
      const at = tip === null ? "" : `M${pathNumber(tip.x)},${pathNumber(tip.y)}h0`;
      // Now's label is a chip, which is what sits on the hand.
      return core
        .labelBox(options.element ?? h.div)
        .attrs({
          ...chartPart("clock-now"),
          "data-tone": options.tone ?? "default",
          "data-polar-layer": "",
          "aria-hidden": "true",
        })
        .children(
          ...(now === null
            ? []
            : [
                svg("svg")
                  .key("hand")
                  .attrs({ viewBox: layerAttrs(box).viewBox, focusable: "false" })
                  .children(
                    svg("path").attrs({
                      "data-slot": "clock-chart-now-path",
                      "data-part": "hand",
                      d: spokePath(now.angle, clock.inner, 1),
                    }),
                    svg("path").attrs({
                      "data-slot": "clock-chart-now-path",
                      "data-part": "ping",
                      d: at,
                    }),
                    svg("path").attrs({
                      "data-slot": "clock-chart-now-path",
                      "data-part": "dot",
                      d: at,
                    })
                  ),
                text === undefined
                  ? null
                  : placedLabel("label", rayPlace(box, now.angle, labelWidth(text), "inside"), text, {
                      min: fit === "none" ? undefined : fit,
                      hidden: fit === "none",
                    }),
              ])
        );
    },
  };
};
