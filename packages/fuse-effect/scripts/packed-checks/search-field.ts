import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The SearchField entry, in the page's nb-NO provider: the searchbox named by its label, Enter sent
 * to `onSubmit` with the value, the clear button named in nb-NO and hidden while the field is empty,
 * and Escape that clears the text.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkSearchField(page: Page, { label }: CheckContext): Promise<void> {
  const search = page.getByRole("searchbox", { name: "Søk måler", exact: true });
  const submitted = page.getByRole("status", { name: "Submitted query" });
  const clear = page.getByRole("button", { name: "Tøm søket", exact: true });
  assert.equal(await search.inputValue(), "735", `${label}: starting value`);
  await search.focus();
  await page.keyboard.press("Enter");
  await submitted.filter({ hasText: /^735$/u }).waitFor();
  assert.equal(
    await clear.evaluate((button) => getComputedStyle(button).visibility),
    "visible",
    `${label}: clear shown`
  );
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => {
    const input = document.querySelector('input[type="search"][name="q"]');
    return input instanceof HTMLInputElement && input.value === "";
  });
  // A hidden button leaves the accessibility tree, so the empty field's is found by its markup.
  const hiddenClear = page.locator('[data-slot="input-group"]', { has: search }).locator("button");
  assert.equal(
    await hiddenClear.evaluate((button) => getComputedStyle(button).visibility),
    "hidden",
    `${label}: clear hidden`
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkSearchField };
