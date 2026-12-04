import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Span entry: its slot and the recipe's truncate axis.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkSpan(page: Page, { label, root }: CheckContext): Promise<void> {
  const span = root.getByText("Et pakket notat for langt for boksen", { exact: true });
  assert.equal(await span.getAttribute("data-slot"), "span", `${label}: span slot`);
  assert.equal(
    await span.evaluate((element) => getComputedStyle(element).textOverflow),
    "ellipsis",
    `${label}: span recipe`
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkSpan };
