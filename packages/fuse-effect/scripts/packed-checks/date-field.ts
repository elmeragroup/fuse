import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * A DateField in the page's nb-NO provider: its label names the input, which writes nb-NO's date
 * order inside the date box, and a typed date commits on Enter.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkDateField(page: Page, { root, label }: CheckContext): Promise<void> {
  const input = root.getByRole("textbox", { name: "Moving day", exact: true });
  assert.equal(await input.inputValue(), "14.10.2026", `${label}: nb-NO's date order`);
  const box = await input.evaluate((element) => {
    const parent = element.closest('[data-slot="field-group"]');
    return parent === null ? null : Number.parseFloat(getComputedStyle(parent).height);
  });
  assert.ok(box !== null && box >= 24, `${label}: the date box's height`);
  await input.fill("02.11.2026");
  await input.press("Enter");
  await root
    .getByRole("status", { name: "Moving day value" })
    .filter({ hasText: /^2026-11-02$/u })
    .waitFor();
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkDateField };
