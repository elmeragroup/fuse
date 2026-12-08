import { expect, vi } from "vitest";

import { mountDataTable } from "../../fixtures/effect/data-table";
import type { DataTableFixtureOptions } from "../../fixtures/effect/data-table";
import { mountDataTableFilter } from "../../fixtures/effect/data-table-filter";
import type { Demo } from "../../fixtures/effect/data-table-filter";
import { renderDataTableOracle } from "../../fixtures/react/data-table";
import { renderDataTableFilterOracle } from "../../fixtures/react/data-table-filter";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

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
  "data-table-skeleton-row",
  "data-table-empty-row",
  "skeleton",
  "data-table-sort-button",
  "data-table-text",
  "data-table-number",
  "data-table-currency",
  "data-table-date",
  "data-table-date-time",
  "data-table-pagination",
  "field",
  "field-label",
  "select-trigger",
  "select-value",
  "data-table-page-status",
  "data-table-page-controls",
  "button",
]);

const FILTER_SLOTS = new Set([
  "data-table-filter-bar",
  "data-table-filter-bar-row",
  "data-table-filter-trigger",
  "data-table-filter-chips",
  "data-table-filter-chip",
  "data-table-filter-subject",
  "data-table-filter-operator",
  "data-table-filter-value",
  "data-table-filter-remove",
  "data-table-filter-clear",
]);

/** Each demo's toolbar buttons beside the Trigger, which Base UI marks enabled. */
const FILTER_BUTTONS = {
  default: [],
  server: [],
  high: ["clear", "operator", "remove", "value"],
  toggle: ["clear", "remove"],
  composed: ["clear", "remove", "value"],
  footer: [],
  calendar: [],
} satisfies Readonly<Record<Demo, ReadonlyArray<string>>>;

/** Each DataTableFilter demo, by its docs title. */
const FILTER_DEMOS: ReadonlyArray<readonly [Demo, string]> = [
  ["default", "default"],
  ["server", "server facets"],
  ["high", "3000 options"],
  ["toggle", "toggle"],
  ["composed", "composed bar"],
  ["footer", "values footer"],
  ["calendar", "date editor"],
];

/** Base UI's `aria-disabled="false"` on an enabled button that stays focusable when disabled. */
const ENABLED_BUTTON =
  'Base UI writes aria-disabled="false" on an enabled button that stays focusable when disabled; the kit\'s button writes aria-disabled only while disabled and focusable';

/** The rows-per-page label, the kit Select's own label part. */
const OWN_LABEL =
  "the kit's select label is a <div> that names the trigger through its aria-labelledby, as the kit's Select documents for a field; React Fuse's Field.Label is a <label for> the trigger, as DataTable's record says";

/** Each demo, and the slot that shows once its side has drawn. */
const DEMOS: ReadonlyArray<readonly [DataTableFixtureOptions["demo"], string]> = [
  ["default", "data-table-row"],
  ["sorting", "data-table-sort-button"],
  ["pagination", "data-table-page-status"],
  ["server", "data-table-page-status"],
  ["loading", "data-table-skeleton-row"],
  ["empty", "data-table-empty-row"],
];

/** The DataTable's slice-one demos, and the DataTableFilter's Toggle demo narrowed to its toggle. */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    ...DEMOS.map(([demo, ready]) =>
      differenceCase(`DataTable ${demo}`, `data-table/${demo}`, async (compare) => {
        const { host: oracle } = renderDataTableOracle({ demo });
        const { host: effect } = mountDataTable({ demo });
        await vi.waitFor(() => {
          expect(effect.querySelector(`[data-slot="${ready}"]`)).not.toBeNull();
        });
        return compare.differences(
          compare.describe([oracle], TABLE_SLOTS),
          compare.describe([effect], TABLE_SLOTS)
        );
      })
    ),
    ...FILTER_DEMOS.map(([demo, title]) =>
      differenceCase(`DataTableFilter ${title}`, `data-table-filter/${demo}`, async (compare) => {
        const { host: oracle } = renderDataTableFilterOracle(demo);
        const { host: effect } = mountDataTableFilter(demo);
        await vi.waitFor(() => {
          expect(oracle.querySelector('[data-slot="data-table-filter-trigger"]')).not.toBeNull();
          expect(effect.querySelector('[data-slot="data-table-filter-trigger"]')).not.toBeNull();
        });
        return compare.differences(
          compare.describe([oracle], FILTER_SLOTS),
          compare.describe([effect], FILTER_SLOTS)
        );
      })
    ),
  ],
  expected: {
    ...Object.fromEntries(
      FILTER_DEMOS.flatMap(([demo]) =>
        ["trigger", ...FILTER_BUTTONS[demo]].map((part) => [
          `data-table-filter/${demo} data-table-filter-${part}: aria-disabled="false" only in React`,
          ENABLED_BUTTON,
        ])
      )
    ),
    'data-table/pagination button #3: aria-disabled="false" only in React': ENABLED_BUTTON,
    'data-table/pagination button #4: aria-disabled="false" only in React': ENABLED_BUTTON,
    "data-table/pagination field-label: tag label (React) / div (Effect)": OWN_LABEL,
    'data-table/server button #3: aria-disabled="false" only in React': ENABLED_BUTTON,
    "data-table/server field-label: tag label (React) / div (Effect)": OWN_LABEL,
  },
  recorded: {},
  idReferences: [],
  gatedData: [],
};
