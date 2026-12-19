// Helpers both renderers' Tour tests share for a step whose element leaves the popup little or no
// room beside it (#1570): the issue's phone at 200% text, and the checks that the popup and the
// controls a reader needs stay on screen.

import { assert, expect, onTestFinished } from "vitest";
import { page } from "vitest/browser";

import { nextFrames } from "./animation-frames";
import { roleNamed } from "./role-named";

/** The issue's viewport, a 375 by 667 phone. */
export const PHONE = { width: 375, height: 667 } as const;

/** Sets the issue's 375 by 667 viewport at 200% text until the test ends. */
export async function phoneAtLargeText(): Promise<void> {
  const { innerWidth, innerHeight } = window;
  onTestFinished(() => page.viewport(innerWidth, innerHeight));
  await page.viewport(PHONE.width, PHONE.height);
  document.documentElement.style.fontSize = "200%";
  onTestFinished(() => {
    document.documentElement.style.removeProperty("font-size");
  });
}

/** Expects `box` inside the phone's viewport, to half a pixel. */
export function expectOnScreen(box: DOMRect, what = "box"): void {
  const note = `${what} at x ${box.left.toFixed(1)}..${box.right.toFixed(1)} y ${box.top.toFixed(1)}..${box.bottom.toFixed(1)}`;
  expect(box.top, note).toBeGreaterThanOrEqual(-0.5);
  expect(box.bottom, note).toBeLessThanOrEqual(PHONE.height + 0.5);
  expect(box.left, note).toBeGreaterThanOrEqual(-0.5);
  expect(box.right, note).toBeLessThanOrEqual(PHONE.width + 0.5);
}

/**
 * Waits until the popup holds still for ten frames, past the glide and the positioner's passes.
 * Throws when it moves on through 300 frames, a placement that never settles.
 */
export async function settle(popup: HTMLElement): Promise<void> {
  let last = "";
  let still = 0;
  for (let frame = 0; frame < 300; frame += 1) {
    await nextFrames(1);
    const box = popup.getBoundingClientRect();
    const now = `${box.left} ${box.top} ${box.height}`;
    still = now === last && !popup.hasAttribute("data-gliding") ? still + 1 : 0;
    last = now;
    if (still === 10) {
      return;
    }
  }
  throw new Error(`the popup never held still for ten frames in 300; it ended at ${last}`);
}

/**
 * Expects the settled popup on screen with its Close button whole at rest and its title, and Done
 * once the popup is scrolled to its end.
 */
export async function expectReachable(popup: HTMLElement): Promise<void> {
  await settle(popup);
  const close = roleNamed("button", "Close").getBoundingClientRect();
  expectOnScreen(close, "Close");
  // Close shows whole at rest, inside the popup's box before the popup scrolls.
  const box = popup.getBoundingClientRect();
  expectOnScreen(box, "popup");
  expect(close.bottom, "Close inside the popup at rest").toBeLessThanOrEqual(box.bottom + 0.5);
  const title = popup.querySelector('[data-slot="tour-title"]');
  assert.isNotNull(title);
  expectOnScreen(title.getBoundingClientRect(), "title");
  popup.scrollTop = popup.scrollHeight;
  expectOnScreen(roleNamed("button", "Done").getBoundingClientRect(), "Done");
}
