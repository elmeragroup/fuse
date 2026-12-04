import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The TimelineList entry, imported by its subpath, starting a complete event with its hidden status text.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkTimelineList(page: Page, { label, root }: CheckContext): Promise<void> {
  const item = root.getByRole("list", { name: "Packed order" }).getByRole("listitem");
  assert.equal(await item.getAttribute("data-status"), "complete", `${label}: item status`);
  assert.equal(await item.locator(".sr-only").textContent(), "Completed ", `${label}: status text`);
  // The recipe centers the mark in a `flex` lane; a sheet without it leaves a block box.
  const display = await item
    .locator("[data-slot=timeline-lane]")
    .evaluate((lane) => getComputedStyle(lane).display);
  assert.equal(display, "flex", `${label}: lane recipe`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkTimelineList };
