import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { mountPopover } from "../../fixtures/effect/anchored-popups";
import { renderPopoverOracle } from "../../fixtures/react/anchored-popups";
import { differenceCase, openedDifferences } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { settledDialog } from "../settle";
import { BASE_UI_FOCUSABLE, BASE_UI_TRIGGER, KIT_TRIGGER } from "../shared-causes";

/** The parts of the popover. Its portal, positioner and arrow carry no slot on either side. */
const SLOTS = new Set([
  "popover-trigger",
  "popover-content",
  "popover-header",
  "popover-title",
  "popover-description",
]);

/** The popover open with its arrow. */
export const parity: ParityModule = {
  order: 70,
  cases: [
    differenceCase("Popover, open, with its arrow", "popover/open", (compare) => {
      const options = { showArrow: true } as const;
      return openedDifferences({
        compare,
        slots: SLOTS,
        oracle: () => renderPopoverOracle(options),
        effect: () => mountPopover(options),
        ready: () => expect.element(page.getByRole("button", { name: "Details" })).toBeInTheDocument(),
        open: async () => {
          await userEvent.click(page.getByRole("button", { name: "Details" }));
          await settledDialog();
        },
      });
    }),
  ],
  expected: {},
  // The popover is the kit's non-modal dialog: no scrim, no aria-modal and no focus guards, so only
  // the two libraries' own markers differ.
  recorded: {
    'popover/open popover-trigger: data-base-ui-click-trigger="" only in React': BASE_UI_TRIGGER,
    'popover/open popover-trigger: data-dialog-trigger="→popover-content" only in Effect': KIT_TRIGGER,
    'popover/open popover-content: data-base-ui-focusable="" only in React': BASE_UI_FOCUSABLE,
  },
  idReferences: ["data-dialog-trigger"],
  gatedData: [],
};
