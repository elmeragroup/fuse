/**
 * Whether two computed colors are the same color. Chromium serializes a color it computed through
 * `color-mix()` or a relative color with float noise in the sixth digit, so two equal colors can
 * print apart; they count as one when their alphas and their OKLab distance agree within noise.
 */

import * as CssColor from "@elmeragroup/color/css-color";
import * as Oklab from "@elmeragroup/color/oklab";

/** Below this OKLab distance, in the units of `deltaE`, two colors are the same. */
const NOISE = 0.05;

/**
 * Whether two colors, as `getComputedStyle` prints them, are the same.
 *
 * @param left - One color.
 * @param right - The other.
 * @returns `true` when both parse and agree within float noise, or when the texts are equal.
 */
export function sameColor(left: string, right: string): boolean {
  if (left === right) return true;
  const parsedLeft = CssColor.parse(left.trim());
  const parsedRight = CssColor.parse(right.trim());
  if (parsedLeft._tag === "err" || parsedRight._tag === "err") return false;
  const from = CssColor.toSrgb(parsedLeft.value);
  const to = CssColor.toSrgb(parsedRight.value);
  return Math.abs(from.alpha - to.alpha) < 0.005 && Oklab.deltaE(from, to) < NOISE;
}
