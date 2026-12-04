import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { mountDialog } from "../../fixtures/effect/dialogs";
import { renderDialogOracle } from "../../fixtures/react/dialogs";
import { pageCase, settled, shootWithFrame } from "../looks-case";
import type { LooksModule } from "../looks-case";

const OPTIONS = { open: false, locale: "en-US", closeLabel: null, popupClass: null } as const;

/** The Dialog opened from its trigger, popup and frame, so the scrim, its blur and the popup's place are compared too. */
export const looks: LooksModule = {
  order: 50,
  cases: [
    pageCase({
      name: "dialog",
      oracle: (theme) => renderDialogOracle(OPTIONS, theme),
      effect: () => mountDialog(OPTIONS),
      shoot: async (name, side) => {
        await userEvent.click(page.getByRole("button", { name: "Open terms" }));
        await expect.element(page.getByRole("dialog")).toBeInTheDocument();
        await settled();
        return shootWithFrame('[role="dialog"]', name, side);
      },
    }),
  ],
};
