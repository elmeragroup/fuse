"use client";

/**
 * Root's entrance as a layout effect over core's `runEntrance`, which plays it once, the first time
 * the plot comes into view.
 */
import { useLayoutEffect } from "react";
import type { RefObject } from "react";

import type { ChartMotion } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import { runEntrance } from "@elmeragroup/fuse-core/dom/chart/chart-entrance";
import type { EntranceStore } from "@elmeragroup/fuse-core/dom/chart/chart-entrance";

/**
 * Runs Root's entrance from Root's first commit, before any mark places, and stops it in the
 * effect's cleanup, which React Activity runs before it hides the chart, so the cancel that hiding
 * fires reaches no listener and the effect that runs on show finds the entrance started.
 *
 * @param store - The Root's store, whose phase marks read as they draw.
 * @param motion - The Root's loop.
 * @param root - Root's figure.
 * @param plot - Root's plot, which the observer watches.
 * @param entrance - Whether Root has an entrance: `data-intro` is not `"none"` and the user allows
 *   motion.
 */
export function useEntrance(
  store: EntranceStore,
  motion: ChartMotion,
  root: RefObject<HTMLElement | null>,
  plot: RefObject<HTMLElement | null>,
  entrance: boolean
): void {
  useLayoutEffect(() => {
    const figure = root.current;
    const box = plot.current;
    if (figure === null || box === null) return undefined;
    return runEntrance(store, motion, figure, box, entrance);
  }, [store, motion, root, plot, entrance]);
}
