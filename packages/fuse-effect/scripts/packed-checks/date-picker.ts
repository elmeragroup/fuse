import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * A DatePicker in the page's nb-NO provider: the trigger, named in nb-NO's words, opens the popup
 * on the selected day, and a day press picks it, closes the popup and returns focus to the trigger.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkDatePicker(page: Page, { root, label }: CheckContext): Promise<void> {
  const trigger = root.getByRole("button", { name: "Kalender Departure", exact: true });
  await trigger.click();
  const popup = root.getByRole("dialog", { name: "Kalender Departure" });
  await popup.waitFor();
  // The kit moves focus to the selected day on the frame after the popup opens.
  await page.waitForFunction(() =>
    /14\. oktober 2026/u.test(document.activeElement?.getAttribute("aria-label") ?? "")
  );
  await popup.getByRole("button", { name: /^torsdag 15\. oktober 2026$/u }).click();
  await root
    .getByRole("status", { name: "Departure value" })
    .filter({ hasText: /^2026-10-15$/u })
    .waitFor();
  await popup.waitFor({ state: "hidden" });
  assert.ok(
    await trigger.evaluate((element) => element === document.activeElement),
    `${label}: focus back on the trigger`
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkDatePicker };
