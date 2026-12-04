import assert from "node:assert/strict";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Table entry, imported by its subpath, making the viewport of a table wider than its box a named tab stop.
 *
 * @param context - The family's element and the page as the previous check left it.
 */
async function checkTable({ label, root }: CheckContext): Promise<void> {
  const stop = root.getByRole("group", { name: "Packed readings" });
  await stop.waitFor();
  assert.equal(await stop.getAttribute("tabindex"), "0", `${label}: viewport stop`);
  assert.equal(await stop.getAttribute("data-slot"), "table-viewport", `${label}: viewport part`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkTable };
