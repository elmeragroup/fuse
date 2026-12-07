import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The DescriptionList entry: the heading and the inline list, whose row sets its details at the
 * row's end beside the term.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkDescriptionList(page: Page, { label, root }: CheckContext): Promise<void> {
  const heading = root.getByRole("heading", { name: "Kvittering", exact: true });
  assert.equal(await heading.getAttribute("data-slot"), "description-list-heading", `${label}: heading`);
  const term = root.getByText("Sum", { exact: true });
  const details = root.getByText("412 kr", { exact: true });
  const [termBox, detailsBox, rowBox] = await Promise.all([
    term.boundingBox(),
    details.boundingBox(),
    term.locator("..").boundingBox(),
  ]);
  assert.ok(termBox !== null && detailsBox !== null && rowBox !== null, `${label}: boxes`);
  assert.equal(Math.round(detailsBox.y), Math.round(termBox.y), `${label}: inline row`);
  assert.equal(
    Math.round(detailsBox.x + detailsBox.width),
    Math.round(rowBox.x + rowBox.width),
    `${label}: details at the row's end`
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkDescriptionList };
