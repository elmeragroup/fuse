import { expect, vi } from "vitest";

import { mountCards } from "../../fixtures/effect/card";
import { renderCardsOracle } from "../../fixtures/react/card";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

const SLOTS = new Set([
  "card",
  "card-header",
  "card-tag",
  "card-title",
  "card-description",
  "card-action",
  "card-content",
  "card-footer",
  "card-section",
  "card-section-button",
  "card-section-media",
]);

/** The Card attributes that the recipes and the density roles select, wherever Card parts are drawn. */
export const CARD_GATED_DATA = ["data-direction", "data-size"];

/** A vertical card with every header part, a large card of sections, and a horizontal card. */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    differenceCase("Card, vertical, sections and horizontal", "card/all", async (compare) => {
      const { host: oracle } = renderCardsOracle();
      const { host: effect } = mountCards();
      await vi.waitFor(() => {
        expect(effect.querySelectorAll('[data-slot="card"]')).toHaveLength(3);
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    }),
  ],
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: CARD_GATED_DATA,
};
