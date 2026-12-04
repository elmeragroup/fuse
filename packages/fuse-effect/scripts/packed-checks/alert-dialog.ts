import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * AlertDialog's `isPerformingAction`: the action is pending, Escape keeps the dialog open while it
 * runs, and once it ends Escape closes the dialog.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkRunningAlertDialog(page: Page, { label, root }: CheckContext): Promise<void> {
  await root.getByRole("button", { name: "Fjern måler", exact: true }).click();
  const confirm = root.getByRole("alertdialog", { name: "Fjerne måleren?" });
  await confirm.waitFor();
  await confirm.getByRole("button", { name: "Fjern", exact: true }).click();
  await confirm.locator('[data-pending="true"]').waitFor();
  await page.keyboard.press("Escape");
  await confirm.getByRole("button", { name: "Avslutt", exact: true }).click();
  await confirm.locator('[data-pending="true"]').waitFor({ state: "detached" });
  assert.equal(await confirm.getAttribute("data-open"), "", `${label}: held open while the action ran`);
  await page.keyboard.press("Escape");
  await confirm.waitFor({ state: "detached" });
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkRunningAlertDialog };
