import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * A required ComboboxField in the page's nb-NO provider: its label names the input, the field box
 * fills the field, the empty choice shows nb-NO's message for a missing choice and the invalid
 * border, and a pick fills the input, clears the message and the border, and fills the hidden input.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkComboboxField(page: Page, { label, root }: CheckContext): Promise<void> {
  const input = root.getByRole("combobox", { name: "Måler", exact: true });
  const field = root.locator('[data-slot="field"]', {
    has: page.getByRole("combobox", { name: "Måler", exact: true }),
  });
  const alert = field.getByRole("alert");
  assert.equal(await alert.textContent(), "Velg et alternativ.", `${label}: the missing choice's message`);
  assert.equal(await input.getAttribute("aria-invalid"), "true", `${label}: the invalid input`);
  const widths = await field.evaluate((element) => ({
    field: element.getBoundingClientRect().width,
    box: element.querySelector('[data-slot="input-group"]')?.getBoundingClientRect().width,
  }));
  assert.equal(widths.box, widths.field, `${label}: the field box fills the field`);
  // The named field's input sits in the kit's form span, so the field box reads its invalid state
  // through the span. Unit under test: the box's border. Oracle: the same box once it is valid.
  const box = field.locator('[data-slot="input-group"]');
  const border = () => box.evaluate((element) => getComputedStyle(element).borderTopColor);
  const invalidBorder = await border();

  await page.mouse.move(1, 1);
  await input.focus();
  await page.keyboard.press("ArrowDown");
  await input.and(root.locator('[aria-expanded="true"]')).waitFor();
  // The page holds other listboxes, so the list is the one this input controls.
  const list = root.locator(`[id="${(await input.getAttribute("aria-controls")) ?? ""}"]`);
  await list.getByRole("option", { name: "Hytte", exact: true }).click();
  await list.waitFor({ state: "hidden" });
  assert.equal(await input.inputValue(), "Hytte", `${label}: the picked option's label in the input`);
  await alert.waitFor({ state: "detached" });
  assert.notEqual(
    invalidBorder,
    await border(),
    `${label}: the invalid field box's border, through the form span`
  );
  assert.equal(
    await field.locator('input[name="meter"]').inputValue(),
    "cabin",
    `${label}: the submitted value`
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkComboboxField };
