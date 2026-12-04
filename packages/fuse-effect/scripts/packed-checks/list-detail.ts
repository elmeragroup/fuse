import assert from "node:assert/strict";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The ListDetail entry, imported by its subpath: the pane beside the list in the 22rem column the
 * recipe gives it, which the client removes once the frame narrows below the `4xl` split.
 *
 * @param context - The family's element and the page as the previous check left it.
 */
async function checkListDetail({ root, label }: CheckContext): Promise<void> {
  const pane = root.getByRole("complementary", { name: "Packed order detail" });
  await pane.waitFor();
  const width = await pane.evaluate((element) => getComputedStyle(element).width);
  assert.equal(width, "352px", `${label}: list-detail pane column`);
  await root.getByTestId("packed-list-detail").evaluate((frame) => {
    if (frame instanceof HTMLElement) frame.style.width = "600px";
  });
  await pane.waitFor({ state: "detached" });
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkListDetail };
