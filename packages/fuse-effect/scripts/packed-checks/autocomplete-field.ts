import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * A required AutocompleteField in the page's nb-NO provider: its label names the input, the empty
 * field shows nb-NO's message for a missing value, typing fills its status beside the input, and a
 * picked suggestion fills the input, which the form submits, and clears the message.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkAutocompleteField(page: Page, { label, root }: CheckContext): Promise<void> {
  const input = root.getByRole("combobox", { name: "By", exact: true });
  const field = root.locator('[data-slot="field"]', {
    has: page.getByRole("combobox", { name: "By", exact: true }),
  });
  const alert = field.getByRole("alert");
  assert.equal(await alert.textContent(), "Fyll ut dette feltet.", `${label}: the missing value's message`);

  await page.mouse.move(1, 1);
  await input.fill("B");
  await input.and(root.locator('[aria-expanded="true"]')).waitFor();
  // The page holds other listboxes, so the list is the one this input controls.
  const list = root.locator(`[id="${(await input.getAttribute("aria-controls")) ?? ""}"]`);
  await field.locator('[data-slot="autocomplete-status"]').filter({ hasText: "2 treff" }).waitFor();
  await list.getByRole("option", { name: "Bodø", exact: true }).click();
  await list.waitFor({ state: "hidden" });
  assert.equal(await input.inputValue(), "Bodø", `${label}: the picked suggestion's text in the input`);
  assert.equal(await input.getAttribute("name"), "city", `${label}: the input submits under the name`);
  await alert.waitFor({ state: "detached" });
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkAutocompleteField };
