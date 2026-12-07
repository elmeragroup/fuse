import { expect, vi } from "vitest";

import { mountTable, TABLE_DEFAULTS } from "../../fixtures/effect/table";
import type { TableFixtureOptions } from "../../fixtures/effect/table";
import { renderTableOracle } from "../../fixtures/react/table";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { SKELETON_GATED_DATA } from "./skeleton";

const SLOTS = new Set([
  "table-container",
  "table-viewport",
  "table-focus-indicator",
  "table",
  "table-header",
  "table-body",
  "table-footer",
  "table-row",
  "table-head",
  "table-cell",
  "table-caption",
  "vertical-table-root",
  "vertical-table-header",
  "vertical-table",
  "vertical-table-body",
  "skeleton",
]);

/** Each state, and whether its table overflows its box, so each viewport becomes a tab stop. */
const STATES: ReadonlyArray<readonly [string, TableFixtureOptions, boolean]> = [
  ["wide", TABLE_DEFAULTS, false],
  ["narrow", { narrow: true, variant: "non-bordered-compact", loading: true }, true],
];

/** The role of the first viewport in `host`, which each renderer writes once it has measured. */
const stopRole = (host: Element): string | null =>
  host.querySelector('[data-slot="table-viewport"]')?.getAttribute("role") ?? null;

/** Two animation frames, after which a renderer's first measurement has landed. */
const frames = async (): Promise<void> => {
  for (const _ of [1, 2]) await new Promise((resolve) => requestAnimationFrame(resolve));
};

/** The Table attributes its recipes select, wherever Table parts are drawn. */
export const TABLE_GATED_DATA = ["data-state", "data-font-weight"];

/** The Table in each of its states. */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options, overflows]) =>
    differenceCase(`Table ${state}`, `table/${state}`, async (compare) => {
      const { host: oracle } = renderTableOracle(options);
      const { host: effect } = mountTable(options);
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="vertical-table-body"]')).not.toBeNull();
      });
      // Each renderer measures on an animation frame, so the case compares the stops once both have.
      await frames();
      await vi.waitFor(() => {
        expect([stopRole(oracle), stopRole(effect)]).toEqual(overflows ? ["group", "group"] : [null, null]);
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: [...TABLE_GATED_DATA, ...SKELETON_GATED_DATA],
};
