import assert from "node:assert/strict";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * RadialChart from the Chart entry, with `chart.css` and the core ring frame the build emits beside
 * it: the listbox is named by the chart's label, the figure writes `data-drawn` once it comes into
 * view, and the rings rest on their values, where 412 of 500 fills 296.64° of the outer ring and 168
 * of 200 fills 302.4° of the inner one, so each ring's dash reaches that far along its sweep.
 *
 * @param context - The family's element and the page as the previous check left it.
 */
async function checkRadialChart({ label, root }: CheckContext): Promise<void> {
  await root.getByRole("listbox", { name: "Budsjett, datapunkter" }).waitFor({ state: "attached" });
  // The entrance waits for the chart to come into view, and the family sits below the page's fold.
  const figure = root.locator('[data-slot="radial-chart"]');
  await figure.scrollIntoViewIfNeeded();
  await root.locator('[data-slot="radial-chart"][data-drawn]').waitFor({ state: "attached" });
  const reach = await figure.evaluate(
    (node) =>
      new Promise<number[]>((resolve) => {
        const until = performance.now() + 5000;
        const read = () =>
          [...node.querySelectorAll('[data-slot="radial-chart-ring"]:not([data-part])')].map((path) => {
            const length = Number((path.getAttribute("stroke-dasharray") ?? "").split(" ")[0]);
            const start = -Number(path.getAttribute("stroke-dashoffset"));
            const cap = path.getAttribute("stroke-linecap") === "round" ? start : 0;
            return Math.round((start + length + cap) * 100) / 100;
          });
        const settled = () => {
          const now = read();
          if (now.join() === "296.64,302.4" || performance.now() > until) resolve(now);
          else requestAnimationFrame(settled);
        };
        settled();
      })
  );
  assert.deepEqual(reach, [296.64, 302.4], `${label}: each ring's reach`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1030, run: checkRadialChart };
