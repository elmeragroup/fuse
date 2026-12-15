import type * as Html from "effect/ui/html/Html";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";

/*
 * A checkpoint for a test that expects an input to send no message. A count that reads 0 proves
 * nothing while a message may still be in the queue. The fixture draws `checkpointButton` and prints
 * its count with `checkpointText`. The test presses the button after the input, and the app handles
 * the button's message after every message the input sent, so the count beside "Checked" is final.
 */

/**
 * The button a test presses to mark the checkpoint.
 *
 * @template Msg - The fixture's message.
 * @param h - The fixture's view helper.
 * @param checked - The message that sets the fixture's checked flag.
 * @returns The `<button>` builder, named "Checkpoint".
 */
export const checkpointButton = <Msg>(h: Html.H<Msg>, checked: Msg) =>
  h.button
    .attr("type", "button")
    .on("click", () => checked)
    .children("Checkpoint");

/**
 * The text a fixture prints for a count: "Pending 2" before the checkpoint and "Checked 2" after.
 *
 * @param checked - Whether the app has handled the checkpoint's message.
 * @param count - The messages counted so far.
 * @returns The text.
 */
export const checkpointText = (checked: boolean, count: number): string =>
  `${checked ? "Checked" : "Pending"} ${String(count)}`;

/**
 * Presses the checkpoint button, then checks the count the fixture prints once the app has handled
 * that press.
 *
 * @param output - The element that shows `checkpointText`.
 * @param count - The count expected after every earlier message has landed.
 */
export async function expectCountAtCheckpoint(output: Locator, count: number): Promise<void> {
  await userEvent.click(page.getByRole("button", { name: "Checkpoint", exact: true }));
  await expect.element(output).toHaveTextContent(checkpointText(true, count));
}
