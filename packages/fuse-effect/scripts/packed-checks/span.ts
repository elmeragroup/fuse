import assert from "node:assert/strict";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Span entry: its slot, and the recipe's truncate arm cutting the text at the box's edge with an
 * ellipsis. Where the engine supports `contain-intrinsic-size`, the arm clips across only, with
 * `overflow: clip visible`. Elsewhere it keeps `overflow: hidden`. The page reports which case holds.
 *
 * @param context - The family's element and the page as the previous check left it.
 */
async function checkSpan({ label, root }: CheckContext): Promise<void> {
  const span = root.getByText("Et pakket notat for langt for boksen", { exact: true });
  assert.equal(await span.getAttribute("data-slot"), "span", `${label}: span slot`);
  const { clips, ...observed } = await span.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      clips: CSS.supports("contain-intrinsic-size", "1px"),
      width: element.clientWidth,
      overflows: element.scrollWidth > element.clientWidth,
      overflowX: style.overflowX,
      overflowY: style.overflowY,
      textOverflow: style.textOverflow,
    };
  });
  assert.deepEqual(
    observed,
    {
      width: 96,
      overflows: true,
      overflowX: clips ? "clip" : "hidden",
      overflowY: clips ? "visible" : "hidden",
      textOverflow: "ellipsis",
    },
    `${label}: span recipe cuts the text at its 96px box with an ellipsis`
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkSpan };
