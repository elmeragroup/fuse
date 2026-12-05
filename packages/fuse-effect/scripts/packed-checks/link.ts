import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Link entry: a link with its slot and the recipe's resting underline.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkLink(page: Page, { label, root }: CheckContext): Promise<void> {
  const link = root.getByRole("link", { name: "Pakket lenke", exact: true });
  assert.equal(await link.getAttribute("data-slot"), "link", `${label}: link slot`);
  assert.equal(
    await link.evaluate((element) => getComputedStyle(element).textDecorationLine),
    "underline",
    `${label}: link recipe`
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkLink };
