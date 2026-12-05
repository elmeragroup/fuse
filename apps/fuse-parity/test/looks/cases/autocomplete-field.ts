import { expect } from "vitest";

import {
  AUTOCOMPLETE_FIELD_DEFAULTS,
  mountAutocompleteField,
} from "../../fixtures/effect/autocomplete-field";
import type { AutocompleteFieldFixtureOptions } from "../../fixtures/effect/autocomplete-field";
import {
  renderAutocompleteFieldOracle,
  submitAutocompleteFieldOracle,
} from "../../fixtures/react/autocomplete-field";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";
import { submitWithoutFocus } from "./number-field";

const STATES: ReadonlyArray<readonly [string, AutocompleteFieldFixtureOptions]> = [
  ["default", { ...AUTOCOMPLETE_FIELD_DEFAULTS, description: "Any fruit will do.", status: "1 fruit" }],
  ["empty", { ...AUTOCOMPLETE_FIELD_DEFAULTS, value: "" }],
  ["buttons", { ...AUTOCOMPLETE_FIELD_DEFAULTS, showTrigger: true, showClear: true }],
  ["read-only", { ...AUTOCOMPLETE_FIELD_DEFAULTS, readOnly: true }],
  ["invalid", { ...AUTOCOMPLETE_FIELD_DEFAULTS, invalid: true, error: "Pick a fruit.", showTrigger: true }],
  ["disabled", { ...AUTOCOMPLETE_FIELD_DEFAULTS, disabled: true, showTrigger: true }],
  [
    "required",
    {
      ...AUTOCOMPLETE_FIELD_DEFAULTS,
      value: "",
      required: true,
      invalid: true,
      requiredMessage: "Type a fruit first.",
    },
  ],
];

/**
 * The AutocompleteField in its frame, closed: at rest with a description and a status, empty with its
 * placeholder, with its caret and clear button, read-only, invalid, disabled, and required and empty after a failed submit.
 * Zero differing pixels proves the renderers match, not that either is styled, so each case first
 * holds both sides' field boxes to the field's full width and checks that the box draws its border:
 * a sheet that misses InputGroup's recipe fails there.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    columnsCase({
      name: `autocomplete-field-${state}`,
      draw: (react, effect, theme) => {
        const oracle = renderAutocompleteFieldOracle(options, theme);
        react.append(oracle.host);
        if (options.required) submitWithoutFocus(oracle.host, submitAutocompleteFieldOracle);
        const adapter = mountAutocompleteField(options, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: options.required ? '[data-slot="field-error"]' : '[data-slot="input-group"]',
      check: (sheet) => {
        const fields = document.querySelectorAll('[data-slot="field"]');
        expect(fields.length, `${sheet}: one field per side`).toBe(2);
        for (const field of fields) {
          const box = field.querySelector<HTMLElement>('[data-slot="input-group"]');
          expect(box, `${sheet}: the field's field box`).not.toBeNull();
          expect(box?.getBoundingClientRect().width, `${sheet}: the field box fills the field`).toBe(
            field.getBoundingClientRect().width
          );
          expect(
            box === null ? "" : getComputedStyle(box).borderTopWidth,
            `${sheet}: the field box's border`
          ).toBe("1px");
        }
      },
    })
  ),
};
