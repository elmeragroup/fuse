import { expect } from "vitest";

import { mountTextareaField } from "../../fixtures/effect/textarea-field";
import { renderTextareaFieldOracle, submitTextareaFieldOracle } from "../../fixtures/react/textarea-field";
import { STATES } from "../../parity/cases/textarea-field";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";
import { submitWithoutFocus } from "./number-field";

/**
 * The TextareaField in its frame in each state of its parity record, the counter included and the
 * required case after a failed submit. Zero differing pixels proves the renderers match, not that
 * either is styled, so each case first holds both textareas to the recipe's 64px floor.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    columnsCase({
      name: `textarea-field-${state}`,
      draw: (react, effect, theme) => {
        const oracle = renderTextareaFieldOracle(options, theme);
        react.append(oracle.host);
        if (options.required) submitWithoutFocus(oracle.host, submitTextareaFieldOracle);
        const adapter = mountTextareaField(options, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: options.required ? '[data-slot="field-error"]' : '[data-slot="field-label"]',
      check: (sheet) => {
        const areas = document.querySelectorAll("textarea");
        expect(areas.length, `${sheet}: one textarea per side`).toBe(2);
        for (const area of areas) {
          expect(
            area.getBoundingClientRect().height,
            `${sheet}: the textarea's floor`
          ).toBeGreaterThanOrEqual(64);
        }
      },
    })
  ),
};
