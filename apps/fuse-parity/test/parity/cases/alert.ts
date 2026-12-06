import { expect, vi } from "vitest";

import { mountAlerts } from "../../fixtures/effect/alert";
import { renderAlertsOracle } from "../../fixtures/react/alert";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { BUTTON_GATED_DATA } from "./button";
import { ITEM_GATED_DATA } from "./item";

const SLOTS = new Set([
  "item",
  "item-media",
  "item-content",
  "item-title",
  "item-description",
  "item-actions",
  "alert-icon",
  "button",
]);

/** A warning Alert with a description and an action, and a title-only Alert in each other status. */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    differenceCase("Alert, every status, with an action", "alert/statuses", async (compare) => {
      const { host: oracle } = renderAlertsOracle();
      const { host: effect } = mountAlerts();
      await vi.waitFor(() => {
        expect(effect.querySelectorAll("[data-alert]")).toHaveLength(5);
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    }),
  ],
  expected: {},
  recorded: {},
  idReferences: [],
  // Core's density roles select the alert's Item parts under it. Its Item and Button parts gate
  // what their own recipes select.
  gatedData: ["data-alert", ...ITEM_GATED_DATA, ...BUTTON_GATED_DATA],
};
