// The keys the polar surface handles, beside the family's map in core's `stepOf`: a pie's arrows
// wrap, a radial chart's rings do not, a radar's Left and Right move between spokes while Up and Down
// move the series focus, Home and End go to the first and last option, and PageUp and PageDown move
// one label unit on a clock and propagate elsewhere.
import { stepOf } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import type { PolarModel } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";

/**
 * Whether the surface handles a key, which it then cancels: the family's steps, PageUp and PageDown
 * where the family moves by a label unit, Up and Down over a family's series, Enter and Space.
 *
 * @param polar - The family's model.
 * @param key - The key.
 * @returns Whether the key is the surface's.
 */
export const handlesPolarKey = (polar: PolarModel, key: string): boolean =>
  stepOf(polar, key) !== undefined ||
  ((key === "PageDown" || key === "PageUp") && polar.page !== null) ||
  (polar.series > 0 && (key === "ArrowDown" || key === "ArrowUp")) ||
  key === "Enter" ||
  key === " ";
