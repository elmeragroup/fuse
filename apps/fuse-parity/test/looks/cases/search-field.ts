import { expect } from "vitest";

import { mountSearchField, SEARCH_FIELD_DEFAULTS } from "../../fixtures/effect/search-field";
import type { SearchFieldFixtureOptions } from "../../fixtures/effect/search-field";
import { renderSearchFieldOracle, submitSearchFieldOracle } from "../../fixtures/react/search-field";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";
import { submitWithoutFocus } from "./number-field";

const STATES: ReadonlyArray<readonly [string, SearchFieldFixtureOptions]> = [
  ["default", { ...SEARCH_FIELD_DEFAULTS, description: "By meter number." }],
  ["empty", { ...SEARCH_FIELD_DEFAULTS, value: "" }],
  ["sm", { ...SEARCH_FIELD_DEFAULTS, size: "sm" }],
  ["read-only", { ...SEARCH_FIELD_DEFAULTS, readOnly: true }],
  ["disabled", { ...SEARCH_FIELD_DEFAULTS, disabled: true }],
  ["invalid", { ...SEARCH_FIELD_DEFAULTS, invalid: true, error: "No meter matches." }],
  [
    "required",
    { ...SEARCH_FIELD_DEFAULTS, value: "", required: true, invalid: true, requiredMessage: "Enter a meter." },
  ],
];

/**
 * The SearchField in its frame: holding text with a description, empty, at the sm size, read-only,
 * disabled, invalid, and required and empty after a failed submit. Zero differing pixels proves the
 * renderers match, not that either is styled, so each case first holds both sides' clear buttons
 * to the 24px floor and hides them while the field is empty: a sheet that misses the frame's
 * `group/field` or the empty mark shows the button there.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    columnsCase({
      name: `search-field-${state}`,
      draw: (react, effect, theme) => {
        const oracle = renderSearchFieldOracle(options, theme);
        react.append(oracle.host);
        if (options.required) submitWithoutFocus(oracle.host, submitSearchFieldOracle);
        const adapter = mountSearchField(options, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: options.required ? '[data-slot="field-error"]' : '[data-slot="input-group-control"]',
      check: (sheet) => {
        const clears = document.querySelectorAll('[data-slot="input-group"] button');
        expect(clears.length, `${sheet}: one clear button per side`).toBe(2);
        for (const clear of clears) {
          expect(
            clear.getBoundingClientRect().height,
            `${sheet}: the clear button's target`
          ).toBeGreaterThanOrEqual(24);
          expect(getComputedStyle(clear).visibility, `${sheet}: the clear button while empty`).toBe(
            options.value === "" ? "hidden" : "visible"
          );
        }
      },
    })
  ),
};
