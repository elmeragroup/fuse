import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * A RadioGroup of labeled rows under its legend: the legend names the group and its fieldset in the
 * legend recipe's weight, a click on a row's label text picks its radio, the arrow key moves the
 * pick, and the radio is drawn as the recipe's 16px circle.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkRadioGroup(page: Page, { label, root }: CheckContext): Promise<void> {
  const group = root.getByRole("radiogroup", { name: "Delivery" });
  const picked = root.getByRole("status", { name: "Delivery picked" });
  const standard = group.getByRole("radio", { name: "Standard", exact: true });
  const express = group.getByRole("radio", { name: "Express", exact: true });

  assert.equal(
    await root.getByRole("group", { name: "Delivery", exact: true }).getAttribute("data-slot"),
    "field-set",
    `${label}: the fieldset named by the legend`
  );
  const legend = root.locator('[data-slot="field-legend"]', { hasText: "Delivery" });
  assert.equal(
    await legend.evaluate((element) => getComputedStyle(element).fontWeight),
    "500",
    `${label}: the legend recipe's weight`
  );

  // A sheet that misses the recipe's classes leaves the button at its content size.
  const box = await standard.boundingBox();
  assert.ok(box !== null, `${label}: the radio is drawn`);
  assert.equal(Math.round(box.width), 16, `${label}: the recipe's circle width`);
  assert.equal(Math.round(box.height), 16, `${label}: the recipe's circle height`);

  await group.getByText("Standard", { exact: true }).click();
  await picked.filter({ hasText: /^standard$/u }).waitFor();
  assert.equal(await standard.getAttribute("aria-checked"), "true", `${label}: picked from the label`);

  await page.keyboard.press("ArrowDown");
  await picked.filter({ hasText: /^express$/u }).waitFor();
  assert.equal(
    await express.evaluate((radio) => radio === document.activeElement),
    true,
    `${label}: focus follows the pick`
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkRadioGroup };
