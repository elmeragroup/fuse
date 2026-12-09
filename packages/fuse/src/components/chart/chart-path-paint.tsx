"use client";

/**
 * The paint of a Line or an Area, drawn from core's `pathGradient`, which holds the rule.
 */
import type { ReactElement } from "react";

import type { SeriesPaint } from "@elmeragroup/fuse-core/components/chart/chart-paint";
import { pathGradient } from "@elmeragroup/fuse-core/components/chart/chart-path-paint";
import type { PlotFrame } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";

/**
 * The gradient a series path paints from, or nothing for a single role, which paints through the
 * series' own color.
 *
 * @param props - The gradient's id, the series paint and the frame it draws in.
 * @returns The gradient, or null.
 */
export function PathPaint({
  id,
  paint,
  frame,
}: {
  readonly id: string;
  readonly paint: SeriesPaint;
  readonly frame: PlotFrame;
}): ReactElement | null {
  const gradient = pathGradient(paint, frame);
  if (gradient === null) return null;
  return (
    <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={gradient.x2} y2={gradient.y2}>
      {gradient.stops.map((stop, index) => (
        // The stops never reorder within one gradient, so the position is their identity.
        <stop key={index} offset={stop.offset} style={{ "--chart-stop": stop.paint }} />
      ))}
    </linearGradient>
  );
}

Object.assign(PathPaint, { displayName: "Chart.PathPaint" });
