import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The TextField entry: named by its label, drawn as a card from the sheet, its required, empty
 * field worded in the page's nb-NO provider, and each edit reported to the model, which clears the
 * error.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkTextField(page: Page, { label, root }: CheckContext): Promise<void> {
  const meter = root.getByRole("textbox", { name: "Måler", exact: true });
  const field = root.locator('[data-slot="field"]', {
    has: page.getByRole("textbox", { name: "Måler", exact: true }),
  });
  assert.equal(await meter.getAttribute("data-slot"), "input", `${label}: input slot`);
  assert.equal(await field.getAttribute("data-variant"), "card", `${label}: card variant`);
  assert.equal(
    await field.evaluate((element) => getComputedStyle(element).borderTopWidth),
    "1px",
    `${label}: card recipe`
  );
  const error = field.locator('[data-slot="field-error"]');
  assert.equal(await error.textContent(), "Fyll ut dette feltet.", `${label}: nb-NO required message`);
  await meter.fill("1200");
  await root.locator('output[aria-label="Meter"]').filter({ hasText: "1200" }).waitFor();
  assert.equal(await error.count(), 0, `${label}: the error clears once filled`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkTextField };
