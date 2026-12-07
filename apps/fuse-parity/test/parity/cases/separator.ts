import { expect, vi } from "vitest";

import { mountSeparator } from "../../fixtures/effect/separator";
import type { SeparatorFixtureOptions } from "../../fixtures/effect/separator";
import { renderSeparatorOracle } from "../../fixtures/react/separator";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

const SLOTS = new Set(["separator"]);

const STATES: ReadonlyArray<readonly [string, SeparatorFixtureOptions]> = [
  ["horizontal", { orientation: "horizontal" }],
  ["vertical", { orientation: "vertical" }],
];

/** The Separator in each of its states. */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    differenceCase(`Separator ${state}`, `separator/${state}`, async (compare) => {
      const { host: oracle } = renderSeparatorOracle(options);
      const { host: effect } = mountSeparator(options);
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="separator"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: [],
};
