// The keys the scatter surface handles: Left and Right walk the points through core's
// `walkStepOf`, Home and End go to the walk's ends, Up and Down move the series focus, and Enter
// and Space toggle the pin.
import { walkStepOf } from "@elmeragroup/fuse-core/components/chart/layout/walk-step";

/**
 * Whether the surface handles a key, which it then cancels.
 *
 * @param key - The key.
 * @returns Whether the key is the surface's.
 */
export const handlesScatterKey = (key: string): boolean =>
  walkStepOf(key) !== undefined || key === "ArrowDown" || key === "ArrowUp" || key === "Enter" || key === " ";
