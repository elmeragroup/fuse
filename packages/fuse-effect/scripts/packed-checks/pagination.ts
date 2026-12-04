import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Pagination entry: the landmark and Next named in the page's nb-NO provider, and a press on
 * Next moving the current page in the model without following the link.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkPagination(page: Page, { label, root }: CheckContext): Promise<void> {
  const nav = root.getByRole("navigation", { name: "Sidenavigasjon", exact: true });
  assert.equal(await nav.getAttribute("data-slot"), "pagination", `${label}: pagination landmark`);
  assert.equal(
    await nav.getByRole("link", { name: "1", exact: true }).getAttribute("aria-current"),
    "page",
    `${label}: first page current`
  );
  const url = page.url();
  await nav.getByRole("link", { name: "Gå til neste side", exact: true }).click();
  await nav.locator('a[aria-current="page"]', { hasText: "2" }).waitFor();
  assert.equal(page.url(), url, `${label}: the press stays on the page`);
  // The next check starts on page 1 again.
  await nav.getByRole("link", { name: "1", exact: true }).click();
  await nav.locator('a[aria-current="page"]', { hasText: "1" }).waitFor();
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkPagination };
