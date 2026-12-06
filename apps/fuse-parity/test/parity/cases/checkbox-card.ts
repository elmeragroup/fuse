import { expect, vi } from "vitest";

import { mountCheckboxCards } from "../../fixtures/effect/checkbox-card";
import { renderCheckboxCardsOracle } from "../../fixtures/react/checkbox-card";
import { differenceCase, forEachPart, forParts, upTo } from "../parity-module";
import type { ParityModule } from "../parity-module";
import {
  CHECKBOX_BUTTON,
  CHECKBOX_FILLED,
  CHECKBOX_INPUT,
  CHECKBOX_INPUT_HIDDEN,
  CHECKBOX_WRAPPING_LABEL,
} from "../shared-causes";
import { CARD_GATED_DATA } from "./card";
import { CHECKBOX_GATED_DATA } from "./checkbox";

/** The parts of a CheckboxCard in a group: the group, Card's parts and the badges. The checkbox has no slot. */
const SLOTS = new Set(["checkbox-group", "card", "card-content", "badge"]);

const LABEL = "checkbox-card/group card-content > label";

/** Three CheckboxCards in a CheckboxGroup: tagged with a link, muted, and disabled. */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    differenceCase("CheckboxCard, three in a group", "checkbox-card/group", async (compare) => {
      const { host: oracle } = renderCheckboxCardsOracle();
      const { host: effect } = mountCheckboxCards();
      await vi.waitFor(() => {
        expect(effect.querySelectorAll('[data-slot="card"]')).toHaveLength(3);
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    }),
  ],
  expected: {},
  recorded: {
    "checkbox-card/group card-content > button: 0 in React, 3 in Effect": CHECKBOX_BUTTON,
    "checkbox-card/group card-content > span: 3 in React, 0 in Effect": CHECKBOX_BUTTON,
    "checkbox-card/group card-content > input: 3 in React, 1 in Effect": CHECKBOX_INPUT,
    'checkbox-card/group card-content > input #1: aria-hidden="true" only in React': CHECKBOX_INPUT_HIDDEN,
    ...forEachPart(
      LABEL,
      upTo(3),
      (part) => `for="→card-content #${String(part)} > input" only in React`,
      CHECKBOX_WRAPPING_LABEL
    ),
    ...forParts(LABEL, upTo(3), 'data-filled="" only in React', CHECKBOX_FILLED),
    ...forParts(
      "checkbox-card/group checkbox-group > div",
      upTo(3),
      'data-filled="" only in React',
      CHECKBOX_FILLED
    ),
    'checkbox-card/group checkbox-group: data-filled="" only in React': CHECKBOX_FILLED,
  },
  idReferences: [],
  gatedData: [...CARD_GATED_DATA, ...CHECKBOX_GATED_DATA],
};
