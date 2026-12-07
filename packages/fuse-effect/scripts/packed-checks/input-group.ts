import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The InputGroup entry: the Root is the field box around the marked control, a click on the "kr"
 * addon text focuses the input, and the `icon-sm` addon button is a square below the field box's
 * height and at least 24px.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkInputGroup(page: Page, { label, root }: CheckContext): Promise<void> {
  const amount = root.getByRole("textbox", { name: "Beløp", exact: true });
  const inputGroup = root.locator('[data-slot="input-group"]', {
    has: page.getByRole("textbox", { name: "Beløp", exact: true }),
  });
  assert.equal(await inputGroup.getAttribute("role"), "group", `${label}: group role`);
  assert.equal(await amount.getAttribute("data-slot"), "input-group-control", `${label}: control slot`);
  await inputGroup.getByText("kr", { exact: true }).click();
  assert.equal(
    await amount.evaluate((input) => input === document.activeElement),
    true,
    `${label}: addon click focuses the input`
  );
  const boxes = await inputGroup.evaluate((group) => {
    const copy = group.querySelector('[aria-label="Kopier beløp"]');
    if (copy === null) throw new Error("Expected the copy button");
    const button = copy.getBoundingClientRect();
    return { width: button.width, height: button.height, field: group.getBoundingClientRect().height };
  });
  assert.equal(boxes.width, boxes.height, `${label}: icon-sm button is square`);
  assert.ok(boxes.height < boxes.field, `${label}: icon-sm button inside the field box`);
  assert.ok(boxes.height >= 24, `${label}: icon-sm button target`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkInputGroup };
