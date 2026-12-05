import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Attachment entry, imported by its subpath, listing an attachment whose action reports its press.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkAttachment(page: Page, { label, root }: CheckContext): Promise<void> {
  const list = root.getByRole("list", { name: "Packed files" });
  assert.equal(await list.getByRole("listitem").count(), 1, `${label}: one attachment`);
  await root.getByRole("button", { name: "Remove packed.pdf" }).click();
  await root.getByRole("status", { name: "Packed removed" }).filter({ hasText: "1" }).waitFor();
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkAttachment };
