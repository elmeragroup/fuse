"use client";

/**
 * The Track, which is the unfilled sweep behind a gauge pie, with the Pie's corners, or behind each
 * ring, with the ring's caps. It has a module of its own, so a pie's center ships no ring code.
 */
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ReactElement } from "react";

import { pieDrawingOf, radialDrawingOf } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import type { PieDrawing, RadialDrawing } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import { arcPath, ringTrack } from "@elmeragroup/fuse-core/components/chart/layout/arc-path";
import { viewBoxOf } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import { TRACK_GROW, TRACK_GROW_DURATION } from "@elmeragroup/fuse-core/components/chart/layout/polar-motion";
import { pieFrameOf, POP_DURATION, POP_EASING } from "@elmeragroup/fuse-core/dom/chart/chart-pie-frame";
import { ringDash, ringFrameOf } from "@elmeragroup/fuse-core/dom/chart/chart-ring-frame";
import type { RingPlace } from "@elmeragroup/fuse-core/dom/chart/chart-ring-frame";

import { usePolarContext } from "./chart-polar-context";
import type { PolarContextValue } from "./chart-polar-context";
import type { ChartLayerProps } from "./chart-types";

/**
 * Props for `PieChart.Track`, a closed part.
 *
 * @public
 */
export type PieChartTrackProps = ChartLayerProps;

/** A pie's Track, which the pie's frame paints with the slices' corners. */
function PieTrack({
  pie,
  polar,
}: {
  readonly pie: PieDrawing;
  readonly polar: PolarContextValue;
}): ReactElement {
  const path = useRef<SVGPathElement>(null);
  const [frame] = useState(() =>
    pieFrameOf(polar.motion, {
      innerRadius: pie.innerRadius,
      cornerRadius: 0,
      sweep: pie.fill,
      track: pie.track,
    })
  );
  useLayoutEffect(() => {
    const node = path.current;
    return node === null ? undefined : frame.track(node);
  }, [frame]);
  // React writes the path once, at no corner, and the frame writes it with the slices' corners.
  const [first] = useState(() =>
    arcPath({
      innerRadius: pie.innerRadius,
      outerRadius: 1,
      startAngle: pie.track.start,
      endAngle: pie.track.end,
    })
  );
  return <path ref={path} data-slot="pie-chart-track" d={first} />;
}

/** One ring's Track: its whole sweep, with the ring's caps, which the radial frame paints. */
function RingTrack({
  radial,
  index,
  polar,
}: {
  readonly radial: RadialDrawing;
  readonly index: number;
  readonly polar: PolarContextValue;
}): ReactElement {
  const ring = radial.rings[index];
  const path = useRef<SVGPathElement>(null);
  const [frame] = useState(() => ringFrameOf(polar.motion, radial.sweep));
  const band = ring === undefined ? 0 : ring.band.outer - ring.band.inner;
  const radius = ring?.band.radius ?? 0;
  const place = useMemo((): RingPlace => ({ radius, band, mode: "dash" }), [radius, band]);
  useLayoutEffect(() => {
    const node = path.current;
    return node === null ? undefined : frame.track(node, place);
  }, [frame, place]);
  const [first] = useState(() => ringDash(radial.sweep.width, place, radial.sweep, null));
  return (
    <path
      ref={path}
      data-slot="pie-chart-track"
      data-chart-ring=""
      data-chart-ring-track=""
      d={ringTrack(radius, radial.sweep)}
      pathLength={radial.sweep.width}
      strokeDasharray={first.dasharray}
      strokeDashoffset={first.dashoffset}
      strokeLinecap={first.linecap}
      style={{ "--chart-slot": index, "--_band": band }}
    />
  );
}

/**
 * The unfilled sweep. Behind a gauge pie it is the whole sweep from `startAngle` to `endAngle`, with
 * the Pie's `cornerRadius`, which the slices fill only to their total's share of `max`. Behind each
 * ring it is the ring's whole sweep with the ring's caps. It draws at once, before the marks'
 * entrance, and a ring's track scales out from the center as the chart comes into view.
 *
 * @public
 */
export function PieChartTrack({ className, style }: PieChartTrackProps): ReactElement {
  const polar = usePolarContext("PieChart.Track", ["pie", "radial"]);
  const { model, box } = polar;
  const pie = pieDrawingOf(model);
  const radial = radialDrawingOf(model);
  if (pie === null && radial === null) return <></>;
  return (
    <svg
      data-layer="track"
      data-polar-layer=""
      aria-hidden="true"
      focusable="false"
      viewBox={viewBoxOf(box)}
      className={className}
      style={{
        "--_spring-duration": POP_DURATION,
        "--_spring-easing": POP_EASING,
        "--_grow-duration": TRACK_GROW_DURATION,
        "--_grow-easing": TRACK_GROW.easing,
        ...style,
      }}>
      {pie === null ? null : <PieTrack pie={pie} polar={polar} />}
      {radial?.rings.map((ring, index) => (
        <RingTrack key={ring.key} radial={radial} index={index} polar={polar} />
      ))}
    </svg>
  );
}

Object.assign(PieChartTrack, { displayName: "PieChart.Track" });
