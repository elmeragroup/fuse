import { expect } from "vitest";

import { mountTable, TABLE_DEFAULTS } from "../../fixtures/effect/table";
import type { TableFixtureOptions } from "../../fixtures/effect/table";
import { renderTableOracle } from "../../fixtures/react/table";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

const STATES: ReadonlyArray<readonly [string, TableFixtureOptions]> = [
  ["wide", { ...TABLE_DEFAULTS, loading: false }],
  ["compact", { narrow: false, variant: "non-bordered-compact", loading: false }],
];

/**
 * The Table with a selected row and a footer, and the VerticalTable in each variant. Zero differing pixels proves the renderers match, not that either is styled, so each case
 * first holds both sides to the recipe: the selected row takes the muted fill, which a sheet that misses the table classes leaves transparent.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    columnsCase({
      name: `table-${state}`,
      draw: (react, effect, theme) => {
        const oracle = renderTableOracle(options, theme);
        react.append(oracle.host);
        const adapter = mountTable(options, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: '[data-slot="vertical-table-body"]',
      check: (sheet) => {
        for (const row of document.querySelectorAll('[data-slot="table-row"][data-state="selected"]'))
          expect(getComputedStyle(row).backgroundColor, `${sheet}: the selected fill`).not.toBe(
            "rgba(0, 0, 0, 0)"
          );
      },
    })
  ),
};
