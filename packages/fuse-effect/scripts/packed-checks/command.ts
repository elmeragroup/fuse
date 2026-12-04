import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Command entry: the palette's dialog opens from its trigger, named from the dictionary in the
 * page's LocaleProvider locale, the search filters as the user types, and Enter runs the highlighted command.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkCommand(page: Page, { label, root }: CheckContext): Promise<void> {
  await page.mouse.move(1, 1);
  await root.getByRole("button", { name: "Open palette", exact: true }).click();
  // The page's LocaleProvider is nb-NO, so the dictionary's names are Norwegian.
  const dialog = root.getByRole("dialog", { name: "Kommandopalett", exact: true });
  await dialog.waitFor();
  const input = root.getByRole("combobox", { name: "Søk etter kommandoer", exact: true });
  await page.waitForFunction(() => document.activeElement?.getAttribute("role") === "combobox");
  assert.equal(await input.getAttribute("data-slot"), "input-group-control", `${label}: palette input`);
  // The recipe lays the palette's popup out as a column; a sheet without it leaves a block.
  const direction = await dialog.evaluate((popup) => getComputedStyle(popup).flexDirection);
  assert.equal(direction, "column", `${label}: palette recipe`);
  await page.keyboard.type("invoice");
  await dialog.getByRole("option", { name: "Register meter reading" }).waitFor({ state: "detached" });
  assert.equal(await dialog.getByRole("option").count(), 1, `${label}: palette filtered`);
  await page.keyboard.press("Enter");
  await dialog.waitFor({ state: "hidden" });
  const ran = await root.getByRole("status", { name: "Ran command", exact: true }).textContent();
  assert.equal(ran, "open-invoices", `${label}: palette ran the highlighted command`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkCommand };
