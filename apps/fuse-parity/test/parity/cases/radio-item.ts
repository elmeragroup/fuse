import { expect, vi } from "vitest";

import { mountRadioItems } from "../../fixtures/effect/radio-item";
import type { RadioItemFixtureOptions } from "../../fixtures/effect/radio-item";
import { renderRadioItemsOracle } from "../../fixtures/react/radio-item";
import { differenceCase, forCases, forEachPart, forParts, upTo } from "../parity-module";
import type { ParityModule } from "../parity-module";
import {
  RADIO_BUTTON,
  RADIO_DISABLED,
  RADIO_FILLED,
  RADIO_INDICATOR_HIDDEN,
  RADIO_WRAPPING_LABEL,
} from "../shared-causes";
import { ITEM_GATED_DATA } from "./item";

/** The rows' parts: the group and its list, each row and its parts, and the radios. */
const SLOTS = new Set([
  "radio-group",
  "item-group",
  "radio-item",
  "selection-item-control",
  "selection-item-title",
  "selection-item-description",
  "selection-item-sub-sections",
  "item-content",
  "item-actions",
  "item-footer",
  "item-footer-content",
  "radio-group-item",
  "radio-group-indicator",
]);

const ORIENTATIONS: ReadonlyArray<RadioItemFixtureOptions["orientation"]> = ["vertical", "horizontal"];

/** Three RadioItem rows in a RadioItemGroup, stacked and in a line. */
const CONTROL_AT_END =
  "at the end the label points `for` at the control, so a button in its label row does not take its activation; Base UI's label points at its hidden input";

export const parity: ParityModule = {
  order: 1000,
  cases: ORIENTATIONS.map((orientation) =>
    differenceCase(`RadioItem rows, ${orientation}`, `radio-item/${orientation}`, async (compare) => {
      const { host: oracle } = renderRadioItemsOracle({ orientation });
      const { host: effect } = mountRadioItems({ orientation });
      await vi.waitFor(() => {
        expect(effect.querySelectorAll('[data-slot="radio-item"]')).toHaveLength(3);
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {
    ...ORIENTATIONS.flatMap((orientation) => {
      const name = `radio-item/${orientation}`;
      return [
        forParts(`${name} radio-group-item`, upTo(3), "tag span (React) / button (Effect)", RADIO_BUTTON),
        forEachPart(
          `${name} radio-group-item`,
          upTo(3),
          (part) => `aria-labelledby="→radio-item #${String(part)} > label" only in React`,
          RADIO_WRAPPING_LABEL
        ),
        forParts(`${name} radio-group-item`, [2], 'aria-disabled="true" only in React', RADIO_DISABLED),
        forCases([name], 'radio-group-indicator: aria-hidden="true" only in Effect', RADIO_INDICATOR_HIDDEN),
      ];
    }).reduce((all, entries) => ({ ...all, ...entries }), {}),
  },
  recorded: {
    ...ORIENTATIONS.flatMap((orientation) => {
      const name = `radio-item/${orientation}`;
      return [
        forParts(`${name} radio-group-item`, upTo(3), 'data-filled="" only in React', RADIO_FILLED),
        forParts(`${name} radio-item`, upTo(3), 'data-filled="" only in React', RADIO_FILLED),
        forParts(`${name} radio-item > label`, upTo(3), 'data-filled="" only in React', RADIO_FILLED),
        forParts(
          `${name} radio-item > label`,
          [3],
          'for="→selection-item-control #3 > input" (React) / "→radio-group-item #3" (Effect)',
          CONTROL_AT_END
        ),
        forEachPart(
          `${name} radio-item > label`,
          upTo(2),
          (part) => `for="→selection-item-control #${String(part)} > input" only in React`,
          "Base UI's Field label points at the radio's hidden input; the kit's radio is a button inside the label, which the label activates without for"
        ),
        forCases([name], 'radio-group: data-filled="" only in React', RADIO_FILLED),
        forCases([name], 'radio-group-indicator: data-filled="" only in React', RADIO_FILLED),
        forParts(
          `${name} radio-group-item`,
          [1],
          'data-composite-item-active="" only in React',
          "Base UI's own marker for its composite's active item"
        ),
        forCases(
          [name],
          "radio-group > input: 0 in React, 1 in Effect",
          "the kit keeps the picked value in one hidden input in the radiogroup, only while a value submits; Base UI's inputs sit beside each radio"
        ),
        forCases(
          [name],
          "selection-item-control > input: 3 in React, 0 in Effect",
          "Base UI draws a hidden radio input beside each radio; the kit keeps the group's value in one hidden input in the radiogroup"
        ),
      ];
    }).reduce((all, entries) => ({ ...all, ...entries }), {}),
  },
  idReferences: [],
  gatedData: ["data-direction", "data-selection-item", "data-selection-item-band", ...ITEM_GATED_DATA],
};
