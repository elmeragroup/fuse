import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Autocomplete entry: typing in its input opens the matching suggestions in the top layer, out
 * of the clipping ancestor, and picking one from the keyboard puts its label in the input and the
 * model.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkAutocomplete(page: Page, { label, root }: CheckContext): Promise<void> {
  const input = root.getByRole("combobox", { name: "Emne", exact: true });
  await page.mouse.move(1, 1);
  await input.evaluate((element) => {
    element.scrollIntoView({ block: "center" });
  });
  await input.focus();
  await page.keyboard.type("st");
  const list = root.getByRole("listbox");
  await list.waitFor();
  // Unit under test: the filter, in the top layer. Oracle: the one suggestion that contains "st".
  assert.deepEqual(
    await root.getByRole("option").allTextContents(),
    ["stream"],
    `${label}: the suggestions that match the text`
  );
  assert.equal(
    await list.evaluate((element) =>
      element.closest('[data-slot="autocomplete-content"]')?.parentElement?.matches(":popover-open")
    ),
    true,
    `${label}: autocomplete popup in the top layer`
  );
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await list.waitFor({ state: "hidden" });
  await root.locator('output[aria-label="Tag text"]').filter({ hasText: "stream" }).waitFor();
  assert.equal(await input.inputValue(), "stream", `${label}: the picked suggestion in the input`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkAutocomplete };
