import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Kbd entry: a group of two 20px caps.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkKbd(page: Page, { label, root }: CheckContext): Promise<void> {
  const group = root.locator('kbd[aria-label="Pakket snarvei"]');
  assert.equal(await group.getAttribute("data-slot"), "kbd-group", `${label}: kbd group slot`);
  const caps = group.locator('kbd[data-slot="kbd"]');
  assert.equal(await caps.count(), 2, `${label}: kbd caps`);
  assert.equal(
    await caps.first().evaluate((element) => getComputedStyle(element).height),
    "20px",
    `${label}: kbd recipe`
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkKbd };
