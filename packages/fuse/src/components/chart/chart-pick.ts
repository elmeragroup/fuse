"use client";

import { pointerSlot } from "@elmeragroup/fuse-core/dom/chart/chart-pick";
import type { PointerSlot } from "@elmeragroup/fuse-core/dom/chart/chart-pick";

/**
 * The cartesian pick as a hook: core's `pointerSlot` against the plot surface's client box and
 * Root's measured frame.
 */
import type { ChartRootContextValue } from "./chart-context";
import { useRootFrame } from "./chart-plot";

/**
 * The cartesian pick under a client point, against the plot surface's client box and Root's
 * measured frame.
 *
 * @param context - The Root.
 * @param part - The calling part's display name.
 * @returns The pick, null before the surface mounts.
 */
export function useCartesianPick(
  context: ChartRootContextValue,
  part: string
): (clientX: number, clientY: number) => PointerSlot | null {
  const drawn = useRootFrame(part);
  return (clientX, clientY) => {
    const surface = document.getElementById(`${context.id}-surface`);
    return surface === null
      ? null
      : pointerSlot(context, drawn?.frame ?? null, surface.getBoundingClientRect(), clientX, clientY);
  };
}
