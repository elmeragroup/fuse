import * as Srgb from "@elmeragroup/color/srgb";

import { toSrgb } from "../../../packages/fuse/test/computed-srgb";

/** No paint at all, the start of a composite. */
const NOTHING = toSrgb("rgba(0, 0, 0, 0)");

/**
 * The color the browser paints under an element: its fills composited from the element outward,
 * down to the first opaque one. It mirrors `paintedFill` in `packages/fuse/test/surface-paint.tsx`,
 * which reads the fills inside the page. A docs browser test runs in Node, so here the fills come
 * back from the page as computed strings.
 *
 * @param fills - The computed `background-color` of the element, then of each ancestor in turn.
 * @returns The opaque color under the element.
 * @throws When no fill in the list makes the composite opaque.
 */
export function paintedFill(fills: readonly string[]): Srgb.Srgb {
  let painted = NOTHING;
  for (const fill of fills) {
    painted = Srgb.compositeOver(painted, toSrgb(fill));
    if (painted.alpha === 1) return painted;
  }
  throw new Error(`No opaque fill under the element: ${fills.join(", ")}`);
}
