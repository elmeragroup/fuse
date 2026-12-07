import { expect, vi } from "vitest";

import { mountFrame, FRAME_DEFAULTS } from "../../fixtures/effect/frame";
import type { FrameFixtureOptions } from "../../fixtures/effect/frame";
import { renderFrameOracle } from "../../fixtures/react/frame";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { TABLE_GATED_DATA } from "./table";

const SLOTS = new Set([
  "frame",
  "frame-panel",
  "frame-panel-header",
  "frame-panel-title",
  "frame-panel-description",
  "frame-panel-footer",
  "table-container",
  "table-viewport",
  "table",
]);

const STATES: ReadonlyArray<readonly [string, FrameFixtureOptions]> = [
  ["gutter", FRAME_DEFAULTS],
  ["flush", { layout: "flush" }],
];

/** The Frame in each of its states. */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    differenceCase(`Frame ${state}`, `frame/${state}`, async (compare) => {
      const { host: oracle } = renderFrameOracle(options);
      const { host: effect } = mountFrame(options);
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="frame"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: ["data-layout", "data-sole-table", ...TABLE_GATED_DATA],
};
