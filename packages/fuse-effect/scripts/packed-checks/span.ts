import assert from "node:assert/strict";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Span entry: its slot, and the recipe's truncate axis cutting the text at the box's edge with an
 * ellipsis.
 *
 * @param context - The family's element and the page as the previous check left it.
 */
async function checkSpan({ label, root }: CheckContext): Promise<void> {
  const span = root.getByText("Et pakket notat for langt for boksen", { exact: true });
  assert.equal(await span.getAttribute("data-slot"), "span", `${label}: span slot`);
  assert.deepEqual(
    await span.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        width: element.clientWidth,
        overflows: element.scrollWidth > element.clientWidth,
        overflow: style.overflowX,
        textOverflow: style.textOverflow,
      };
    }),
    { width: 96, overflows: true, overflow: "hidden", textOverflow: "ellipsis" },
    `${label}: span recipe cuts the text at its 96px box with an ellipsis`
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkSpan };
