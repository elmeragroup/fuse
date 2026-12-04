import assert from "node:assert/strict";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Tabs entry, imported by its subpath, filled by the packed sheet, and switched with an arrow
 * key, which opens the focused tab's panel.
 *
 * @param context - The family's element and the page as the previous check left it.
 */
async function checkTabs({ page, label, root }: CheckContext): Promise<void> {
  const list = root.getByRole("tablist", { name: "Usage period" });
  const day = list.getByRole("tab", { name: "Day", exact: true });
  assert.equal(await day.getAttribute("aria-selected"), "true", `${label}: tabs start on Day`);
  // The recipe fills the active tab of a default list; a sheet without it leaves it transparent.
  const fill = await day.evaluate((tab) => getComputedStyle(tab).backgroundColor);
  assert.notEqual(fill, "rgba(0, 0, 0, 0)", `${label}: active tab fill`);
  await day.focus();
  await page.keyboard.press("ArrowRight");
  await list.getByRole("tab", { name: "Week", selected: true }).waitFor();
  await root.getByRole("tabpanel", { name: "Week" }).waitFor();
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkTabs };
