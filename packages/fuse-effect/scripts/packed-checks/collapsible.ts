import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Collapsible entry, imported by its subpath, opened, and its panel clipped by the packed
 * sheet's height transition.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkCollapsible(page: Page, { label, root }: CheckContext): Promise<void> {
  const trigger = root.getByRole("button", { name: "Delivery window", exact: true });
  assert.equal(await trigger.getAttribute("aria-expanded"), "false", `${label}: collapsible closed`);
  await trigger.click();
  await root.getByRole("button", { name: "Delivery window", expanded: true }).waitFor();
  const panel = root.locator('[data-slot="collapsible-content"]');
  await panel.waitFor();
  // The shared height transition clips the panel; a sheet without it leaves `visible`.
  const overflow = await panel.evaluate((element) => getComputedStyle(element).overflow);
  assert.equal(overflow, "hidden", `${label}: collapsible panel clip`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkCollapsible };
