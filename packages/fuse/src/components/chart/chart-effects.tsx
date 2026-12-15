"use client";

import { useLayoutEffect, useRef } from "react";
import type { ReactElement, ReactNode } from "react";

import { pointAlong, slotCenterAt } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { writeStyle } from "@elmeragroup/fuse-core/dom/chart/chart-dom";
import { partSelector } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import { glideLength, snapGlide, stepSpring } from "@elmeragroup/fuse-core/dom/chart/chart-spring";

import { useChartRoot, usePlotLayout } from "./chart-context";
import { useChartFollower } from "./chart-followers";
import { useChartFrame } from "./chart-plot";
import type { ChartLayerProps } from "./chart-types";

/**
 * Props for `Chart.Glow`, a closed part.
 *
 * @public
 */
export type ChartGlowProps = ChartLayerProps & {
  /** The marks to glow. */
  children?: ReactNode;
};

/**
 * Props for `Chart.Reveal`, a closed part.
 *
 * @public
 */
export type ChartRevealProps = ChartLayerProps & {
  /** The marks to reveal. */
  children?: ReactNode;
};

/**
 * Wraps marks and glows their drawn layer, so the glow follows the mark's curve, group slot and
 * shape. Each bar series casts a halo of its own color at half alpha, and each line or area series
 * one at full alpha.
 *
 * @public
 */
export function ChartGlow({ className, style, children }: ChartGlowProps): ReactElement {
  return (
    <div data-slot="chart-glow" aria-hidden="true" className={className} style={style}>
      {children}
    </div>
  );
}

/** The series a Reveal masks, which each take the active slot's place. */
const MASKED = partSelector("line-series", "area-series", "dots");

/** The series a Reveal's wrapper holds that its mask dims. */
function masked(element: Element): SVGElement[] {
  return [...element.children].flatMap((series) =>
    series instanceof SVGElement && series.matches(MASKED) ? [series] : []
  );
}

/**
 * Wraps lines, areas and dots and shows them at full strength up to the active slot, as a hover
 * trace. Past the active slot they draw at `--chart-hover-dim`, in their own color, so forced
 * colors and color-vision deficiency keep each series apart. With no slot active they draw
 * whole. Root writes the active slot's place on each series it masks, and a pointer step glides the
 * edge there on the crosshair's spring, so it moves with the crosshair and the active dot. A key
 * step, showing, a commit and reduced motion place it at once, and a pointer move renders nothing
 * in React.
 *
 * @public
 */
export function ChartReveal({ className, style, children }: ChartRevealProps): ReactElement {
  const context = useChartRoot("Chart.Reveal");
  const drawn = useChartFrame("Chart.Reveal", usePlotLayout("Chart.Reveal"));
  const node = useRef<HTMLDivElement>(null);
  // Where the edge rested, which the next step glides from.
  const shown = useRef<number | null>(null);
  useChartFollower("Chart.Reveal", (active, cause) => {
    const element = node.current;
    const window = context.model.window;
    if (element === null) return;
    const at =
      active === null || drawn === null || window === null
        ? null
        : pointAlong(drawn.frame, slotCenterAt(drawn.frame, active.slot - window.first));
    const from = shown.current;
    shown.current = at;
    // A pointer step glides the edge from where it rested. Showing, hiding, a key step, a commit and
    // reduced motion, which Root repaints as a commit, place it at once.
    const glides = at !== null && from !== null && cause === "glide-step" && !context.motion.snaps();
    const spring = glides ? stepSpring(context.store) : null;
    for (const series of masked(element)) {
      // The property does not inherit, so it goes on each series the mask dims and no deeper.
      writeStyle(series, "--chart-active-x", at === null ? null : `${String(at)}px`);
      if (at === null || from === null || spring === null) snapGlide(series);
      else glideLength(series, "--chart-active-x", at, from - at, spring);
    }
  });
  useLayoutEffect(() => {
    const element = node.current;
    return () => {
      if (element !== null) for (const series of masked(element)) snapGlide(series);
    };
  }, []);
  return (
    <div
      ref={node}
      data-slot="chart-reveal"
      data-follow=""
      aria-hidden="true"
      className={className}
      style={style}>
      {children}
    </div>
  );
}

Object.assign(ChartGlow, { displayName: "Chart.Glow" });
Object.assign(ChartReveal, { displayName: "Chart.Reveal" });
