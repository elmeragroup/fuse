import assert from "node:assert/strict";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Timeline entry, imported by its subpath, starting a complete event with its hidden status text
 * and centering its `sm` badge on the mark.
 *
 * @param context - The family's element and the page as the previous check left it.
 */
async function checkTimeline({ label, root }: CheckContext): Promise<void> {
  const item = root.getByRole("list", { name: "Packed order" }).getByRole("listitem");
  assert.equal(await item.getAttribute("data-status"), "complete", `${label}: item status`);
  assert.equal(await item.locator(".sr-only").textContent(), "Completed ", `${label}: status text`);
  // The recipe centers the mark in a `flex` lane; a sheet without it leaves a block box.
  const display = await item
    .locator("[data-slot=timeline-lane]")
    .evaluate((lane) => getComputedStyle(lane).display);
  assert.equal(display, "flex", `${label}: lane recipe`);
  // The 20px badge centers on the mark only through its line box, which the recipe makes the
  // title's 22px line tall; without the box or the recipe it sits at the row's top.
  const centerY = async (selector: string) => {
    const rect = await item.locator(selector).boundingBox();
    assert.ok(rect !== null, `${label}: ${selector} drawn`);
    return rect.y + rect.height / 2;
  };
  const off = Math.abs(
    (await centerY("[data-slot=timeline-badge]")) - (await centerY("[data-slot=timeline-mark]"))
  );
  assert.ok(off <= 1 / 64, `${label}: badge ${String(off)}px off the mark`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkTimeline };
