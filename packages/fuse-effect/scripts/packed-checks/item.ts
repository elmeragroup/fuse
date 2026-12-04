import assert from "node:assert/strict";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Item entry: a list of two listitems, the link row inside its wrapper, with the separator's
 * 1px hairline hidden from the list.
 *
 * @param context - The family's element and the page as the previous check left it.
 */
async function checkItem({ label, root }: CheckContext): Promise<void> {
  const list = root.getByRole("list", { name: "Packed items" });
  assert.equal(await list.getByRole("listitem").count(), 2, `${label}: item listitems`);
  assert.equal(
    await list.getByRole("listitem").getByRole("link", { name: "Packed link row" }).count(),
    1,
    `${label}: link row inside its listitem`
  );
  const rule = list.locator('[data-slot="item-separator"]');
  assert.equal(await rule.getAttribute("aria-hidden"), "true", `${label}: grouped separator hidden`);
  assert.equal(
    await rule.evaluate((element) => getComputedStyle(element).height),
    "1px",
    `${label}: separator hairline`
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkItem };
