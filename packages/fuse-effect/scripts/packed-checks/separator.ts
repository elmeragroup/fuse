import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Separator entry, imported by its subpath and drawn by the packed sheet as a 1px line.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkSeparator(page: Page, { label, root }: CheckContext): Promise<void> {
  const separator = root.locator('[data-slot="separator"]');
  assert.equal(await separator.getAttribute("role"), "separator", `${label}: separator role`);
  assert.equal(
    await separator.getAttribute("aria-orientation"),
    "vertical",
    `${label}: separator orientation`
  );
  // The hairline is 1px wide across a vertical line; a sheet without it leaves a 0px `<div>`.
  const width = await separator.evaluate((line) => line.getBoundingClientRect().width);
  assert.equal(width, 1, `${label}: separator hairline`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkSeparator };
