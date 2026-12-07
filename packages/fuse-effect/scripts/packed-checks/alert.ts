import assert from "node:assert/strict";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Alert entry: a `status` region holding its heading and a 20px icon, whose action button sends
 * its message.
 *
 * @param context - The family's element and the page as the previous check left it.
 */
async function checkAlert({ label, root }: CheckContext): Promise<void> {
  const region = root.getByRole("status").filter({ hasText: "Packed sync delayed" });
  assert.equal(
    await region.locator('[data-slot="alert-icon"]').evaluate((icon) => getComputedStyle(icon).width),
    "20px",
    `${label}: alert icon recipe`
  );
  await region.getByRole("button", { name: "Packed retry" }).click();
  await root.getByRole("status", { name: "Packed retries" }).filter({ hasText: "1" }).waitFor();
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkAlert };
