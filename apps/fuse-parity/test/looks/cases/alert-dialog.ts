import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { mountAlertDialog } from "../../fixtures/effect/dialogs";
import { renderAlertDialogOracle } from "../../fixtures/react/dialogs";
import { pageCase, settled, shootWithFrame } from "../looks-case";
import type { LooksModule } from "../looks-case";
import { stillSpinner } from "./button";

/**
 * The alert dialog, opened from its trigger with focus on Cancel, popup and frame, and the same
 * with its action running: the action pending, its spinner stopped, and Cancel held.
 */
export const looks: LooksModule = {
  order: 60,
  cases: [false, true].map((performing) =>
    pageCase({
      name: performing ? "alert-dialog-performing" : "alert-dialog",
      setup: performing ? stillSpinner : () => () => undefined,
      oracle: (theme) =>
        renderAlertDialogOracle({ variant: "destructive", locale: "en-US", performing }, theme),
      effect: () => mountAlertDialog({ variant: "destructive", locale: "en-US", performing }),
      shoot: async (name, side) => {
        await userEvent.click(page.getByRole("button", { name: "Delete order" }));
        await expect.element(page.getByRole("alertdialog")).toBeInTheDocument();
        await settled();
        return shootWithFrame('[role="alertdialog"]', name, side);
      },
    })
  ),
};
