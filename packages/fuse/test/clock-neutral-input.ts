/**
 * Pointer and typing input that leaves Vitest's fake timers where the test put them. From Vitest
 * 5.1, `userEvent` actions that take an element advance fake timers by 50ms for every 50ms they
 * run, so a slow runner moves a test's clock past a timeout the test meant to hold. These helpers
 * use the raw mouse commands in `pointer-commands.ts` and `userEvent.keyboard`, which takes no
 * element, so none of them moves a fake clock. Use them in a test that fakes timeouts or frames,
 * where the `fuse/no-clock-moving-input` lint rule reports a `userEvent` or locator action that
 * moves the clock.
 */
import { commands, userEvent } from "vitest/browser";

import "./pointer-press";

/** Scrolls `element` into view if it is not, as Playwright does before it acts, and returns its center. */
function centerOf(element: Element): readonly [x: number, y: number] {
  element.scrollIntoView({ block: "nearest", inline: "nearest" });
  const box = element.getBoundingClientRect();
  return [box.left + box.width / 2, box.top + box.height / 2];
}

/**
 * Waits two tasks, which fake timers never hold, so the page runs what the input scheduled: React
 * flushes the passive effects of a render a pointer event caused, such as clearing a timeout the
 * new state stops, in a task of its own. `userEvent`'s round trip to the browser gave them that time.
 */
async function settle(): Promise<void> {
  for (let task = 0; task < 2; task += 1) {
    await new Promise<void>((resolve) => {
      const channel = new MessageChannel();
      channel.port1.onmessage = () => {
        channel.port1.close();
        resolve();
      };
      channel.port2.postMessage(null);
    });
  }
}

/**
 * Moves the pointer to a point of the viewport, scrolling nothing.
 *
 * @param x - The point's distance from the viewport's left edge, in CSS pixels.
 * @param y - The point's distance from the viewport's top edge, in CSS pixels.
 */
export async function pointHeld(x: number, y: number): Promise<void> {
  await commands.movePointerTo(x, y);
  await settle();
}

/**
 * Moves the pointer to the center of `element`, as `userEvent.hover` does.
 *
 * @param element - The element to hover.
 */
export async function hoverHeld(element: Element): Promise<void> {
  const [x, y] = centerOf(element);
  await pointHeld(x, y);
}

/**
 * Presses and releases the primary button at the center of `element`, as `userEvent.click` does.
 *
 * @param element - The element to click.
 */
export async function clickHeld(element: Element): Promise<void> {
  await hoverHeld(element);
  await commands.pointerDown();
  await commands.pointerUp();
  await settle();
}

/**
 * Focuses `field`, selects its text and types `text` over it, so the field ends holding `text`, as
 * `userEvent.fill` leaves it. Each character is its own key press and input event.
 *
 * @param field - The text field to fill.
 * @param text - The text it should hold.
 */
export async function fillHeld(field: HTMLInputElement | HTMLTextAreaElement, text: string): Promise<void> {
  field.focus();
  field.select();
  // `userEvent.keyboard` reads `{` and `[` as the start of a key name; doubling one types it.
  await userEvent.keyboard(text === "" ? "{Backspace}" : text.replaceAll("{", "{{").replaceAll("[", "[["));
  await settle();
}
