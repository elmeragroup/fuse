import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The ScrollArea entry, imported by its subpath: the area measures its overflow, the packed sheet
 * lays out its scrollbar beside the viewport, and the viewport scrolls on the keyboard.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkScrollArea(page: Page, { label, root }: CheckContext): Promise<void> {
  const viewport = root.locator('[data-slot="scroll-area-viewport"]', { hasText: "Packed row 1" });
  const scrollArea = root.locator('[data-slot="scroll-area"]', { hasText: "Packed row 1" });
  await root.locator('[data-slot="scroll-area"][data-has-overflow-y]', { hasText: "Packed row 1" }).waitFor();
  assert.equal(await viewport.getAttribute("tabindex"), "0", `${label}: focusable viewport`);
  // The recipe's 10px track; a sheet without it leaves the scrollbar 0px wide.
  const bar = await scrollArea.evaluate((area) => {
    const scrollbar = area.querySelector('[data-slot="scroll-area-scrollbar"]');
    if (scrollbar === null) throw new Error("expected the scrollbar");
    return { width: scrollbar.getBoundingClientRect().width, opacity: getComputedStyle(scrollbar).opacity };
  });
  assert.deepEqual(bar, { width: 10, opacity: "1" }, `${label}: always scrollbar`);
  await viewport.focus();
  await page.keyboard.press("PageDown");
  await viewport.evaluate(
    (element) =>
      new Promise<void>((resolve) => {
        const poll = () => (element.scrollTop > 0 ? resolve() : requestAnimationFrame(poll));
        poll();
      })
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkScrollArea };
