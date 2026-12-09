// The keys the cartesian surface handles. The core's `update` steps on core's `slotStepOf` and
// `seriesStepOf`, and `TrackPoint` asks `handlesKey` which keys the surface handles, so it cancels
// only those.
import { seriesStepOf, slotStepOf } from "@elmeragroup/fuse-core/components/chart/layout/slot-window";

/**
 * Whether the surface acts on a key, so the press is canceled: a slot or series step, Enter and
 * Space. Escape is canceled only when it dismisses something, which `TrackPoint` decides.
 *
 * @param orientation - The chart's orientation.
 * @param key - The key's `key`.
 * @returns Whether the surface handles it.
 */
export const handlesKey = (orientation: "vertical" | "horizontal", key: string): boolean =>
  slotStepOf(orientation, key) !== undefined ||
  seriesStepOf(orientation, key) !== undefined ||
  key === "Enter" ||
  key === " ";
