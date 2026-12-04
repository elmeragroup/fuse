import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Loader entry, shown by its button and hidden again: a status region that announces Laster, the default label in the page's nb-NO.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkLoader(page: Page, { label, root }: CheckContext): Promise<void> {
  const toggle = root.getByRole("button", { name: "Vis laster", exact: true });
  await toggle.click();
  const loader = root.getByTestId("pakket-laster");
  assert.equal(await loader.getAttribute("role"), "status", `${label}: loader role`);
  assert.equal(await loader.textContent(), "Laster", `${label}: loader label`);
  assert.equal(
    await loader.evaluate((element) => getComputedStyle(element).display),
    "flex",
    `${label}: loader recipe`
  );
  // The spinner turns forever, so the next check that waits for the page's animations would hang.
  await toggle.click();
  await loader.waitFor({ state: "detached" });
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkLoader };
