"use client";

/**
 * The glow of a series that a scale or a threshold paints by value, as React draws it: the filter
 * core's `glowFilter` lays out, blurring the marks' own pixels so each halo takes the color of the
 * mark it surrounds.
 */
import type { ReactElement } from "react";

import { glowFilter, valueGlowWiring } from "@elmeragroup/fuse-core/components/chart/chart-glow";
import type { GlowRegion, Halo } from "@elmeragroup/fuse-core/components/chart/chart-glow";
import type { SeriesPaint } from "@elmeragroup/fuse-core/components/chart/chart-paint";

/** The filter a value-painted series' marks glow through. */
function ValueGlowFilter({
  id,
  region,
  halo,
}: {
  readonly id: string;
  readonly region: GlowRegion;
  readonly halo: Halo;
}): ReactElement {
  const { x, y, width, height, deviation, alpha } = glowFilter(region, halo);
  // The region sits in the marks' user space, so a flat line, whose box has no height, still glows.
  return (
    <filter
      id={id}
      filterUnits="userSpaceOnUse"
      x={x}
      y={y}
      width={width}
      height={height}
      colorInterpolationFilters="sRGB">
      <feGaussianBlur in="SourceGraphic" stdDeviation={deviation} result="blur" />
      <feComponentTransfer in="blur" result="halo">
        <feFuncA type="linear" slope={alpha} />
      </feComponentTransfer>
      <feMerge>
        <feMergeNode in="halo" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  );
}

Object.assign(ValueGlowFilter, { displayName: "Chart.ValueGlowFilter" });

/** What a series painted by value writes so that `Chart.Glow` blurs it through its own filter. */
export type ValueGlow = {
  /** The series element's `data-paint`, on which `chart.css` swaps the series' shadow for the filter. */
  readonly paint: "value";
  /** The series element's `--_glow`, which `chart.css` applies only inside `Chart.Glow`. */
  readonly url: string;
  /** The filter, for the series' `<defs>`, over the region its marks draw in. */
  readonly filter: (region: GlowRegion) => ReactElement;
};

/**
 * The glow wiring of one series.
 *
 * @param paint - The series paint.
 * @param prefix - The series' SVG id prefix.
 * @param halo - `PATH_GLOW` or `BAR_GLOW`.
 * @returns The wiring for a scale or a threshold, or null for a role or a role list, which glow
 *   through the CSS shadow.
 */
export function valueGlow(paint: SeriesPaint, prefix: string, halo: Halo): ValueGlow | null {
  const wiring = valueGlowWiring(paint, prefix);
  if (wiring === null) return null;
  return {
    paint: wiring.paint,
    url: wiring.url,
    filter: (region) => <ValueGlowFilter id={wiring.id} region={region} halo={halo} />,
  };
}
