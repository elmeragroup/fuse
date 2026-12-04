import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The TextareaField entry: named by its label, drawn in the field box at least 64px tall, capped at
 * its `maxLength`, and its label row's counter following each edit.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkTextareaField(page: Page, { label, root }: CheckContext): Promise<void> {
  const bio = root.getByRole("textbox", { name: "Om deg", exact: true });
  const field = root.locator('[data-slot="field"]', {
    has: page.getByRole("textbox", { name: "Om deg", exact: true }),
  });
  assert.equal(await bio.getAttribute("maxlength"), "40", `${label}: native maxlength`);
  assert.equal(
    await bio.evaluate((area) => getComputedStyle(area).minHeight),
    "64px",
    `${label}: textarea recipe`
  );
  await field.getByText("0/40", { exact: true }).waitFor();
  await bio.fill("Vindkraft");
  await field.getByText("9/40", { exact: true }).waitFor();
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkTextareaField };
