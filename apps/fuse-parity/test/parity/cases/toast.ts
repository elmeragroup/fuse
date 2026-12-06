import { expect, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import { mountToast } from "../../fixtures/effect/toast";
import { renderToastOracle } from "../../fixtures/react/toast";
import { animationsSettled } from "../../settled-animations";
import { differenceCase, forParts, openedDifferences } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { BUTTON_GATED_DATA } from "./button";

/** The parts of the toast stack, and the Buttons its action and close button are drawn as. */
const SLOTS = new Set([
  "toast-viewport",
  "toast-root",
  "toast-content",
  "toast-title",
  "toast-description",
  "toast-action",
  "toast-close",
  "button",
]);

/** Posts the toast fixture's stack and waits for both toasts to finish sliding in. */
async function postToasts(): Promise<void> {
  await userEvent.click(page.getByRole("button", { name: "Post", exact: true }));
  await vi.waitFor(() => {
    expect(document.querySelectorAll('[data-slot="toast-root"]')).toHaveLength(2);
  });
  await commands.parkPointer();
  await vi.waitFor(() => {
    expect(document.querySelector("[data-starting-style]")).toBeNull();
  });
  await animationsSettled();
}

/** A stack of two posted toasts. */
export const parity: ParityModule = {
  order: 120,
  cases: [
    differenceCase("Toast, a stack of two posted toasts", "toast/stack", (compare) =>
      openedDifferences({
        compare,
        slots: SLOTS,
        oracle: () => renderToastOracle(),
        effect: () => mountToast(),
        ready: () =>
          expect.element(page.getByRole("button", { name: "Post", exact: true })).toBeInTheDocument(),
        open: postToasts,
      })
    ),
  ],
  // The toasts' roles, labels, statuses, placement and stack state match, apart from how each
  // library keeps a toast's copy from being announced twice.
  expected: {
    'toast/stack toast-root #1: aria-hidden="true" only in React':
      "Base UI hides a high-priority toast from assistive technology until it has focus, since its copy is announced in the assertive region; the kit keeps the alertdialog exposed and turns off its live announcement with aria-live=off",
    'toast/stack toast-root #1: aria-live="off" only in Effect':
      "the kit's way of keeping the polite viewport from announcing a high-priority toast that the assertive region already announced; Base UI hides the toast with aria-hidden instead",
    ...forParts(
      "toast/stack toast-close",
      [1, 2],
      'aria-hidden="true" only in React',
      "Base UI hides a toast's close button from assistive technology while the stack is collapsed and the button has no focus; the kit leaves it exposed"
    ),
  },
  recorded: {
    ...forParts(
      "toast/stack toast-root",
      [1, 2],
      'data-toast-root="→?" only in Effect',
      "the kit's marker that ties a toast to its provider's viewport, so focus and taps stay with this provider's toasts"
    ),
    "toast/stack toast-viewport > div: 0 in React, 4 in Effect":
      "the kit's visually hidden assertive live region at the end of the viewport, with a copy of the high-priority toast's title and description; Base UI draws its assertive region outside the viewport",
  },
  idReferences: [
    // The kit's marker that ties a toast to its provider's viewport: a generated key that no element
    // carries as its id, which would otherwise print the mount's key.
    "data-toast-root",
  ],
  gatedData: [
    // The status and placement Fuse writes, and the stack's state the root and content recipes select.
    "data-status",
    "data-placement",
    "data-expanded",
    "data-behind",
    "data-limited",
    "data-swipe-direction",
    // The pending state of the Buttons it draws.
    ...BUTTON_GATED_DATA,
  ],
};
