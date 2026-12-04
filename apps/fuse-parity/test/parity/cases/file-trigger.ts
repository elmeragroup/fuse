import { expect, vi } from "vitest";

import { mountFileTrigger } from "../../fixtures/effect/file-upload";
import type { FilePickerFixtureOptions } from "../../fixtures/effect/file-upload";
import { renderFileTriggerOracle } from "../../fixtures/react/file-upload";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

const SLOTS = new Set(["file-trigger"]);

const STATES: ReadonlyArray<readonly [string, FilePickerFixtureOptions]> = [
  ["enabled", { disabled: false }],
  ["disabled", { disabled: true }],
];

/**
 * The FileTrigger, enabled and disabled. React Fuse's hidden picker input sits beside the button,
 * outside its slot, so the record does not see the kit's lack of one; `file-upload` records it.
 */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    differenceCase(`FileTrigger ${state}`, `file-trigger/${state}`, async (compare) => {
      const { host: oracle } = renderFileTriggerOracle(options);
      const { host: effect } = mountFileTrigger(options);
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="file-trigger"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: [],
};
