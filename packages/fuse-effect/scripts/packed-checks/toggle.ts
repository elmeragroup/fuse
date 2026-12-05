import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Toggle entry, imported by its subpath, laid out by the packed sheet and pressed.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkToggle(page: Page, { label, root }: CheckContext): Promise<void> {
  const italic = root.getByRole("button", { name: "Italic", exact: true });
  assert.equal(await italic.getAttribute("aria-pressed"), "false", `${label}: toggle unpressed`);
  assert.equal(await italic.getAttribute("data-slot"), "toggle", `${label}: toggle part`);
  // The recipe lays the toggle out as `inline-flex`; a sheet without it leaves a browser button.
  const display = await italic.evaluate((button) => getComputedStyle(button).display);
  assert.equal(display, "inline-flex", `${label}: toggle recipe`);
  await italic.click();
  await root.getByRole("button", { name: "Italic", exact: true, pressed: true }).waitFor();
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkToggle };
