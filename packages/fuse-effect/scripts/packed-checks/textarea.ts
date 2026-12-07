import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Textarea entry: named by its Field label, drawn in the field box at least 64px tall, and
 * reporting each edit to the model.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkTextarea(page: Page, { label, root }: CheckContext): Promise<void> {
  const notes = root.getByRole("textbox", { name: "Merknad", exact: true });
  assert.equal(await notes.getAttribute("data-slot"), "textarea", `${label}: textarea slot`);
  assert.equal(
    await notes.evaluate((area) => getComputedStyle(area).minHeight),
    "64px",
    `${label}: textarea recipe`
  );
  await notes.fill("Ring på\nTakk");
  await root.locator('output[aria-label="Notes"]').filter({ hasText: "Ring på" }).waitFor();
  assert.equal(await notes.inputValue(), "Ring på\nTakk", `${label}: textarea value`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkTextarea };
