"use client";

/**
 * The clock's RadiusAxis, the ring values along the 12 o'clock spoke, or the 6 o'clock one when
 * the marks leave that more room, each shown only where it clears its neighbors. The first paint
 * draws it at rest.
 */
import { useMemo } from "react";
import type { ReactElement } from "react";

import { clockDrawingIn } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import { clockCover } from "@elmeragroup/fuse-core/components/chart/clock-chart-part";
import { formatValue } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import { layoutTicks } from "@elmeragroup/fuse-core/components/chart/layout/cartesian-model";
import { labelBound } from "@elmeragroup/fuse-core/components/chart/layout/label-bound";
import { boxPercent } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import { ringAnchor } from "@elmeragroup/fuse-core/components/chart/layout/ring-labels";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";

import { useLocale } from "../../intl/locale-context";
import { usePolarContext } from "./chart-polar-context";
import type { ChartLayerProps, ValueFormat } from "./chart-types";

/**
 * Props for `ClockChart.RadiusAxis`, a closed part.
 *
 * @public
 */
export type ClockChartRadiusAxisProps = ChartLayerProps & {
  /**
   * The tick label format. Defaults to the first series' `format`. The values show beside the 12
   * o'clock spoke, or the 6 o'clock one when the marks leave that more room, and only where they
   * clear the marks and the labels, so a crowded dial shows fewer values.
   */
  format?: ValueFormat;
};

/**
 * The ring values beside the 12 o'clock spoke, each on its ring, or beside the 6 o'clock spoke
 * when the marks leave that more room. A value shows only at the widths where it clears its
 * neighbors, the marks, the cycle labels the AngleAxis shows and the center's text, so a crowded
 * dial shows fewer values, or none.
 *
 * @public
 */
export function ClockChartRadiusAxis({ format, className, style }: ClockChartRadiusAxisProps): ReactElement {
  const { model, box } = usePolarContext("ClockChart.RadiusAxis", ["clock"]);
  const clock = clockDrawingIn(model, "ClockChart.RadiusAxis");
  const { locale } = useLocale();
  const valueFormat = format ?? clock.format;
  // The fit probes the marks many times per value, so it runs once per drawing, format and locale.
  const { rings, anchor, shown } = useMemo(() => {
    const kept = layoutTicks(clock, valueFormat).flatMap((tick) => {
      const radius = clock.radius(tick);
      return radius < clock.inner - 1e-9 || radius > 1 + 1e-9 ? [] : [{ tick, radius }];
    });
    // Values stay clear of the angle labels the axis shows past the rim, of the marks at rest, and
    // of the center text in the hole, along whichever of 12 and 6 o'clock leaves them more room.
    // Each width is the label's bound, the widest any common sans draws it, since the page picks
    // the font.
    const values = kept.map(({ tick, radius }) => ({
      radius,
      width: labelBound(formatValue(locale, tick, valueFormat, "tick").text),
    }));
    const fit = ringAnchor(values, {
      inner: (clock.inner * Math.SQRT2) / 2,
      angles: clock.labels.map((label) => ({
        angle: label.angle,
        width: labelBound(label.text.text),
        shownAt: label.visibility,
      })),
      marks: clockCover(clock),
    });
    return { rings: kept, ...fit };
  }, [clock, valueFormat, locale]);
  return (
    <div
      data-slot="clock-chart-radius-axis"
      data-polar-layer=""
      aria-hidden="true"
      className={className}
      style={style}>
      {rings.map(({ tick, radius }, index) => {
        const [left, top] = boxPercent(box, 0, anchor === 180 ? radius : -radius);
        const min = shown[index] ?? "none";
        return (
          <span
            key={tick}
            {...chartPart("clock-radius-label")}
            data-min={min === "none" ? undefined : min}
            data-hidden={min === "none" ? "" : undefined}
            style={{ "--_x": left, "--_y": top }}>
            {formatValue(locale, tick, valueFormat, "tick").text}
          </span>
        );
      })}
    </div>
  );
}

Object.assign(ClockChartRadiusAxis, { displayName: "ClockChart.RadiusAxis" });
