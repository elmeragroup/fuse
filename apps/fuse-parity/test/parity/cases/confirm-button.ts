import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { mountConfirmButton } from "../../fixtures/effect/confirm-button";
import { renderConfirmButtonOracle } from "../../fixtures/react/confirm-button";
import { differenceCase, openedDifferences } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { BUTTON_GATED_DATA } from "./button";

const SLOTS = new Set(["button"]);

/** A destructive ConfirmButton armed by a press. */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    differenceCase("ConfirmButton, armed", "confirm-button/armed", (compare) =>
      openedDifferences({
        compare,
        slots: SLOTS,
        oracle: renderConfirmButtonOracle,
        effect: mountConfirmButton,
        ready: () => expect.element(page.getByRole("button", { name: "Delete" })).toBeInTheDocument(),
        open: async () => {
          await userEvent.click(page.getByRole("button", { name: "Delete" }));
          await expect
            .element(page.getByRole("button", { name: "Confirm delete" }))
            .toHaveAttribute("data-armed", "true");
        },
      })
    ),
  ],
  expected: {},
  recorded: {},
  idReferences: [],
  // The confirm recipe's armed fill selects `data-armed`, and the button recipe the pending state.
  gatedData: ["data-armed", ...BUTTON_GATED_DATA],
};
