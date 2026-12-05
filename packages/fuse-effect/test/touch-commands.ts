import type { BrowserCommand } from "vitest/node";

/**
 * A browser command that taps the touch screen through Chromium's DevTools protocol, so a test can
 * give the page a trusted touch pointer beside the mouse. Playwright's own touch screen needs a
 * context created with touch, which would turn every test's mouse into a touch device.
 */
export const touchCommands = {
  /** Taps a point of the test's frame, in its CSS pixels from the top left corner. */
  touchTap: (async (context, x: number, y: number) => {
    const frame = await context.frame();
    const box = await (await frame.frameElement()).boundingBox();
    if (box === null) throw new Error("the test's frame has no box to tap in");
    const scale = box.width / (await frame.evaluate(() => window.innerWidth));
    const point = { x: box.x + x * scale, y: box.y + y * scale };
    const session = await context.page.context().newCDPSession(context.page);
    try {
      await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    } finally {
      await session.detach();
    }
  }) satisfies BrowserCommand<[x: number, y: number]>,
};
