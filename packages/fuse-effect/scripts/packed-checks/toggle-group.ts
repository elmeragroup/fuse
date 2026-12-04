import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The ToggleGroup entry, imported by its subpath: one item pressed at a time, the arrow keys moving
 * focus, and the segmented corners from the packed sheet.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkToggleGroup(page: Page, { label, root }: CheckContext): Promise<void> {
  const group = root.getByRole("group", { name: "Text alignment" });
  const start = group.getByRole("button", { name: "Align start", exact: true });
  const end = group.getByRole("button", { name: "Align end", exact: true });
  assert.equal(await start.getAttribute("aria-pressed"), "true", `${label}: start pressed`);
  await end.click();
  await group.getByRole("button", { name: "Align end", pressed: true }).waitFor();
  assert.equal(await start.getAttribute("aria-pressed"), "false", `${label}: start released`);
  await page.keyboard.press("ArrowLeft");
  assert.ok(
    await start.evaluate((button) => button === document.activeElement),
    `${label}: ArrowLeft moves focus`
  );
  // The segmented group rounds the first item's outer corner and squares its inner one; a sheet
  // without the recipe leaves both square.
  const corners = await start.evaluate((button) => {
    const style = getComputedStyle(button);
    return { outer: style.borderTopLeftRadius, inner: style.borderTopRightRadius };
  });
  assert.notEqual(corners.outer, "0px", `${label}: segmented outer corner`);
  assert.equal(corners.inner, "0px", `${label}: segmented inner corner`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkToggleGroup };
