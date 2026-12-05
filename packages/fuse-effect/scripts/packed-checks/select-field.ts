import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * A required SelectField in the page's nb-NO provider: its label names the trigger, the trigger
 * fills the field, the empty choice shows nb-NO's message for a missing choice, and a pick shows
 * the option, clears the message and fills the hidden input.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkSelectField(page: Page, { label, root }: CheckContext): Promise<void> {
  const trigger = root.getByRole("combobox", { name: "Shipping", exact: true });
  const field = root.locator('[data-slot="field"]', {
    has: page.getByRole("combobox", { name: "Shipping", exact: true }),
  });
  const alert = field.getByRole("alert");
  assert.equal(await alert.textContent(), "Velg et alternativ.", `${label}: the missing choice's message`);
  assert.equal(await trigger.getAttribute("aria-invalid"), "true", `${label}: the invalid trigger`);
  const widths = await field.evaluate((element) => {
    const button = element.querySelector('[data-slot="select-trigger"]');
    return { field: element.getBoundingClientRect().width, trigger: button?.getBoundingClientRect().width };
  });
  assert.equal(widths.trigger, widths.field, `${label}: the trigger fills the field`);

  await trigger.click();
  await root.getByRole("option", { name: "Express", exact: true }).click();
  await root.getByRole("listbox").waitFor({ state: "detached" });
  assert.match((await trigger.textContent()) ?? "", /^Express/u, `${label}: the picked option`);
  await alert.waitFor({ state: "detached" });
  assert.equal(
    await field.locator('input[name="delivery"]').inputValue(),
    "express",
    `${label}: the submitted value`
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkSelectField };
