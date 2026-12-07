import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { mountPopoverInfoButton } from "../../fixtures/effect/anchored-popups";
import { renderPopoverInfoButtonOracle } from "../../fixtures/react/anchored-popups";
import { differenceCase, openedDifferences } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { settledDialog } from "../settle";
import { BASE_UI_FOCUSABLE, BASE_UI_TRIGGER, KIT_TRIGGER } from "../shared-causes";
import { BUTTON_GATED_DATA } from "./button";

/** The parts of the PopoverInfoButton: Popover's trigger as a Button, its popup and the body. */
const SLOTS = new Set(["popover-trigger", "button", "popover-content", "popover-info-button-body"]);

/** The PopoverInfoButton open. */
export const parity: ParityModule = {
  order: 80,
  cases: [
    differenceCase("PopoverInfoButton, open", "popover-info-button/open", (compare) =>
      openedDifferences({
        compare,
        slots: SLOTS,
        oracle: () => renderPopoverInfoButtonOracle(),
        effect: () => mountPopoverInfoButton(),
        ready: () =>
          expect.element(page.getByRole("button", { name: "More information" })).toBeInTheDocument(),
        open: async () => {
          await userEvent.click(page.getByRole("button", { name: "More information" }));
          await settledDialog();
        },
      })
    ),
  ],
  expected: {},
  // PopoverInfoButton is Popover's: its trigger as a Button, the popup's name, the body and the
  // arrow match, and only the two libraries' markers differ.
  recorded: {
    'popover-info-button/open popover-trigger: data-base-ui-click-trigger="" only in React': BASE_UI_TRIGGER,
    'popover-info-button/open popover-trigger: data-dialog-trigger="→popover-content" only in Effect':
      KIT_TRIGGER,
    'popover-info-button/open popover-content: data-base-ui-focusable="" only in React': BASE_UI_FOCUSABLE,
  },
  idReferences: ["data-dialog-trigger"],
  gatedData: BUTTON_GATED_DATA,
};
