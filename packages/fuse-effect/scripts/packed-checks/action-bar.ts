import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The ActionBar entry, imported by its subpath, rising over a selection and leaving when Clear empties it.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkActionBar(page: Page, { label, root }: CheckContext): Promise<void> {
  assert.equal(
    await root.getByRole("toolbar", { name: "Packed bulk actions" }).count(),
    0,
    `${label}: bar hidden`
  );
  await root.getByRole("button", { name: "Packed select" }).click();
  const bar = root.getByRole("toolbar", { name: "Packed bulk actions" });
  await bar.waitFor();
  // The recipe positions the bar absolutely; a sheet without it leaves it in the flow.
  const position = await bar.evaluate(
    (element) => getComputedStyle(element.parentElement ?? element).position
  );
  assert.equal(position, "absolute", `${label}: positioner recipe`);
  await bar.getByRole("button", { name: "Clear selection" }).click();
  await bar.waitFor({ state: "detached" });
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkActionBar };
