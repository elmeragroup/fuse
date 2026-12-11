import assert from "node:assert/strict";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * RadarChart from the Chart entry, with `chart.css` and the core radar modules the build emits beside
 * it: the listbox is named by the chart's label, the figure writes `data-drawn` once it comes into
 * view, and the series rests on its values, 1 to 4 on a [0, 4] domain, whose vertices are (0, −1/4),
 * (1/2, 0), (0, 3/4) and (−1, 0) of the outer radius, each on the Line's stroke.
 *
 * @param context - The family's element and the page as the previous check left it.
 */
async function checkRadarChart({ label, root }: CheckContext): Promise<void> {
  await root.getByRole("listbox", { name: "Rom, datapunkter" }).waitFor({ state: "attached" });
  // The entrance waits for the chart to come into view, and the family sits below the page's fold.
  const figure = root.locator('[data-slot="radar-chart"]');
  await figure.scrollIntoViewIfNeeded();
  await root.locator('[data-slot="radar-chart"][data-drawn]').waitFor({ state: "attached" });
  const onStroke = await figure.evaluate(
    (node) =>
      new Promise<boolean[]>((resolve) => {
        const until = performance.now() + 5000;
        const vertices = [
          [0, -0.25],
          [0.5, 0],
          [0, 0.75],
          [-1, 0],
        ];
        const read = () => {
          const line = node.querySelector('[data-slot="radar-chart-line-path"][data-part="solid"]');
          return vertices.map(([x = 0, y = 0]) =>
            line instanceof SVGGeometryElement ? line.isPointInStroke(new DOMPoint(x, y)) : false
          );
        };
        const settled = () => {
          const now = read();
          if (now.every(Boolean) || performance.now() > until) resolve(now);
          else requestAnimationFrame(settled);
        };
        settled();
      })
  );
  assert.deepEqual(onStroke, [true, true, true, true], `${label}: each vertex on the line`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1040, run: checkRadarChart };
