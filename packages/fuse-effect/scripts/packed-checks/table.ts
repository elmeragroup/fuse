import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Table entry, imported by its subpath, making the viewport of a table wider than its box a named tab stop.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkTable(page: Page, { label, root }: CheckContext): Promise<void> {
  const stop = root.getByRole("group", { name: "Packed readings" });
  await stop.waitFor();
  assert.equal(await stop.getAttribute("tabindex"), "0", `${label}: viewport stop`);
  assert.equal(await stop.getAttribute("data-slot"), "table-viewport", `${label}: viewport part`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkTable };
