import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Code entry: a named region and tab stop, with the keyword token of the packed parse.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkCode(page: Page, { label, root }: CheckContext): Promise<void> {
  const code = root.getByRole("region", { name: "Pakket kode", exact: true });
  assert.equal(await code.getAttribute("data-slot"), "code", `${label}: code slot`);
  assert.equal(await code.getAttribute("tabindex"), "0", `${label}: code tab stop`);
  assert.equal(await code.locator(".sh__token--keyword").textContent(), "const", `${label}: code tokens`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkCode };
