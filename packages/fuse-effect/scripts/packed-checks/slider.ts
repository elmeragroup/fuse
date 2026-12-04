import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * A range Slider in the page's nb-NO provider: its thumbs take the strings' names, announce their
 * values with a decimal comma, sit on the track where their values put them, and commit a key step.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkSlider(page: Page, { label, root }: CheckContext): Promise<void> {
  const low = root.getByRole("slider", { name: "Pris, minimum", exact: true });
  const high = root.getByRole("slider", { name: "Pris, maksimum", exact: true });
  assert.equal(await low.getAttribute("aria-valuetext"), "0,5", `${label}: the low thumb's value text`);
  assert.equal(await high.getAttribute("aria-valuetext"), "2,5", `${label}: the high thumb's value text`);

  // The recipe sizes the thumb and the wrapper places it: the high thumb's center sits half way
  // along the control, at 2.5 of 5.
  const placement = await high.evaluate((input) => {
    const thumb = input.parentElement;
    const control = thumb?.parentElement;
    if (thumb === null || control === null || control === undefined) return null;
    const rect = thumb.getBoundingClientRect();
    const box = control.getBoundingClientRect();
    return { width: rect.width, offset: rect.left + rect.width / 2 - (box.left + box.width / 2) };
  });
  if (placement === null) assert.fail(`${label}: the thumb sits in the control`);
  assert.equal(placement.width, 16, `${label}: the thumb recipe's size`);
  assert.ok(Math.abs(placement.offset) < 0.5, `${label}: the high thumb at its value`);

  await high.focus();
  await page.keyboard.press("ArrowLeft");
  await root
    .getByRole("status", { name: "Committed price" })
    .filter({ hasText: /^0\.5 2$/u })
    .waitFor();
  assert.equal(await high.getAttribute("aria-valuetext"), "2", `${label}: the moved thumb's value text`);
}

/** The family's check. */
export const check: PackedCheck = { order: 1000, run: checkSlider };
