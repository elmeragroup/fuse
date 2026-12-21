import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { mountDialog } from "../../fixtures/effect/dialogs";
import { renderDialogOracle } from "../../fixtures/react/dialogs";
import { pageCase, settled, shootWithFrame } from "../looks-case";
import type { LooksModule } from "../looks-case";

const OPTIONS = { open: false, locale: "en-US", closeLabel: null, popupClass: null } as const;

/**
 * The Dialog opened from its trigger, popup and frame, so the scrim, its blur and the popup's place
 * are compared too, and the same with a footer that holds a close part and the footer close button,
 * so the footer's layout and the outline button are compared.
 */
export const looks: LooksModule = {
  order: 50,
  cases: [false, true].map((footer) => {
    const options = { ...OPTIONS, footer };
    return pageCase({
      name: footer ? "dialog-footer" : "dialog",
      oracle: (theme) => renderDialogOracle(options, theme),
      effect: () => mountDialog(options),
      shoot: async (name, side) => {
        await userEvent.click(page.getByRole("button", { name: "Open terms" }));
        await expect.element(page.getByRole("dialog")).toBeInTheDocument();
        await settled();
        return shootWithFrame('[role="dialog"]', name, side);
      },
    });
  }),
};
