"use client";

// Chart.Background repeats one of core's tiles over the plot and fades it out toward its edges.

import type { ReactElement } from "react";

import {
  BACKGROUND_FADE,
  BACKGROUND_SOFTEN,
  BACKGROUND_TILES,
} from "@elmeragroup/fuse-core/components/chart/chart-background-tiles";

import { useSvgIdPrefix } from "./chart-svg-id";
import type { ChartBackgroundPattern, ChartLayerProps } from "./chart-types";

/**
 * Props for `Chart.Background`, a closed part.
 *
 * @public
 */
export type ChartBackgroundProps = ChartLayerProps & {
  /** The pattern drawn behind the marks. */
  variant?: ChartBackgroundPattern;
};

/** One pattern's tile, drawn from core's table. */
function PatternTile({
  id,
  variant,
}: {
  readonly id: string;
  readonly variant: ChartBackgroundPattern;
}): ReactElement {
  const { width, height, transform, marks } = BACKGROUND_TILES[variant];
  return (
    <pattern
      id={id}
      width={String(width)}
      height={String(height)}
      patternUnits="userSpaceOnUse"
      patternTransform={transform}>
      {marks.map(({ tag: Tag, attributes }, index) => (
        // A tile's marks never reorder, so the position is their identity.
        <Tag key={index} {...attributes} />
      ))}
    </pattern>
  );
}

/**
 * A decorative pattern behind the marks, in the border role. A blurred alpha mask fades it out
 * toward the plot's edges, so the pattern shows most in the plot's middle. It is plot output that
 * readers skip, and it draws behind every mark wherever it sits among Root's children.
 *
 * @public
 */
export function ChartBackground({ variant = "dots", className, style }: ChartBackgroundProps): ReactElement {
  const id = useSvgIdPrefix("chart-bg");
  const pattern = `${id}-pattern`;
  const mask = `${id}-fade`;
  const soften = `${id}-soften`;
  return (
    <svg
      data-slot="chart-background"
      data-variant={variant}
      aria-hidden="true"
      className={className}
      style={style}>
      <defs>
        <PatternTile id={pattern} variant={variant} />
        <filter id={soften}>
          <feGaussianBlur stdDeviation={String(BACKGROUND_SOFTEN)} />
        </filter>
        <mask id={mask} maskUnits="userSpaceOnUse" mask-type="alpha">
          <rect {...BACKGROUND_FADE} fill="currentColor" filter={`url(#${soften})`} />
        </mask>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${pattern})`} mask={`url(#${mask})`} />
    </svg>
  );
}

Object.assign(ChartBackground, { displayName: "Chart.Background" });
