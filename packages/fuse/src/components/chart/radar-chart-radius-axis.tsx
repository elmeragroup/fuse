"use client";

/**
 * The radar's RadiusAxis: the ring values beside the first spoke, or the opposite one when the
 * series leave that more room, each shown only where it clears its neighbors, the series and the
 * spoke labels. The first paint draws it at rest, and only a chart nothing painted before
 * fades its labels in as the entrance starts.
 */
import type { ReactElement } from "react";

import { radarDrawingIn } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import { formatValue } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import { layoutTicks } from "@elmeragroup/fuse-core/components/chart/layout/cartesian-model";
import { labelBound } from "@elmeragroup/fuse-core/components/chart/layout/label-bound";
import { boxPercent } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import { radarCover, radarRadius, spokeAngle } from "@elmeragroup/fuse-core/components/chart/layout/radar";
import { ringAnchor } from "@elmeragroup/fuse-core/components/chart/layout/ring-labels";
import { spokeLabelFit } from "@elmeragroup/fuse-core/components/chart/radar-chart-dial";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";

import { useLocale } from "../../intl/locale-context";
import { usePolarContext } from "./chart-polar-context";
import type { ChartLayerProps, ValueFormat } from "./chart-types";

/**
 * Props for `RadarChart.RadiusAxis`, a closed part.
 *
 * @public
 */
export type RadarChartRadiusAxisProps = ChartLayerProps & {
  /**
   * The tick label format. The first series' `format` is the default. Without Root's `max`, the
   * series' format also sets the finest ring step. Under `max`, the rings take the steps that fit
   * the radius, whatever the format. The axis shows only the ring values this format prints without
   * rounding. A format coarser than the series' can leave the axis with one label or none, and so
   * can a `max` whose rings fall between the values this format prints.
   */
  format?: ValueFormat;
};

/**
 * The ring values beside the first spoke, each on its ring, 0 among them when the domain spans it,
 * or beside the opposite spoke when the series leave that more room. A value shows only at the
 * widths where it clears its neighbors, the series' edges and dots, and the spoke labels the
 * AngleAxis shows, so a crowded radar shows fewer values, or none.
 *
 * @public
 */
export function RadarChartRadiusAxis({ format, className, style }: RadarChartRadiusAxisProps): ReactElement {
  const { model, box } = usePolarContext("RadarChart.RadiusAxis", ["radar"]);
  const radar = radarDrawingIn(model, "RadarChart.RadiusAxis");
  const { locale } = useLocale();
  const radius = radarRadius(radar.domain, 1);
  const effective = format ?? radar.format;
  // The rings keep every tick, and the axis drops the ones its own format cannot print without
  // rounding.
  const ticks = layoutTicks(radar, effective);
  // Values stay clear of the spoke labels the axis shows past the rim, of the series' edges and
  // dots, and off the center, along whichever of 12 and 6 o'clock leaves them more room. Each width
  // is the label's bound, the widest any common sans draws it, since the page picks the font.
  const spokes = spokeLabelFit(radar);
  const values = ticks.map((tick) => ({
    radius: radius(tick),
    width: labelBound(formatValue(locale, tick, effective, "tick").text),
  }));
  const clearance = {
    inner: 0,
    angles: radar.labels.map((label, index) => ({
      angle: spokeAngle(index, radar.count),
      width: labelBound(label.text),
      shownAt: spokes[index] ?? "none",
    })),
    marks: radarCover(radar),
  };
  const { anchor, shown } = ringAnchor(values, clearance);
  return (
    <div
      data-slot="radar-chart-radius-axis"
      data-polar-layer=""
      aria-hidden="true"
      className={className}
      style={style}>
      {ticks.map((tick, index) => {
        const [left, top] = boxPercent(box, 0, anchor === 180 ? radius(tick) : -radius(tick));
        const min = shown[index] ?? "none";
        return (
          <span
            key={tick}
            {...chartPart("radar-radius-label")}
            data-min={min === "none" ? undefined : min}
            data-hidden={min === "none" ? "" : undefined}
            style={{ "--_x": left, "--_y": top, "--chart-slot": index }}>
            {formatValue(locale, tick, effective, "tick").text}
          </span>
        );
      })}
    </div>
  );
}

Object.assign(RadarChartRadiusAxis, { displayName: "RadarChart.RadiusAxis" });
