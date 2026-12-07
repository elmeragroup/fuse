import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Combobox entry: ArrowDown in its input opens a listbox in the top layer, out of the clipping
 * ancestor, 6px below the field box and lined up with its start, and Enter picks the first option,
 * which fills the input and reaches the model.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkCombobox(page: Page, { label, root }: CheckContext): Promise<void> {
  const input = root.getByRole("combobox", { name: "Frukt", exact: true });
  // A resting pointer over the list would move the highlight once the pointer moves; park it.
  await page.mouse.move(1, 1);
  // The middle of the viewport leaves room below the field box, where the popup opens unflipped.
  await input.evaluate((element) => {
    element.scrollIntoView({ block: "center" });
  });
  await input.focus();
  await page.keyboard.press("ArrowDown");
  const list = root.getByRole("listbox");
  await list.waitFor();
  await page.waitForFunction(
    (family) => family.querySelector("[data-starting-style]") === null,
    await root.elementHandle()
  );
  // The popup grows in from a scale; measure it once its entrance has finished.
  await list.evaluate((element) =>
    Promise.allSettled((element.parentElement?.getAnimations() ?? []).map((animation) => animation.finished))
  );
  // Unit under test: the popup's place. Oracle: the field box's box, read from the page, with React
  // Fuse's 6px `sideOffset` applied by hand below it, and its start edge.
  const placed = await input.evaluate((element) => {
    const box = element.closest('[data-slot="input-group"]')?.getBoundingClientRect();
    // The page holds other comboboxes, so the popup is the one around the list this input controls.
    const popup = document
      .getElementById(element.getAttribute("aria-controls") ?? "")
      ?.closest('[data-slot="combobox-content"]');
    const own = popup?.getBoundingClientRect();
    if (box === undefined || own === undefined) return null;
    return {
      topLayer: popup?.parentElement?.matches(":popover-open") === true,
      side: popup?.getAttribute("data-side"),
      gap: own.top - box.bottom,
      start: own.left - box.left,
      height: own.height,
    };
  });
  assert.ok(placed !== null, `${label}: combobox popup and field box found`);
  assert.equal(placed.topLayer, true, `${label}: combobox popup in the top layer`);
  assert.ok(
    placed.side === "bottom" && Math.abs(placed.gap - 6) < 1 && Math.abs(placed.start) < 1,
    `${label}: combobox popup 6px below the field box at its start, got ${JSON.stringify(placed)}`
  );
  // The clipping ancestor is 40px tall, so a confined popup could not show its two rows.
  assert.ok(placed.height > 40, `${label}: combobox popup not clipped, got ${String(placed.height)}`);
  await page.keyboard.press("Enter");
  await list.waitFor({ state: "hidden" });
  await root.locator('output[aria-label="Fruit pick"]').filter({ hasText: "apple" }).waitFor();
  assert.equal(await input.inputValue(), "Eple", `${label}: the picked option's label in the input`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkCombobox };
