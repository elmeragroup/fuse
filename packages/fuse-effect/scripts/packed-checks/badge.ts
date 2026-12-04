import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Badge entry: a `<span>` in the `badge` slot, drawn by the recipe as an inline-flex pill with
 * a 1px border.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkBadge(page: Page, { label, root }: CheckContext): Promise<void> {
  const badge = root.getByText("Packed overdue", { exact: true });
  assert.equal(await badge.getAttribute("data-slot"), "badge", `${label}: badge slot`);
  const style = await badge.evaluate((element) => {
    const computed = getComputedStyle(element);
    return { display: computed.display, border: computed.borderTopWidth };
  });
  assert.deepEqual(style, { display: "inline-flex", border: "1px" }, `${label}: badge recipe`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkBadge };
