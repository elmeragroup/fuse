import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The ButtonGroup entry, imported by its subpath, laid out by the packed sheet as one row.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkButtonGroup(page: Page, { label, root }: CheckContext): Promise<void> {
  const group = root.getByRole("group", { name: "Packed amount" });
  assert.equal(await group.getAttribute("data-slot"), "button-group", `${label}: group part`);
  // The recipe lays the group out as `flex`; a sheet without it leaves a block box.
  const display = await group.evaluate((element) => getComputedStyle(element).display);
  assert.equal(display, "flex", `${label}: group recipe`);
  const separators = group.locator('[data-slot="button-group-separator"][role="separator"]');
  assert.equal(await separators.count(), 1, `${label}: the kit's separator`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkButtonGroup };
