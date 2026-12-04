import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The CommandVirtual entry, shown from its button and hidden again after: of 500 meter points the list draws only a window, each row placed in
 * the whole set, and ArrowUp from the first row wraps to the last and scrolls it into view.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkCommandVirtual(page: Page, { label, root }: CheckContext): Promise<void> {
  await page.mouse.move(1, 1);
  const toggle = root.getByRole("button", { name: "Meter point palette", exact: true });
  await toggle.click();
  const input = root.getByRole("combobox", { name: "Meter points", exact: true });
  await input.focus();
  const list = root
    .getByRole("listbox")
    .filter({ has: page.getByRole("option", { name: "Meter point 001" }) });
  const rows = await list.getByRole("option").count();
  assert.ok(rows > 0 && rows < 60, `${label}: a window of rows, got ${String(rows)}`);
  assert.equal(
    await list.getByRole("option").first().getAttribute("aria-setsize"),
    "500",
    `${label}: rows placed in the whole set`
  );
  // Row 001 leaves the window after ArrowUp, so the list is held by its element from here on.
  const listbox = await list.elementHandle();
  await page.keyboard.press("ArrowUp");
  const last = root.getByRole("option", { name: "Meter point 500", exact: true });
  await last.waitFor();
  await page.waitForFunction((element) => {
    const row = [...element.querySelectorAll('[role="option"]')].find(
      (option) => option.textContent === "Meter point 500"
    );
    const box = element.getBoundingClientRect();
    const own = row?.getBoundingClientRect();
    return own !== undefined && own.bottom <= box.bottom + 0.5 && own.top >= box.top - 0.5;
  }, listbox);
  // The page is shared: hide the palette again, so the next check, and this one on the next run,
  // find the page as they expect, with no inline listbox beside their own.
  await toggle.click();
  await input.waitFor({ state: "detached" });
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkCommandVirtual };
