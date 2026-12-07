import { expect } from "vitest";

import { COMBOBOX_FIELD_DEFAULTS, mountComboboxField } from "../../fixtures/effect/combobox-field";
import type { ComboboxFieldFixtureOptions } from "../../fixtures/effect/combobox-field";
import { renderComboboxFieldOracle, submitComboboxFieldOracle } from "../../fixtures/react/combobox-field";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";
import { submitWithoutFocus } from "./number-field";

const STATES: ReadonlyArray<readonly [string, ComboboxFieldFixtureOptions]> = [
  ["default", { ...COMBOBOX_FIELD_DEFAULTS, description: "Pick one fruit." }],
  ["empty", { ...COMBOBOX_FIELD_DEFAULTS, value: null }],
  ["clear", { ...COMBOBOX_FIELD_DEFAULTS, showClear: true }],
  ["read-only", { ...COMBOBOX_FIELD_DEFAULTS, readOnly: true }],
  ["invalid", { ...COMBOBOX_FIELD_DEFAULTS, invalid: true, error: "Pick a fruit." }],
  ["disabled", { ...COMBOBOX_FIELD_DEFAULTS, disabled: true }],
  [
    "required",
    {
      ...COMBOBOX_FIELD_DEFAULTS,
      value: null,
      required: true,
      invalid: true,
      requiredMessage: "Choose a fruit first.",
    },
  ],
];

/**
 * The ComboboxField in its frame, closed: at rest with a description, empty with its placeholder,
 * with its clear button, read-only, invalid, disabled, and required and empty after a failed submit.
 * Zero differing pixels proves the renderers match, not that either is styled, so each case first
 * holds both sides' field boxes to the field's full width and checks that the box draws its border:
 * a sheet that misses InputGroup's recipe fails there.
 *
 * The field box reads its input's states through the kit's form span, whose rules only
 * fuse-effect's sheet has, and the standalone path shoots the Effect UI side under that sheet.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    columnsCase({
      name: `combobox-field-${state}`,
      draw: (react, effect, theme) => {
        const oracle = renderComboboxFieldOracle(options, theme);
        react.append(oracle.host);
        if (options.required) submitWithoutFocus(oracle.host, submitComboboxFieldOracle);
        const adapter = mountComboboxField(options, effect);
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
