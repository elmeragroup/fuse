import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Sidebar entry, imported by its subpath, collapsed to its icon rail from its trigger. The rail's
 * gap is 256px wide and then 48px, which only the packed sheet's sidebar widths give.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkSidebar(page: Page, { root, label }: CheckContext): Promise<void> {
  const wrapper = root.locator('[data-slot="sidebar-wrapper"]').filter({ hasText: "Packed inbox" });
  const gap = wrapper.locator('[data-slot="sidebar-gap"]');
  const width = () => gap.evaluate((element) => element.getBoundingClientRect().width);
  // The gap holds no content, so it has no height and never counts as visible.
  await gap.waitFor({ state: "attached" });
  assert.equal(await width(), 256, `${label}: expanded rail`);
  await wrapper.getByRole("button", { name: "Packed menu" }).click();
  await page.waitForFunction(
    (element) => element.getBoundingClientRect().width === 48,
    await gap.elementHandle()
  );
  assert.equal(await wrapper.locator('[data-slot="sidebar"]').getAttribute("data-state"), "collapsed");
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkSidebar };
