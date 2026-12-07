import { expect, vi } from "vitest";

import { mountPendingButton } from "../../fixtures/effect/button";
import { renderPendingButtonOracle } from "../../fixtures/react/button";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

const SLOTS = new Set(["button", "button-pending-indicator"]);

/**
 * A Button's pending state, which the recipe's icon swap and the indicator's icon edge select,
 * wherever a Button is drawn.
 */
export const BUTTON_GATED_DATA = ["data-pending", "data-pending-indicator"];

/** A pending Button, its spinner at the leading edge. */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    differenceCase("Button, pending", "button/pending", async (compare) => {
      const { host: oracle } = renderPendingButtonOracle();
      const { host: effect } = mountPendingButton();
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="button-pending-indicator"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    }),
  ],
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: BUTTON_GATED_DATA,
};
