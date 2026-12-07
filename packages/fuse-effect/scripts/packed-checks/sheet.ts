import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Sheet's panel on the viewport's left edge in the top layer, closed by Escape.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkSheet(page: Page, { label, root }: CheckContext): Promise<void> {
  // The Sheet entry: a dialog in the top layer whose panel fills the viewport's left edge, out of
  // the transformed, clipping ancestor, with its corner close button named in the page's nb-NO,
  // closed by Escape, which returns focus to the trigger.
  const meter = root.getByRole("button", { name: "Meter details" });
  await meter.click();
  const panel = root.getByRole("dialog", { name: "Meter readings" });
  await panel.waitFor();
  // The panel slides in from its starting translate once the kit drops `data-starting-style`.
  await page.waitForFunction(
    (family) =>
      family.querySelector('[data-slot="sheet-content"]')?.hasAttribute("data-starting-style") === false,
    await root.elementHandle()
  );
  await panel.evaluate((popup) =>
    Promise.allSettled(popup.getAnimations().map((animation) => animation.finished))
  );
  const panelPlaced = await panel.evaluate((popup) => {
    const box = popup.getBoundingClientRect();
    return {
      topLayer: popup.closest('[data-slot="sheet-portal"]')?.matches(":popover-open") === true,
      side: popup.getAttribute("data-side"),
      swipe: popup.getAttribute("data-swipe-direction"),
      left: box.left,
      top: box.top,
      height: box.height,
      viewport: window.innerHeight,
    };
  });
  assert.deepEqual(
    panelPlaced,
    {
      topLayer: true,
      side: "left",
      swipe: "left",
      left: 0,
      top: 0,
      height: panelPlaced.viewport,
      viewport: panelPlaced.viewport,
    },
    `${label}: sheet panel on the left edge, in the top layer`
  );
  await panel.getByRole("button", { name: "Lukk", exact: true }).waitFor();
  await page.keyboard.press("Escape");
  await panel.waitFor({ state: "detached" });
  assert.equal(
    await meter.evaluate((button) => button === document.activeElement),
    true,
    `${label}: focus back on the sheet trigger`
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 60, run: checkSheet };
