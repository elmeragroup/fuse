import assert from "node:assert/strict";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * LiveLineChart from the Chart entry, with `chart.css` and the core live modules the build emits
 * beside it: the listbox is named by the chart's label, and the line draws at the measured 240 by
 * 124 px plot, whose paused 30 s window ends at the latest of three readings 10 s apart, so 0, 50
 * and 100 sit at 80, 160 and 240 px across, and the domain [−12, 112] puts a value v at 112 − v px
 * from the top.
 *
 * @param context - The family's element and the page as the previous check left it.
 */
async function checkLiveLineChart({ label, root }: CheckContext): Promise<void> {
  await root.getByRole("listbox", { name: "Spotpris nå, datapunkter" }).waitFor({ state: "attached" });
  const path = root.locator('[data-slot="live-line-chart-line-path"][d^="M"]');
  await path.waitFor({ state: "attached" });
  assert.equal(await path.getAttribute("d"), "M80,112L160,62L240,12", `${label}: the line's path`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1070, run: checkLiveLineChart };
