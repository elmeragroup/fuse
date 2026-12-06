import { expect, vi } from "vitest";

import { INPUT_GROUP_DEFAULTS, mountInputGroup } from "../../fixtures/effect/input-group";
import type { InputGroupFixtureOptions } from "../../fixtures/effect/input-group";
import { renderInputGroupOracle } from "../../fixtures/react/input-group";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { BUTTON_GATED_DATA } from "./button";

/** The group, its rails, their text and button, and the control. */
const SLOTS = new Set([
  "input-group",
  "input-group-addon",
  "input-group-text",
  "input-group-control",
  "button",
]);

const STATES: ReadonlyArray<readonly [string, InputGroupFixtureOptions]> = [
  ["default", INPUT_GROUP_DEFAULTS],
  ["sm", { ...INPUT_GROUP_DEFAULTS, size: "sm" }],
  ["disabled", { ...INPUT_GROUP_DEFAULTS, disabled: true }],
  ["textarea", { ...INPUT_GROUP_DEFAULTS, textarea: true }],
];

/** The InputGroup around an input with a text addon and an icon button, at each size and disabled, and around a textarea. */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    differenceCase(`InputGroup ${state}`, `input-group/${state}`, async (compare) => {
      const { host: oracle } = renderInputGroupOracle(options);
      const { host: effect } = mountInputGroup(options);
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="input-group-control"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: BUTTON_GATED_DATA,
};
