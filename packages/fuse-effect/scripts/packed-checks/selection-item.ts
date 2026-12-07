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
async function checkSelectionItem(page: Page, { label }: CheckContext): Promise<void> {
  const row = page.locator('[data-slot="checkbox-item"]').filter({ hasText: "Packed fixed" });
  const resting = await row.evaluate((element) => getComputedStyle(element).backgroundColor);
  await page.getByText("Packed fixed", { exact: true }).click();
  await page.getByRole("checkbox", { name: "Packed fixed", checked: true }).waitFor();
  assert.equal(await row.getAttribute("role"), "listitem", `${label}: a row of the item group's list`);
  // The tint eases over the shell's color transition.
  await page.waitForFunction(
    ([fill]) =>
      [...document.querySelectorAll('[data-slot="checkbox-item"]')].some(
        (element) =>
          element.textContent === "Packed fixed" && getComputedStyle(element).backgroundColor !== fill
      ),
    [resting]
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkSelectionItem };
