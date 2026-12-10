import assert from "node:assert/strict";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * ScatterChart from the Chart entry, with `chart.css` and the core scatter frame the build emits
 * beside it: the listbox is named by the chart's label, and the points draw as one path at the
 * measured 240 by 140 px plot over x [−2, 18] and y [20 000, 160 000], so (−2, 20 000) sits at
 * (0, 140), (8, 90 000) at (120, 70) and (18, 160 000) at (240, 0).
 *
 * @param context - The family's element and the page as the previous check left it.
 */
async function checkScatterChart({ label, root }: CheckContext): Promise<void> {
  await root
    .getByRole("listbox", { name: "Forbruk mot temperatur, datapunkter" })
    .waitFor({ state: "attached" });
  const path = root.locator('[data-slot="chart-points-path"][d^="M"]');
  await path.waitFor({ state: "attached" });
  assert.equal(await path.getAttribute("d"), "M0 140h0M120 70h0M240 0h0", `${label}: the points' path`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1060, run: checkScatterChart };
