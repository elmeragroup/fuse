import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext } from "./check.ts";

/**
 * The Accordion entry, imported by its subpath, toggling its region.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
export async function checkAccordion(page: Page, { label }: CheckContext): Promise<void> {
  // The Accordion entry, imported by its subpath, toggles its region.
  const question = page.getByRole("button", { name: "How long does shipping take?" });
  assert.equal(await question.getAttribute("aria-expanded"), "false", `${label}: accordion closed`);
  await question.click();
  await page.getByRole("region", { name: "How long does shipping take?" }).waitFor();
}
