import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Accordion entry, imported by its subpath, toggling its region.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkAccordion(page: Page, { label, root }: CheckContext): Promise<void> {
  // The Accordion entry, imported by its subpath, toggles its region.
  const question = root.getByRole("button", { name: "How long does shipping take?" });
  assert.equal(await question.getAttribute("aria-expanded"), "false", `${label}: accordion closed`);
  await question.click();
  await root.getByRole("region", { name: "How long does shipping take?" }).waitFor();
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 100, run: checkAccordion };
