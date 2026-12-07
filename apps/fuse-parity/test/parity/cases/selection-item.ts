import { expect, vi } from "vitest";

import { mountSelectionItems } from "../../fixtures/effect/selection-item";
import type { SelectionItemFixtureOptions } from "../../fixtures/effect/selection-item";
import { renderSelectionItemsOracle } from "../../fixtures/react/selection-item";
import { differenceCase, forCases, forEachPart, forParts, upTo } from "../parity-module";
import type { ParityModule } from "../parity-module";
import {
  CHECKBOX_BUTTON,
  CHECKBOX_DISABLED,
  CHECKBOX_FILLED,
  CHECKBOX_INDICATOR_HIDDEN,
  CHECKBOX_INDICATOR_KEPT,
  CHECKBOX_INPUT,
  CHECKBOX_WRAPPING_LABEL,
} from "../shared-causes";
import { CHECKBOX_GATED_DATA } from "./checkbox";
import { ITEM_GATED_DATA } from "./item";

/** The rows' parts: the group and its list, each row and its parts, and the checkboxes. */
const SLOTS = new Set([
  "checkbox-group",
  "item-group",
  "checkbox-item",
  "selection-item-control",
  "selection-item-title",
  "selection-item-description",
  "selection-item-sub-sections",
  "item-content",
  "item-actions",
  "item-footer",
  "item-footer-content",
  "checkbox",
  "checkbox-indicator",
]);

const ORIENTATIONS: ReadonlyArray<SelectionItemFixtureOptions["orientation"]> = ["vertical", "horizontal"];

/** Three CheckboxItem rows in a CheckboxItemGroup, stacked and in a line. */
const CONTROL_AT_END =
  "at the end the label points `for` at the control, so a button in its label row does not take its activation; Base UI's label points at its hidden input";

export const parity: ParityModule = {
  order: 1000,
  cases: ORIENTATIONS.map((orientation) =>
    differenceCase(
      `SelectionItem, CheckboxItem rows, ${orientation}`,
      `selection-item/${orientation}`,
      async (compare) => {
        const { host: oracle } = renderSelectionItemsOracle({ orientation });
        const { host: effect } = mountSelectionItems({ orientation });
        await vi.waitFor(() => {
          expect(effect.querySelectorAll('[data-slot="checkbox-item"]')).toHaveLength(3);
        });
        return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
      }
    )
  ),
  expected: {
    ...ORIENTATIONS.flatMap((orientation) => {
      const name = `selection-item/${orientation}`;
      return [
        forParts(`${name} checkbox`, upTo(3), "tag span (React) / button (Effect)", CHECKBOX_BUTTON),
        forEachPart(
          `${name} checkbox`,
          upTo(3),
          (part) => `aria-labelledby="→checkbox-item #${String(part)} > label" only in React`,
          CHECKBOX_WRAPPING_LABEL
        ),
        forParts(`${name} checkbox`, [2], 'aria-disabled="true" only in React', CHECKBOX_DISABLED),
        forParts(
          `${name} checkbox-indicator`,
          [1],
          'aria-hidden="true" only in Effect',
          CHECKBOX_INDICATOR_HIDDEN
        ),
        forCases([name], "checkbox-indicator: 1 in React, 3 in Effect", CHECKBOX_INDICATOR_KEPT),
      ];
    }).reduce((all, entries) => ({ ...all, ...entries }), {}),
  },
  recorded: {
    ...ORIENTATIONS.flatMap((orientation) => {
      const name = `selection-item/${orientation}`;
      return [
        forParts(`${name} checkbox`, upTo(3), 'data-filled="" only in React', CHECKBOX_FILLED),
        forParts(`${name} checkbox-item`, upTo(3), 'data-filled="" only in React', CHECKBOX_FILLED),
        forParts(`${name} checkbox-item > label`, upTo(3), 'data-filled="" only in React', CHECKBOX_FILLED),
        forEachPart(
          `${name} checkbox-item > label`,
          upTo(2),
          (part) => `for="→selection-item-control #${String(part)} > input" only in React`,
          CHECKBOX_WRAPPING_LABEL
        ),
        forParts(
          `${name} checkbox-item > label`,
          [3],
          'for="→selection-item-control #3 > input" (React) / "→checkbox #3" (Effect)',
          CONTROL_AT_END
        ),
        forParts(`${name} checkbox-indicator`, [1], 'data-filled="" only in React', CHECKBOX_FILLED),
        forCases([name], 'checkbox-group: data-filled="" only in React', CHECKBOX_FILLED),
        forCases([name], "checkbox > input: 0 in React, 1 in Effect", CHECKBOX_INPUT),
        forCases([name], "selection-item-control > input: 3 in React, 0 in Effect", CHECKBOX_INPUT),
      ];
    }).reduce((all, entries) => ({ ...all, ...entries }), {}),
  },
  idReferences: [],
  gatedData: ["data-selection-item", "data-selection-item-band", ...ITEM_GATED_DATA, ...CHECKBOX_GATED_DATA],
};
