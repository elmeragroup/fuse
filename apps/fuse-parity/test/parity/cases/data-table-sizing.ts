import { expect, vi } from "vitest";

import { mountDataTableSizing } from "../../fixtures/effect/data-table-sizing";
import type { DataTableSizingFixtureOptions } from "../../fixtures/effect/data-table-sizing";
import { renderDataTableSizingOracle } from "../../fixtures/react/data-table-sizing";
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
  "data-table-head-content",
  "data-table-head-label",
  "data-table-resize-handle",
  "data-table-sort-button",
  "data-table-select-all",
  "data-table-select-row",
  "checkbox-indicator",
]);

/** Each demo, and the slot that shows once its side has drawn. */
const DEMOS: ReadonlyArray<DataTableSizingFixtureOptions["demo"]> = [
  "column-resizing",
  "proportional-widths",
];

/** The DataTable's slice-three demos: Column resizing and Proportional widths. */
export const parity: ParityModule = {
  order: 1002,
  cases: DEMOS.map((demo) =>
    differenceCase(`DataTable ${demo}`, `data-table/${demo}`, async (compare) => {
      const { host: oracle } = renderDataTableSizingOracle({ demo });
      const { host: effect } = mountDataTableSizing({ demo });
      // React Fuse names a header cell after its handle mounts, so both sides wait for that name.
      await vi.waitFor(() => {
        for (const side of [effect, oracle]) {
          expect(side.querySelector('[data-slot="data-table-resize-handle"]')).not.toBeNull();
          expect(side.querySelector('th[aria-label="Subject"]')).not.toBeNull();
        }
      });
      return compare.differences(
        compare.describe([oracle], TABLE_SLOTS),
        compare.describe([effect], TABLE_SLOTS)
      );
    })
  ),
  expected: {
    "data-table/column-resizing data-table-select-all: tag span (React) / button (Effect)": CHECKBOX_BUTTON,
    ...forParts(
      "data-table/column-resizing data-table-select-row",
      upTo(3),
      "tag span (React) / button (Effect)",
      CHECKBOX_BUTTON
    ),
    // Nothing is selected, so React Fuse draws no indicator in the four boxes, and the kit keeps one each.
    "data-table/column-resizing checkbox-indicator: 0 in React, 4 in Effect": CHECKBOX_INDICATOR_KEPT,
  },
  recorded: {},
  idReferences: [],
  gatedData: ["data-column-id", "data-resizing"],
};
