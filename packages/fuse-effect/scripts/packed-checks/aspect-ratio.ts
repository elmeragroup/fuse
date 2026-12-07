import assert from "node:assert/strict";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The AspectRatio entry, imported by its subpath: the packed sheet holds a 240px wide frame at 16:9.
 *
 * @param context - The family's element and the page as the previous check left it.
 */
async function checkAspectRatio({ label, root }: CheckContext): Promise<void> {
  const frame = root.getByRole("group", { name: "Video frame", exact: true });
  assert.equal(await frame.getAttribute("data-ratio"), "16:9", `${label}: ratio`);
  // A sheet without the ratio class leaves the empty frame 0px tall.
  const box = await frame.boundingBox();
  assert.ok(box !== null && Math.abs(box.height - 135) < 0.5, `${label}: 16:9 height ${String(box?.height)}`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkAspectRatio };
