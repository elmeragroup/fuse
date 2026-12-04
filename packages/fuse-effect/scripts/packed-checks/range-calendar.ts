import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * A RangeCalendar in the page's nb-NO provider: two presses pick a range in order, and a middle
 * day's cell paints the recipe's band, which only the wrapper's mapping of the kit's attributes
 * gives it.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkRangeCalendar(page: Page, { root, label }: CheckContext): Promise<void> {
  const calendar = root.getByRole("group", { name: "Stay", exact: true });
  await calendar.getByRole("button", { name: "fredag 16. oktober 2026", exact: true }).click();
  await calendar.getByRole("button", { name: "mandag 12. oktober 2026", exact: true }).click();
  await root
    .getByRole("status", { name: "Stay range" })
    .filter({ hasText: /^2026-10-12\.\.2026-10-16$/u })
    .waitFor();
  const band = await calendar
    .getByRole("button", { name: "onsdag 14. oktober 2026 valgt", exact: true })
    .evaluate((button) => getComputedStyle(button.parentElement ?? button).backgroundColor);
  assert.notEqual(band, "rgba(0, 0, 0, 0)", `${label}: the range's band`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkRangeCalendar };
