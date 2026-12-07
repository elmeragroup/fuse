import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * A TimeField in the page's nb-NO provider: it writes nb-NO's 24-hour text, takes Input's field
 * box height, and commits a typed time on Enter.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkTimeField(page: Page, { root, label }: CheckContext): Promise<void> {
  const input = root.getByRole("textbox", { name: "Meeting start", exact: true });
  assert.equal(await input.inputValue(), "14:30", `${label}: nb-NO's text`);
  const height = await input.evaluate((element) => Number.parseFloat(getComputedStyle(element).height));
  assert.ok(height >= 24, `${label}: the field box's height`);
  await input.fill("9:05");
  await input.press("Enter");
  await root
    .getByRole("status", { name: "Meeting time" })
    .filter({ hasText: /^09:05$/u })
    .waitFor();
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkTimeField };
