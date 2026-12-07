import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * RadioItemGroup from the radio-group entry: a press on a row's title picks its radio, the row is a
 * `listitem` of the group's list, and the picked row takes the shell's tint.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkRadioItem(page: Page, { label }: CheckContext): Promise<void> {
  const group = page.getByRole("radiogroup", { name: "Billing" });
  const row = page.locator('[data-slot="radio-item"]').filter({ hasText: "Packed yearly" });
  const resting = await row.evaluate((element) => getComputedStyle(element).backgroundColor);
  await group.getByText("Packed yearly", { exact: true }).click();
  await group.getByRole("radio", { name: "Packed yearly", checked: true }).waitFor();
  assert.equal(await row.getAttribute("role"), "listitem", `${label}: a row of the item group's list`);
  // The tint eases over the shell's color transition.
  await page.waitForFunction(
    ([fill]) =>
      [...document.querySelectorAll('[data-slot="radio-item"]')].some(
        (element) =>
          element.textContent === "Packed yearly" && getComputedStyle(element).backgroundColor !== fill
      ),
    [resting]
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkRadioItem };
