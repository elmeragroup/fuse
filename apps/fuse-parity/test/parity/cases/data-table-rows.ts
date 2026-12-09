import { expect, vi } from "vitest";

import { mountDataTableRows } from "../../fixtures/effect/data-table-rows";
import type { DataTableRowsFixtureOptions } from "../../fixtures/effect/data-table-rows";
import { renderDataTableRowsOracle } from "../../fixtures/react/data-table-rows";
import { differenceCase, forParts, upTo } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { CHECKBOX_BUTTON, CHECKBOX_INDICATOR_KEPT } from "../shared-causes";

const TABLE_SLOTS = new Set([
  "table-container",
  "table-viewport",
  "table-focus-indicator",
  "table",
  "data-table-header",
  "data-table-body",
  "table-row",
  "table-head",
  "table-cell",
  "data-table-row",
  "data-table-text",
  "data-table-number",
  "data-table-currency",
  "data-table-select-all",
  "data-table-select-row",
  "checkbox-indicator",
  "data-table-column-toggle",
  "data-table-row-actions",
  "data-table-actions-header",
]);

/** Each demo, and the slot that shows once its side has drawn. */
const DEMOS: ReadonlyArray<readonly [DataTableRowsFixtureOptions["demo"], string]> = [
  ["row-selection", "data-table-select-row"],
  ["column-visibility", "data-table-column-toggle"],
  ["row-press", "data-table-row"],
  ["row-actions", "data-table-row-actions"],
  ["cell-overrides", "data-table-number"],
  ["plain-parts", "data-table-currency"],
];

/** The DataTable's slice-two demos: selection, visibility, row press, row actions, overrides and plain parts. */
export const parity: ParityModule = {
  order: 1001,
  cases: DEMOS.map(([demo, ready]) =>
    differenceCase(`DataTable ${demo}`, `data-table/${demo}`, async (compare) => {
      const { host: oracle } = renderDataTableRowsOracle({ demo });
      const { host: effect } = mountDataTableRows({ demo });
      await vi.waitFor(() => {
        expect(effect.querySelector(`[data-slot="${ready}"]`)).not.toBeNull();
        expect(oracle.querySelector(`[data-slot="${ready}"]`)).not.toBeNull();
      });
      return compare.differences(
        compare.describe([oracle], TABLE_SLOTS),
        compare.describe([effect], TABLE_SLOTS)
      );
    })
  ),
  expected: {
    "data-table/row-selection data-table-select-all: tag span (React) / button (Effect)": CHECKBOX_BUTTON,
    ...forParts(
      "data-table/row-selection data-table-select-row",
      upTo(3),
      "tag span (React) / button (Effect)",
      CHECKBOX_BUTTON
    ),
    // Nothing is selected, so React Fuse draws no indicator in the four boxes, and the kit keeps one each.
    "data-table/row-selection checkbox-indicator: 0 in React, 4 in Effect": CHECKBOX_INDICATOR_KEPT,
  },
  recorded: {},
  idReferences: [],
  gatedData: [],
};
