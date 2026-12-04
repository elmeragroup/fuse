import assert from "node:assert/strict";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Text entry: a span with its slot and the recipe's capped bold weight.
 *
 * @param context - The family's element and the page as the previous check left it.
 */
async function checkText({ label, root }: CheckContext): Promise<void> {
  const text = root.getByText("Pakket tekst", { exact: true });
  assert.equal(await text.getAttribute("data-slot"), "text", `${label}: text slot`);
  assert.equal(await text.evaluate((element) => element.tagName), "SPAN", `${label}: text element`);
  assert.equal(
    await text.evaluate((element) => getComputedStyle(element).fontWeight),
    "500",
    `${label}: text recipe`
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkText };
