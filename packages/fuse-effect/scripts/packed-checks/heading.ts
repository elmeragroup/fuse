import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Heading entry: an `h3` with its slot and the recipe's uppercase axis.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkHeading(page: Page, { label, root }: CheckContext): Promise<void> {
  const heading = root.getByRole("heading", { name: "Pakket overskrift", level: 3, exact: true });
  assert.equal(await heading.getAttribute("data-slot"), "heading", `${label}: heading slot`);
  assert.equal(
    await heading.evaluate((element) => getComputedStyle(element).textTransform),
    "uppercase",
    `${label}: heading recipe`
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkHeading };
