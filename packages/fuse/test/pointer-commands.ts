import type { BrowserCommand } from "vitest/node";

/**
 * Browser commands that run in the Vitest server and drive the real mouse through Playwright.
 * `userEvent` has no press-and-hold, so a test cannot read `:active` styles without these.
 * `test/pointer-press.ts` calls them, and `test/page-frame-setup.ts` parks the pointer.
 */
export const pointerCommands = {
  pointerDown: (async (context) => {
    await context.page.mouse.down();
  }) satisfies BrowserCommand<[]>,
  pointerUp: (async (context) => {
    await context.page.mouse.up();
  }) satisfies BrowserCommand<[]>,
  /** Turns the mouse wheel by `deltaY` pixels where the pointer is, without moving it. */
  pointerWheel: (async (context, deltaY: number) => {
    await context.page.mouse.wheel(0, deltaY);
  }) satisfies BrowserCommand<[deltaY: number]>,
  /**
   * Moves the pointer to a point of the test's frame, in its CSS pixels from the top left corner.
   * Unlike `userEvent.hover`, it scrolls nothing into view and lets no fake timer run while it moves.
   */
  movePointerTo: (async (context, x: number, y: number) => {
    const frame = await context.frame();
    const box = await (await frame.frameElement()).boundingBox();
    if (box === null) throw new Error("the test's frame has no box to move the pointer in");
    const scale = box.width / (await frame.evaluate(() => window.innerWidth));
    await context.page.mouse.move(box.x + x * scale, box.y + y * scale);
  }) satisfies BrowserCommand<[x: number, y: number]>,
  /** Moves the pointer off the page, above and left of its corner, so it hovers nothing. */
  parkPointer: (async (context) => {
    await context.page.mouse.move(-1, -1);
  }) satisfies BrowserCommand<[]>,
};
