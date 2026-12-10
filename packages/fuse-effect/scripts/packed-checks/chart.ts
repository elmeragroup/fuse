import assert from "node:assert/strict";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Chart entry, with its own `chart.css` and the core modules the build emits beside it: three
 * bars drawn to their values, whose plot the packed chart sheet sizes, a reference line at 500 kWh
 * drawn between the tops of January's 420 and February's 610, and a pointer over the middle bar
 * opening the tooltip on its month, resting above the bar.
 *
 * @param context - The family's element and the page as the previous check left it.
 */
async function checkChart({ page, label, root }: CheckContext): Promise<void> {
  const bars = root.locator('[data-slot="chart-bar"]');
  await bars.nth(2).waitFor();
  // The family sits below the page's fold, so the bars come into view before the check reads their
  // boxes and moves the pointer to one.
  await root.locator('[data-slot="chart"]').scrollIntoViewIfNeeded();
  const heights = await bars.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().height));
  // February's 610 kWh draws the tallest bar, January's 420 and March's 380 shorter ones.
  const [jan = 0, feb = 0, mar = 0, ...rest] = heights;
  assert.equal(rest.length, 0, `${label}: one bar per month`);
  assert.ok(feb > jan && jan > mar && mar > 0, `${label}: bar heights ${heights.join(", ")}`);
  const middle = await bars.nth(1).boundingBox();
  assert.ok(middle !== null, `${label}: February's bar`);
  const first = await bars.nth(0).boundingBox();
  assert.ok(first !== null, `${label}: January's bar`);
  const rule = await root
    .locator('[data-slot="chart-reference-line"] [data-slot="chart-reference-rule"]')
    .boundingBox();
  assert.ok(
    rule !== null && rule.y > middle.y && rule.y < first.y,
    `${label}: reference line between the bars' tops`
  );
  await page.mouse.move(middle.x + middle.width / 2, middle.y + middle.height / 2);
  const tooltip = root.locator('[data-slot="chart-tooltip"]');
  await root.locator('[data-slot="chart-tooltip-label"]', { hasText: "Feb" }).waitFor();
  assert.equal(
    await tooltip.evaluate((node) => node.parentElement?.matches(":popover-open") ?? false),
    true,
    `${label}: tooltip shown`
  );
  // The popup fades in and rests once its entrance ends.
  await tooltip.evaluate((node) =>
    Promise.allSettled(node.getAnimations().map((animation) => animation.finished))
  );
  const popup = await tooltip.boundingBox();
  assert.ok(popup !== null && popup.y + popup.height <= middle.y, `${label}: tooltip above February's bar`);
  await page.mouse.move(0, 0);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkChart };
