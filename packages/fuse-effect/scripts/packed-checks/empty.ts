import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Empty entry: its title part and the recipe's 40px icon box.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkEmpty(page: Page, { label, root }: CheckContext): Promise<void> {
  const title = root.getByText("Ingen ordrer", { exact: true });
  assert.equal(await title.getAttribute("data-slot"), "empty-title", `${label}: empty title slot`);
  const media = root.locator('[data-slot="empty-media"]');
  assert.equal(
    await media.evaluate((element) => getComputedStyle(element).width),
    "40px",
    `${label}: empty recipe`
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkEmpty };
