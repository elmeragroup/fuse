import assert from "node:assert/strict";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * Sparkline and SparklineHover from the Chart entry, with `chart.css` and the core glider the build
 * emits beside it: the svg is an image named by its label and its range sentence, the wrapper takes
 * its hover marks over once it mounts, and a pointer over the middle of [2, 6, 4] places the one dot
 * halfway across at the top edge, where 6, the highest value, sits.
 *
 * @param context - The family's element and the page as the previous check left it.
 */
async function checkSparkline({ page, label, root }: CheckContext): Promise<void> {
  const image = root.getByRole("img", { name: /^Spotpris\. / });
  await image.waitFor();
  await root.locator('[data-slot="sparkline-glide"][data-glide]').waitFor({ state: "attached" });
  // The entrance ends first, so the pointer finds the svg still.
  await image.evaluate((node) =>
    Promise.allSettled(node.getAnimations({ subtree: true }).map((animation) => animation.finished))
  );
  await image.scrollIntoViewIfNeeded();
  const box = await image.boundingBox();
  assert.ok(box !== null && box.width > 0, `${label}: the Sparkline's box`);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  // The dot is the round cap of a stroke of no length, so its box is a point, which Playwright
  // never counts as visible: the check waits for it to show, then reads where the point sits.
  const dot = root.locator('[data-slot="sparkline-dot"][data-part="glide"]');
  const showing = await dot.evaluate(
    (node, at) =>
      new Promise<string>((resolve) => {
        const until = performance.now() + 5000;
        const shown = () => {
          if (getComputedStyle(node).display !== "none") resolve("");
          else if (performance.now() > until) {
            const under = node.ownerDocument.elementFromPoint(at.x, at.y);
            resolve(
              `under the pointer ${under?.outerHTML.slice(0, 120) ?? "nothing"}, hover ${String(matchMedia("(hover: hover)").matches)}`
            );
          } else requestAnimationFrame(shown);
        };
        shown();
      }),
    { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  );
  assert.equal(showing, "", `${label}: the hover dot shows`);
  // The glide runs on the svg's own marks, so its end is the end of the svg's animations; the page's
  // other families run endless ones, such as a loader's.
  await image.evaluate((node) =>
    Promise.allSettled(node.getAnimations({ subtree: true }).map((animation) => animation.finished))
  );
  const place = await dot.evaluate((node) => {
    const own = node.getBoundingClientRect();
    return { x: own.x + own.width / 2, y: own.y + own.height / 2 };
  });
  const x = (place.x - box.x) / box.width;
  const y = (place.y - box.y) / box.height;
  assert.ok(Math.abs(x - 0.5) < 0.02 && Math.abs(y) < 0.05, `${label}: dot at ${String(x)}, ${String(y)}`);
  await page.mouse.move(0, 0);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkSparkline };
