"use client";

/**
 * A gauge's ruler: ticks along the sweep, a label at each major tick, and every tick the reading has
 * passed brightened, from the offset the Root's loop shows, so the ticks brighten as the fill
 * sweeps past them.
 */
import { useMemo, useRef } from "react";
import type { ReactElement } from "react";

import { formatUnitless } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import { GAUGE_INSIDE_LABEL } from "@elmeragroup/fuse-core/components/chart/gauge-marks";
import {
  GAUGE_RADII,
  gaugeAngle,
  insideRulerLabelFit,
  insideRulerReadings,
  reached,
  rulerLabelFit,
  rulerSpacing,
  rulerTicks,
} from "@elmeragroup/fuse-core/components/chart/layout/gauge";
import type { RulerTick } from "@elmeragroup/fuse-core/components/chart/layout/gauge";
import { polarPoint, viewBoxOf } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import type { Sweep } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import { pathNumber } from "@elmeragroup/fuse-core/components/chart/layout/rounding";
import { rulerDrawing } from "@elmeragroup/fuse-core/dom/chart/gauge-drawings";
import type { GaugeDrawing } from "@elmeragroup/fuse-core/dom/chart/gauge-drawings";

import { useGaugeContext } from "./chart-gauge-context";
import type { ChartLayerProps, ValueFormat } from "./chart-types";
import { useGaugePainter } from "./gauge-chart-painter";

/**
 * Props for `GaugeChart.Ruler`, a closed part.
 *
 * @public
 */
export type GaugeChartRulerProps = ChartLayerProps & {
  /**
   * Where the ruler sits. `inside` draws it inside the track, and `outside` at the rim, where the
   * dial makes room for it and its labels. An inside ruler hides labels that would overlap each other
   * or the center value, and keeps every tick.
   */
  variant?: "inside" | "outside";
  /**
   * The intervals between `min` and `max`, a whole number of 1 or more. Defaults to the domain's
   * round step for about five majors, each split by the step's leading digit, so 0 to 5 kWh takes
   * 25, a tick each 0.2 kWh.
   */
  ticks?: number;
  /** How many intervals one major tick spans, a whole number of 1 or more. Set it with `ticks`. */
  majorEvery?: number;
  /** The labels' number format, without its unit. Defaults to Root's `valueFormat`. */
  format?: ValueFormat;
};

/**
 * What the ruler lays out from: the sweep, its ticks, and the indexes of the labels it draws, one per
 * major a figure shows.
 */
type RulerLayout = { readonly sweep: Sweep; readonly marks: readonly RulerTick[]; readonly labels: string };

/** The ruler's drawing on the frame: every tick and label the offset has passed brightened. */
const drawRuler = (layer: HTMLDivElement, { marks }: RulerLayout): GaugeDrawing => rulerDrawing(layer, marks);

/**
 * The ruler: a tick each interval from `min` to `max`, a longer one and a label at each major, and
 * each tick and label the fill has passed in the foreground role, the rest muted. Labels print the
 * number alone in Root's locale, since the center names the unit. `inside` hangs the ticks in from
 * inside the track; `outside` stands them at the rim, outside a `Zone` band, with the labels past
 * them.
 *
 * @public
 */
export function GaugeChartRuler({
  variant = "inside",
  ticks,
  majorEvery,
  format,
  className,
  style,
}: GaugeChartRulerProps): ReactElement {
  const gauge = useGaugeContext("GaugeChart.Ruler");
  const { model } = gauge;
  const { domain, sweep, box } = model.geometry;
  const spacing = useMemo(() => {
    const fallback = rulerSpacing(domain);
    return { ticks: ticks ?? fallback.ticks, majorEvery: majorEvery ?? fallback.majorEvery };
  }, [domain, ticks, majorEvery]);
  const marks = useMemo(() => rulerTicks(domain, sweep, spacing), [domain, sweep, spacing]);
  const labelFormat = format ?? model.format;
  const layer = useRef<HTMLDivElement>(null);
  const outside = variant === "outside";
  // The outside ticks start at the rim and the inside ticks start inside the track, and both run inward.
  const top = outside ? 1 : GAUGE_RADII.rulerInside;
  const width = box.right - box.left;
  const height = box.bottom - box.top;
  const text = (mark: RulerTick): string => formatUnitless(model.locale, mark.value, labelFormat).text;
  // An outside ruler's labels ask the frame for the gutter their numbers need. The frame keeps it
  // down to the narrowest figure that shows a number asking for it. Each label hides in a figure
  // too narrow to hold it. An inside ruler's labels thin where they would overlap each other or the
  // center, and a label that no figure shows draws none.
  const fit = outside ? rulerLabelFit(sweep, marks, text) : undefined;
  const shownFrom =
    fit?.shownFrom ??
    insideRulerLabelFit(
      sweep,
      marks,
      text,
      GAUGE_INSIDE_LABEL,
      insideRulerReadings(model.locale, domain, model.format)
    );
  // Register the painter again when the rendered label indexes change. It collects the label nodes
  // during registration.
  const labels = marks.flatMap((_, index) => (shownFrom[index] === undefined ? [] : [index])).join(" ");
  const layout = useMemo((): RulerLayout => ({ sweep, marks, labels }), [sweep, marks, labels]);
  const firstRest = useGaugePainter(gauge, layer, layout, drawRuler);
  return (
    <div
      ref={layer}
      data-slot="gauge-chart-ruler"
      data-variant={variant}
      data-room={fit?.room}
      data-room-from={fit?.roomFrom}
      data-polar-layer=""
      aria-hidden="true"
      className={className}
      style={{
        "--_box-l": box.left,
        "--_box-t": box.top,
        "--_box-w": width,
        "--_box-h": height,
        ...style,
      }}>
      <svg viewBox={viewBoxOf(box)} focusable="false">
        <g data-part="gauge-dial">
          {marks.map((mark, index) => {
            const angle = gaugeAngle(sweep, mark.offset);
            const length = mark.major ? GAUGE_RADII.majorTick : GAUGE_RADII.minorTick;
            const from = polarPoint(angle, top);
            const to = polarPoint(angle, top - length);
            return (
              <line
                key={index}
                data-slot="gauge-chart-tick"
                data-tick={index}
                data-major={mark.major ? "" : undefined}
                data-passed={reached(mark.offset, firstRest) ? "" : undefined}
                x1={pathNumber(from.x)}
                y1={pathNumber(from.y)}
                x2={pathNumber(to.x)}
                y2={pathNumber(to.y)}
              />
            );
          })}
        </g>
      </svg>
      {marks.map((mark, index) => {
        // A minor tick has no label, and neither has a label that no figure shows.
        const min = shownFrom[index];
        if (min === undefined) return null;
        const angle = gaugeAngle(sweep, mark.offset);
        const at = polarPoint(angle, outside ? 1 : GAUGE_INSIDE_LABEL);
        // The label extends from its anchor outward past the rim, or inward inside the track.
        const away = polarPoint(angle, outside ? 1 : -1);
        return (
          <span
            key={index}
            data-slot="gauge-chart-ruler-label"
            data-tick={index}
            data-min={min}
            data-passed={reached(mark.offset, firstRest) ? "" : undefined}
            style={{
              "--_x": pathNumber(at.x),
              "--_y": pathNumber(at.y),
              "--_dx": pathNumber(away.x),
              "--_dy": pathNumber(away.y),
            }}>
            {text(mark)}
          </span>
        );
      })}
    </div>
  );
}

Object.assign(GaugeChartRuler, { displayName: "GaugeChart.Ruler" });
