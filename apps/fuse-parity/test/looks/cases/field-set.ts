import { expect } from "vitest";

import { FIELD_SET_DEFAULTS, mountFieldSet } from "../../fixtures/effect/field-set";
import type { FieldSetFixtureOptions } from "../../fixtures/effect/field-set";
import { renderFieldSetOracle } from "../../fixtures/react/field-set";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

const CASES: ReadonlyArray<readonly [string, FieldSetFixtureOptions, string]> = [
  ["field-set-wide", FIELD_SET_DEFAULTS, "row"],
  ["field-set-narrow", { ...FIELD_SET_DEFAULTS, width: 320 }, "column"],
];

/**
 * The FieldSet with its 16px legend and description over a FieldGroup, whose responsive field is a
 * row in the wide group and a column in the narrow one. Zero differing pixels proves the renderers
 * match, not that either is styled, so each case first holds both legends to the recipe's 16px
 * title and the responsive field to its direction: a sheet that misses the group's container
 * query leaves the field a column.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: CASES.map(([name, options, direction]) =>
    columnsCase({
      name,
      draw: (react, effect, theme) => {
        const oracle = renderFieldSetOracle(options, theme);
        react.append(oracle.host);
        const adapter = mountFieldSet(options, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: '[data-slot="field-group"]',
      subject: '[data-slot="field-set"]',
      check: (sheet) => {
        for (const legend of document.querySelectorAll('[data-slot="field-legend"][data-variant="legend"]')) {
          expect(getComputedStyle(legend).fontSize, `${sheet}: the legend's title size`).toBe("16px");
        }
        for (const field of document.querySelectorAll('[data-slot="field"][data-orientation="responsive"]')) {
          expect(getComputedStyle(field).flexDirection, `${sheet}: the responsive field`).toBe(direction);
        }
      },
    })
  ),
};
