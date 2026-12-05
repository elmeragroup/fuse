import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * A DateRangePicker in the page's nb-NO provider: both ends show nb-NO's date order and are named in
 * its words, a typed end commits the range on Enter, and the trigger opens the range calendar,
 * where two day presses pick a range, close the popup and return focus to the trigger.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkDateRangePicker(page: Page, { root, label }: CheckContext): Promise<void> {
  const value = root.getByRole("status", { name: "Stay value" });
  const end = root.getByRole("textbox", { name: "Sluttdato, Stay", exact: true });
  assert.equal(await end.inputValue(), "09.10.2026", `${label}: nb-NO's date order`);
  await end.fill("12.10.2026");
  await end.press("Enter");
  await value.filter({ hasText: /^2026-10-05\.\.2026-10-12$/u }).waitFor();

  const trigger = root.getByRole("button", { name: "Kalender Stay", exact: true });
  await trigger.click();
  const popup = root.getByRole("dialog", { name: "Kalender Stay" });
  await popup.waitFor();
  await popup.getByRole("button", { name: /^mandag 19\. oktober 2026$/u }).click();
  await popup.getByRole("button", { name: /^fredag 23\. oktober 2026$/u }).click();
  await value.filter({ hasText: /^2026-10-19\.\.2026-10-23$/u }).waitFor();
  await popup.waitFor({ state: "hidden" });
  assert.ok(
    await trigger.evaluate((element) => element === document.activeElement),
    `${label}: focus back on the trigger`
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkDateRangePicker };
