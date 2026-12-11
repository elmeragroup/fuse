import assert from "node:assert/strict";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * GaugeChart from the Chart entry, with `chart.css` and the core gauge drawings the build emits
 * beside it: the meter is named by its label and speaks 3.9 of 0 to 5 kWh in Bokmål, the figure
 * writes `data-drawn` once it comes into view and its entrance starts, and the needle settles at −135° + 0.78 · 270° = 75.6°.
 *
 * @param context - The family's element and the page as the previous check left it.
 */
async function checkGaugeChart({ label, root }: CheckContext): Promise<void> {
  const meter = root.getByRole("meter", { name: "Forbruk denne timen" });
  await meter.waitFor({ state: "attached" });
  assert.equal(await meter.getAttribute("aria-valuetext"), "3,9 kilowattimer", `${label}: the meter's text`);
  // The entrance waits for the gauge to come into view, and the family sits below the page's fold.
  const figure = root.locator('[data-slot="gauge-chart"]');
  await figure.scrollIntoViewIfNeeded();
  await root.locator('[data-slot="gauge-chart"][data-drawn]').waitFor({ state: "attached" });
  const hand = root.locator('[data-slot="gauge-chart-needle"] [data-part="hand"]');
  // The entrance sweeps the needle up from the minimum; its last frame writes the rest angle.
  const turn = await hand.evaluate(
    (node) =>
      new Promise<string>((resolve) => {
        const until = performance.now() + 5000;
        const settled = () => {
          const now = node.getAttribute("transform") ?? "";
          if (now === "rotate(75.6)" || performance.now() > until) resolve(now);
          else requestAnimationFrame(settled);
        };
        settled();
      })
  );
  assert.equal(turn, "rotate(75.6)", `${label}: the needle at rest`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1010, run: checkGaugeChart };
