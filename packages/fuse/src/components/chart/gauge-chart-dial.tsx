"use client";

/**
 * What a gauge's track, fill and glow draw alike: the notches, every one the same path turned to its
 * place, and the solid band along the sweep. Each layer is an SVG over the cell in the sweep's box,
 * whose dial group the stylesheet scales in by the room the rim layers take. The Root's frame lays
 * the notches out again for the measured dial, so every gap is the same whole number of device
 * pixels, and lights them as the reading's offset passes each one.
 */
import { useMemo, useRef } from "react";
import type { ReactElement } from "react";

import { GAUGE_SOLID, notchPath, notchTurn } from "@elmeragroup/fuse-core/components/chart/gauge-marks";
import type { GaugeGeometry } from "@elmeragroup/fuse-core/components/chart/gauge-model";
import { bandPath, NOMINAL_PIXELS, notchLayout } from "@elmeragroup/fuse-core/components/chart/layout/gauge";
import { viewBoxOf } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import { DIAL_MARKS, litMarks } from "@elmeragroup/fuse-core/components/chart/layout/rings";
import { readingDrawing, trackDrawing } from "@elmeragroup/fuse-core/dom/chart/gauge-drawings";
import type { GaugeDrawing } from "@elmeragroup/fuse-core/dom/chart/gauge-drawings";

import { useGaugeContext } from "./chart-gauge-context";
import type { ChartLayerProps } from "./chart-types";
import { useGaugePainter } from "./gauge-chart-painter";

/** The track's drawing on the frame. */
const drawTrack = (group: SVGGElement, { sweep }: GaugeGeometry): GaugeDrawing => trackDrawing(group, sweep);

/** A reading layer's drawing on the frame. */
const drawReading = (group: SVGGElement, { sweep }: GaugeGeometry): GaugeDrawing =>
  readingDrawing(group, sweep);

/** Props of one dial layer. */
type DialLayerProps = ChartLayerProps & {
  /** The part's display name, which a misplaced part's error names. */
  readonly part: "GaugeChart.Track" | "GaugeChart.Fill" | "GaugeChart.Glow";
  /** The layer's slot. */
  readonly slot: "gauge-chart-track" | "gauge-chart-fill" | "gauge-chart-glow";
  /** Whether the layer draws the whole track or follows the reading. */
  readonly reach: "track" | "reading";
  /** The layer's own attributes, such as the Track's variant. */
  readonly attributes?: Readonly<Record<`data-${string}`, string>>;
};

/**
 * One dial layer: the notches and the solid band, which the stylesheet shows one of by the Track's
 * variant. The server and the first render draw the nominal dial at the reading's rest, so the page
 * shows the reading with JavaScript off, and the frame takes over once Root measures.
 *
 * @param props - The layer's part, slot, reach, attributes, class and style.
 * @returns The layer.
 */
export function GaugeDialLayer({
  part,
  slot,
  reach,
  attributes,
  className,
  style,
}: DialLayerProps): ReactElement {
  const gauge = useGaugeContext(part);
  const { geometry } = gauge.model;
  const { sweep, box } = geometry;
  const group = useRef<SVGGElement>(null);
  const rest = useGaugePainter(gauge, group, geometry, reach === "track" ? drawTrack : drawReading);
  // The markup keys on the geometry and the first rest alone, so a new reading writes nothing here.
  const first = useMemo(() => {
    const layout = notchLayout(sweep, DIAL_MARKS, NOMINAL_PIXELS);
    return {
      path: notchPath(layout),
      turns: Array.from({ length: DIAL_MARKS }, (_, index) => notchTurn(sweep, layout, index)),
      lit: reach === "track" ? 0 : litMarks(rest, sweep.width, DIAL_MARKS),
      band: bandPath(reach === "track" ? sweep.width : rest, GAUGE_SOLID, sweep, null),
    };
  }, [sweep, rest, reach]);
  return (
    <svg
      data-slot={slot}
      data-polar-layer=""
      data-polar-mark={reach === "reading" ? "" : undefined}
      aria-hidden="true"
      focusable="false"
      viewBox={viewBoxOf(box)}
      className={className}
      style={style}
      {...attributes}>
      <g ref={group} data-part="gauge-dial">
        <g data-part="notches">
          {first.turns.map((turn, index) => (
            <path
              key={index}
              data-slot="gauge-chart-notch"
              data-lit={index < first.lit ? "" : undefined}
              d={first.path}
              transform={turn}
            />
          ))}
        </g>
        <path data-part="solid" d={first.band} />
      </g>
    </svg>
  );
}

Object.assign(GaugeDialLayer, { displayName: "GaugeChart.DialLayer" });
