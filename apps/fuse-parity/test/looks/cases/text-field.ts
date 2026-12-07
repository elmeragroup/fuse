import { expect } from "vitest";

import { mountTextField } from "../../fixtures/effect/form-controls";
import { mountTextFieldFrame } from "../../fixtures/effect/text-field";
import { renderTextFieldOracle } from "../../fixtures/react/form-controls";
import { renderTextFieldFrameOracle, submitTextFieldOracle } from "../../fixtures/react/text-field";
import { FRAME_STATES } from "../../parity/cases/text-field";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";
import { stillFrameSpinner, submitWithoutFocus } from "./number-field";

/**
 * Holds both sides to the variant's documented chrome, so zero differing pixels cannot pass with a
 * sheet that misses the variant's classes: a card's root draws the card's border and its input none,
 * and an inline input hides its border at rest until the field is invalid.
 *
 * @param sheet - The sheet the case runs.
 * @param variant - The case's variant.
 * @param invalid - Whether the case's field is invalid.
 */
const checkVariant = (sheet: string, variant: "card" | "inline" | null, invalid: boolean): void => {
  const inputs = document.querySelectorAll('[data-slot="input"]');
  expect(inputs.length, `${sheet}: one input per side`).toBe(2);
  for (const input of inputs) {
    const root = input.closest('[data-slot="field"]');
    if (root === null) throw new Error("Expected the input's field");
    if (variant === "card") {
      expect(getComputedStyle(root).borderTopWidth, `${sheet}: the card's border`).toBe("1px");
      expect(getComputedStyle(input).borderTopStyle, `${sheet}: the card's input`).toBe("none");
    }
    if (variant === "inline")
      expect(
        getComputedStyle(input).borderTopColor === "rgba(0, 0, 0, 0)",
        `${sheet}: the inline input's border at rest`
      ).toBe(!invalid);
  }
};

/**
 * The Form, Field, Input and Button, invalid, then the TextField in its frame in each state and look
 * of its parity record, the required case after a failed submit.
 */
export const looks: LooksModule = {
  order: 30,
  cases: [
    columnsCase({
      name: "text-field-invalid",
      draw: (react, effect, theme) => {
        const oracle = renderTextFieldOracle({ invalid: true }, theme);
        react.append(oracle.host);
        const fixture = mountTextField({ invalid: true }, effect);
        return async () => {
          oracle.unmount();
          await fixture.stop();
        };
      },
      ready: '[data-slot="field-error"]',
    }),
    // A hidden field draws nothing to compare.
    ...FRAME_STATES.filter(([, options]) => !options.hidden).map(([state, options]) =>
      columnsCase({
        name: `text-field-frame-${state}`,
        draw: (react, effect, theme) => {
          const moving = stillFrameSpinner();
          const oracle = renderTextFieldFrameOracle(options, theme);
          react.append(oracle.host);
          if (options.required) submitWithoutFocus(oracle.host, submitTextFieldOracle);
          const adapter = mountTextFieldFrame(options, effect);
          return async () => {
            oracle.unmount();
            await adapter.stop();
            moving();
          };
        },
        ready: options.required ? '[data-slot="field-error"]' : '[data-slot="input"]',
        check: (sheet) => {
          checkVariant(sheet, options.variant, options.invalid);
        },
      })
    ),
  ],
};
