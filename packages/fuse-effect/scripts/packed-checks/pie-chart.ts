import assert from "node:assert/strict";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * PieChart from the Chart entry, with `chart.css` and the core pie drawings the build emits beside
 * it: the listbox is named by the chart's label, the legend lists the four parts, the figure writes
 * `data-drawn` once it comes into view, and the slices settle on d3's rule, where shares of 100 put
 * slice i between 0°, 180°, 288°, 342° and 360°, so each bisector, three quarters out, lies in its
 * own slice.
 *
 * @param context - The family's element and the page as the previous check left it.
 */
async function checkPieChart({ label, root }: CheckContext): Promise<void> {
  const listbox = root.getByRole("listbox", { name: "Regning, datapunkter" });
  await listbox.waitFor({ state: "attached" });
  assert.deepEqual(
    await root.locator('[data-slot="chart-legend-item"]').allTextContents(),
    ["Strøm", "Nettleie", "Avgifter", "Fastledd"],
    `${label}: the legend`
  );
  // The entrance waits for the pie to come into view, and the family sits below the page's fold.
  const figure = root.locator('[data-slot="pie-chart"]');
  await figure.scrollIntoViewIfNeeded();
  await root.locator('[data-slot="pie-chart"][data-drawn]').waitFor({ state: "attached" });
  const owners = await figure.evaluate(
    (node) =>
      new Promise<number[]>((resolve) => {
        const until = performance.now() + 5000;
        const read = () =>
          [90, 234, 315, 351].map((angle) => {
            const radians = (angle * Math.PI) / 180;
            // Rounded, as the browser suite's `dialPoint` rounds: 90° lands on the half-ring's
            // quadrant join, where Skia counts cos(90°)'s residue of -4.6e-17 as outside the fill.
            const round = (value: number) => Math.round(value * 1e9) / 1e9;
            const point = new DOMPoint(round(0.75 * Math.sin(radians)), round(-0.75 * Math.cos(radians)));
            return [...node.querySelectorAll<SVGPathElement>('[data-slot="pie-chart-sector"]')].findIndex(
              (path) => path.isPointInFill(point)
            );
          });
        const settled = () => {
          const now = read();
          if (now.join() === "0,1,2,3" || performance.now() > until) resolve(now);
          else requestAnimationFrame(settled);
        };
        settled();
      })
  );
  assert.deepEqual(owners, [0, 1, 2, 3], `${label}: each bisector in its own slice`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1020, run: checkPieChart };
