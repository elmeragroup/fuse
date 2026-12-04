import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Toolbar entry, imported by its subpath, drawn by the packed sheet as a bordered bar, and
 * walked with the arrow keys onto a disabled item that stays focusable.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkToolbar(page: Page, { label }: CheckContext): Promise<void> {
  const bar = page.getByRole("toolbar", { name: "Invoice" });
  // The recipe draws the bar with a 1px border; a sheet without it leaves a bare `<div>`.
  const border = await bar.evaluate((element) => getComputedStyle(element).borderTopWidth);
  assert.equal(border, "1px", `${label}: toolbar border`);
  await bar.getByRole("button", { name: "Print", exact: true }).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  const focused = await page.evaluate(() => document.activeElement?.textContent);
  assert.equal(focused, "Void", `${label}: toolbar arrow keys`);
  const disabled = bar.getByRole("button", { name: "Void", exact: true });
  assert.equal(await disabled.getAttribute("aria-disabled"), "true", `${label}: focusable disabled item`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkToolbar };
