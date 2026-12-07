import { expect, vi } from "vitest";

import { mountButtonGroup, BUTTON_GROUP_DEFAULTS } from "../../fixtures/effect/button-group";
import type { ButtonGroupFixtureOptions } from "../../fixtures/effect/button-group";
import { renderButtonGroupOracle } from "../../fixtures/react/button-group";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { BUTTON_GATED_DATA } from "./button";

const SLOTS = new Set(["button-group", "button-group-separator", "button-group-text", "button"]);

const STATES: ReadonlyArray<readonly [string, ButtonGroupFixtureOptions]> = [
  ["horizontal", BUTTON_GROUP_DEFAULTS],
  ["vertical", { orientation: "vertical" }],
];

/** The ButtonGroup in each of its states. */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    differenceCase(`ButtonGroup ${state}`, `button-group/${state}`, async (compare) => {
      const { host: oracle } = renderButtonGroupOracle(options);
      const { host: effect } = mountButtonGroup(options);
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="button-group"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: BUTTON_GATED_DATA,
};
