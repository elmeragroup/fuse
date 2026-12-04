import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Card entry: a section button of `type="button"` below a section, with the 1px divider the
 * section recipe draws above it.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkCard(page: Page, { label, root }: CheckContext): Promise<void> {
  await root.getByRole("heading", { name: "Packed card", level: 3 }).waitFor();
  const button = root.getByRole("button", { name: "Packed change plan", exact: true });
  assert.equal(await button.getAttribute("type"), "button", `${label}: section button type`);
  assert.equal(
    await button.evaluate((element) => getComputedStyle(element).borderTopWidth),
    "1px",
    `${label}: section divider`
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkCard };
