import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The SelectionItem entry, imported by its subpath with CheckboxItem: a press on a row's title checks
 * its box, and the checked row takes the shell's tint.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkSelectionItem(page: Page, { label, root }: CheckContext): Promise<void> {
  const row = root.locator('[data-slot="checkbox-item"]').filter({ hasText: "Packed fixed" });
  const resting = await row.evaluate((element) => getComputedStyle(element).backgroundColor);
  await root.getByText("Packed fixed", { exact: true }).click();
  await root.getByRole("checkbox", { name: "Packed fixed", checked: true }).waitFor();
  assert.equal(await row.getAttribute("role"), "listitem", `${label}: a row of the item group's list`);
  // The tint eases over the shell's color transition.
  await page.waitForFunction(([element, fill]) => getComputedStyle(element).backgroundColor !== fill, [
    await row.elementHandle(),
    resting,
  ] as const);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkSelectionItem };
