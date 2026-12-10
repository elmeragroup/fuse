import assert from "node:assert/strict";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * ClockChart from the Chart entry, with `chart.css` and the core clock modules the build emits beside
 * it: the listbox is named by the chart's label, the figure writes `data-drawn` once it comes into
 * view, and the dots rest on their readings. Slot i of 24 is centered at 15i + 7.5°, and the readings
 * 4, 0, 2 and 1 on a [0, 4] domain with a 0.3 hole sit at √(0.09 + 0.91 · v/4) of the outer radius.
 *
 * @param context - The family's element and the page as the previous check left it.
 */
async function checkClockChart({ label, root }: CheckContext): Promise<void> {
  await root.getByRole("listbox", { name: "Døgn, datapunkter" }).waitFor({ state: "attached" });
  // The entrance waits for the chart to come into view, and the family sits below the page's fold.
  const figure = root.locator('[data-slot="clock-chart"]');
  await figure.scrollIntoViewIfNeeded();
  await root.locator('[data-slot="clock-chart"][data-drawn]').waitFor({ state: "attached" });
  const atRest = await figure.evaluate(
    (node) =>
      new Promise<boolean[]>((resolve) => {
        const until = performance.now() + 5000;
        const read = () => {
          const d = node
            .querySelector(
              '[data-slot="clock-chart-dots"] path[data-group="step-0"], [data-slot="clock-chart-dots"] path[data-part="step-0"]'
            )
            ?.getAttribute("d");
          // Each dot is a zero-length subpath at its point.
          const points = [...(d ?? "").matchAll(/M(-?[\d.]+),(-?[\d.]+)h0/gu)].map(
            ([, x = "0", y = "0"]) => ({
              x: Number(x),
              y: Number(y),
            })
          );
          return [4, 0, 2, 1].map((value, slot) => {
            const angle = ((15 * slot + 7.5) * Math.PI) / 180;
            const radius = Math.sqrt(0.09 + (0.91 * value) / 4);
            const point = points[slot];
            return (
              point !== undefined &&
              Math.hypot(point.x - radius * Math.sin(angle), point.y + radius * Math.cos(angle)) < 0.001
            );
          });
        };
        const settled = () => {
          const now = read();
          if (now.every(Boolean) || performance.now() > until) resolve(now);
          else requestAnimationFrame(settled);
        };
        settled();
      })
  );
  assert.deepEqual(atRest, [true, true, true, true], `${label}: each dot on its reading`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1050, run: checkClockChart };
