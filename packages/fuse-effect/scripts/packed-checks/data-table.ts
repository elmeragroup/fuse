import assert from "node:assert/strict";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The DataTable entry, which loads TanStack Table's core from the tarball's dependency: the table
 * and its page status in the page's nb-NO provider, a press on Next moving the page, and a sort
 * that goes back to the first page with the last customer first.
 *
 * @param context - The family's element and the page as the previous check left it.
 */
async function checkDataTable({ label, root }: CheckContext): Promise<void> {
  const table = root.getByRole("table", { name: "Fakturaer", exact: true });
  const status = root.locator('[data-slot="data-table-page-status"]');
  assert.equal(await status.textContent(), "Side 1 av 3", `${label}: first page`);
  await root.getByRole("button", { name: "Gå til neste side", exact: true }).click();
  await root.getByText("Side 2 av 3", { exact: true }).waitFor();
  await table.getByRole("button", { name: "Kunde", exact: true }).click();
  await root.getByText("Side 1 av 3", { exact: true }).waitFor();
  assert.equal(
    await table.getByRole("columnheader", { name: "Kunde", exact: true }).getAttribute("aria-sort"),
    "ascending",
    `${label}: sorted column`
  );
  assert.equal(
    await table.getByRole("row").nth(1).getByRole("cell").first().textContent(),
    "F-112",
    `${label}: first row`
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkDataTable };
