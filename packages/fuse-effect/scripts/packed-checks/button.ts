import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * Button's pending state: a press turns Save pending, and it keeps focus, announces busy, shows the
 * spinner and sends nothing more until the action ends.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkPendingButton(page: Page, { label, root }: CheckContext): Promise<void> {
  await root.getByRole("button", { name: "Lagre", exact: true }).focus();
  await page.keyboard.press("Enter");
  const saving = root.getByRole("button", { name: "Lagrer", exact: true });
  await saving.waitFor();
  assert.equal(await saving.getAttribute("aria-busy"), "true", `${label}: pending button busy`);
  assert.equal(
    await saving.evaluate((button) => button === document.activeElement),
    true,
    `${label}: pending button keeps focus`
  );
  assert.equal(
    await saving.locator('[data-slot="button-pending-indicator"] svg').count(),
    1,
    `${label}: pending spinner`
  );
  await page.keyboard.press("Enter");
  await root.getByRole("button", { name: "Ferdig", exact: true }).click();
  await root.getByRole("button", { name: "Lagre", exact: true }).waitFor();
  assert.equal(await root.locator('output[aria-label="Saves"]').textContent(), "1", `${label}: one save`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkPendingButton };
