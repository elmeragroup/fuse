import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Frame entry, imported by its subpath, dropping the padding of a panel that holds only a table.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkFrame(page: Page, { label, root }: CheckContext): Promise<void> {
  const panel = root.getByRole("group", { name: "Packed table panel" });
  assert.equal(await panel.getAttribute("data-sole-table"), "true", `${label}: sole table`);
  // The frame classes drop the padding; a sheet without them leaves it at zero too, so the frame
  // root's border holds the sheet to the classes.
  const padding = await panel.evaluate((element) => getComputedStyle(element).paddingTop);
  assert.equal(padding, "0px", `${label}: sole table padding`);
  const border = await panel.evaluate(
    (element) => getComputedStyle(element.parentElement ?? element).borderTopWidth
  );
  assert.equal(border, "1px", `${label}: frame recipe`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkFrame };
