import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The CheckboxCard entry, imported by its subpath: a press on the title checks the card's 24px
 * round checkbox.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkCheckboxCard(page: Page, { label, root }: CheckContext): Promise<void> {
  const box = root.getByRole("checkbox", { name: /Packed insurance/ });
  assert.equal(await box.getAttribute("aria-checked"), "false", `${label}: card unchecked`);
  await root.getByText("Packed insurance", { exact: true }).click();
  await root.getByRole("checkbox", { name: /Packed insurance/, checked: true }).waitFor();
  const size = await box.evaluate((element) => element.getBoundingClientRect().width);
  assert.equal(size, 24, `${label}: the card checkbox's 24px box`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkCheckboxCard };
