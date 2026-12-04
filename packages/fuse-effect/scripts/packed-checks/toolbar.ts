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
async function checkToolbar(page: Page, { label, root }: CheckContext): Promise<void> {
  const bar = root.getByRole("toolbar", { name: "Invoice" });
  // The recipe draws the bar with a 1px border; a sheet without it leaves a bare `<div>`.
  const border = await bar.evaluate((element) => getComputedStyle(element).borderTopWidth);
  assert.equal(border, "1px", `${label}: toolbar border`);
  await bar.getByRole("button", { name: "Print", exact: true }).focus();
  // The kit moves focus in a Command, which the page's fiber scheduler runs a task after the key
  // when its time slice is spent, and a key pressed before then moves from the same item again. Each
  // press waits for focus to leave the item it was pressed on, as a user presses again after seeing
  // the move, and then checks where focus went.
  for (const [from, to] of [
    ["Print", "Mail"],
    ["Mail", "Void"],
  ] as const) {
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction((left) => document.activeElement?.textContent !== left, from);
    const focused = await page.evaluate(() => document.activeElement?.textContent);
    assert.equal(focused, to, `${label}: toolbar arrow keys`);
  }
  const disabled = bar.getByRole("button", { name: "Void", exact: true });
  assert.equal(await disabled.getAttribute("aria-disabled"), "true", `${label}: focusable disabled item`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkToolbar };
