import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Checkbox entry, imported by its subpath: a press checks the 16px box and draws its glyph.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkCheckbox(page: Page, { label, root }: CheckContext): Promise<void> {
  const box = root.getByRole("checkbox", { name: "Accept the packed terms" });
  assert.equal(await box.getAttribute("aria-checked"), "false", `${label}: checkbox unchecked`);
  await box.click();
  await root.getByRole("checkbox", { name: "Accept the packed terms", checked: true }).waitFor();
  const size = await box.evaluate((element) => element.getBoundingClientRect().width);
  assert.equal(size, 16, `${label}: the checkbox recipe's 16px box`);
  assert.equal(
    await box.locator('[data-slot="checkbox-indicator"] svg').count(),
    1,
    `${label}: the check glyph`
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkCheckbox };
