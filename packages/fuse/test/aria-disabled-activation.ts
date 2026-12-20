import { afterEach, beforeEach, expect } from "vitest";
import { userEvent } from "vitest/browser";

import { saveFailure } from "./failure-capture";

/**
 * Clears the location hash around each test. A hash link is the navigation probe for an
 * `aria-disabled` row: following it changes `location.hash` without unloading the test page.
 */
export function resetHashAroundEach(): void {
  const clear = (): void => {
    history.replaceState(null, "", `${location.pathname}${location.search}`);
  };
  beforeEach(clear);
  afterEach(async ({ task }) => {
    await saveFailure(task);
    clear();
  });
}

/**
 * Clicks `row`, then presses Enter on it, and checks that neither follows its hash link nor
 * records an `onClick` in `clicks`.
 *
 * @param row - The element announced `aria-disabled="true"`.
 * @param clicks - The names the row's `onClick` pushes.
 */
export async function expectActivationCanceled(row: HTMLElement, clicks: readonly string[]): Promise<void> {
  // Playwright refuses to click an `aria-disabled` element; `force` skips that check so the
  // click reaches the row the way a user's pointer does.
  await userEvent.click(row, { force: true });
  expect(location.hash, "after a click").toBe("");
  expect(clicks, "after a click").toEqual([]);

  row.focus();
  await userEvent.keyboard("{Enter}");
  expect(location.hash, "after Enter").toBe("");
  expect(clicks, "after Enter").toEqual([]);
}

/**
 * Middle-clicks `link` and reports whether the link canceled the `auxclick`. A middle-click fires
 * `auxclick`, not `click`, and a link opens in a new tab as that event's default action. A window
 * listener runs after the link's own handlers, records whether they canceled the event, then
 * cancels it itself, so an unguarded link opens no tab in the test.
 *
 * @param link - The link to middle-click.
 * @returns `defaultPrevented` of each `auxclick` that reached the window: `[true]` when the link
 *   canceled its middle-click and `[false]` when it let the click through.
 */
export async function middleClickDefaultPrevented(link: HTMLElement): Promise<readonly boolean[]> {
  const defaultPrevented: boolean[] = [];
  const probe = (event: MouseEvent): void => {
    defaultPrevented.push(event.defaultPrevented);
    event.preventDefault();
  };
  window.addEventListener("auxclick", probe);
  try {
    // `force` lets the click reach an `aria-disabled` link, as in `expectActivationCanceled`.
    await userEvent.click(link, { button: "middle", force: true });
  } finally {
    window.removeEventListener("auxclick", probe);
  }
  return defaultPrevented;
}
