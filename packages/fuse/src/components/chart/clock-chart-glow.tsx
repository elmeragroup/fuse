"use client";

/**
 * The clock's Glow, which wraps clock marks and glows them.
 */
import type { ReactElement, ReactNode } from "react";

import { usePolarContext } from "./chart-polar-context";
import type { ChartLayerProps } from "./chart-types";

/**
 * Props for `ClockChart.Glow`, a closed part.
 *
 * @public
 */
export type ClockChartGlowProps = ChartLayerProps & {
  /** The clock marks to glow. */
  children?: ReactNode;
};

/**
 * A wrapper that glows the clock marks inside it. A series of one paint casts its color as a line's
 * or a bar's glow does. A series painted by value glows through a filter that blurs its own pixels,
 * so each halo takes its mark's step.
 *
 * @public
 */
export function ClockChartGlow({ children, className, style }: ClockChartGlowProps): ReactElement {
  usePolarContext("ClockChart.Glow", ["clock"]);
  return (
    <div data-slot="clock-chart-glow" className={className} style={style}>
      {children}
    </div>
  );
}

Object.assign(ClockChartGlow, { displayName: "ClockChart.Glow" });
