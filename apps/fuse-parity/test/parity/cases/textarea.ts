import { expect, vi } from "vitest";

import { mountTextarea, TEXTAREA_DEFAULTS } from "../../fixtures/effect/textarea";
import type { TextareaFixtureOptions } from "../../fixtures/effect/textarea";
import { renderTextareaOracle } from "../../fixtures/react/textarea";
import { differenceCase, forCases } from "../parity-module";
import type { Comparer, ParityModule } from "../parity-module";
import { LABELLED_BY } from "../shared-causes";

const SLOTS = new Set(["field", "field-label", "textarea", "field-description"]);

const STATES: ReadonlyArray<readonly [string, TextareaFixtureOptions]> = [
  ["default", TEXTAREA_DEFAULTS],
  ["sm", { ...TEXTAREA_DEFAULTS, size: "sm" }],
  ["disabled", { ...TEXTAREA_DEFAULTS, disabled: true }],
];

const SLOT_RENAME =
  "React Fuse's Field.Control writes its own `field-control` slot over the Textarea it renders; the kit's Field control keeps the slot of the component drawn on it, as Field's record says. Both slots take the control density role";

/**
 * Draws both sides and returns their differences. With `renamed`, React Fuse's control gets its
 * `textarea` slot back before it is described, so the two textareas' attributes are compared.
 */
async function textareaDifferences(compare: Comparer, options: TextareaFixtureOptions, renamed: boolean) {
  const { host: oracle } = renderTextareaOracle(options);
  const { host: effect } = mountTextarea(options);
  await vi.waitFor(() => {
    expect(effect.querySelector('[data-slot="textarea"]')).not.toBeNull();
  });
  if (renamed) {
    const control = oracle.querySelector('textarea[data-slot="field-control"]');
    if (control === null) throw new Error("Expected React Fuse's textarea on Field.Control");
    control.setAttribute("data-slot", "textarea");
  }
  return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
}

/**
 * The Textarea on a Field's control, at each size and disabled, with React Fuse's control slot
 * named back to `textarea`, and once as drawn, which records the slot Field.Control writes.
 */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    ...STATES.map(([state, options]) =>
      differenceCase(`Textarea ${state}`, `textarea/${state}`, (compare) =>
        textareaDifferences(compare, options, true)
      )
    ),
    differenceCase("Textarea on Field.Control, as drawn", "textarea/field-control", (compare) =>
      textareaDifferences(compare, TEXTAREA_DEFAULTS, false)
    ),
  ],
  expected: {
    ...forCases(
      STATES.map(([state]) => `textarea/${state}`),
      'textarea: aria-labelledby="→field-label" only in React',
      LABELLED_BY
    ),
    "textarea/field-control textarea: 0 in React, 1 in Effect": SLOT_RENAME,
  },
  recorded: {
    "textarea/field-control field > textarea: 1 in React, 0 in Effect": SLOT_RENAME,
    'textarea/field-control field-label: for="→field-control" (React) / "→textarea" (Effect)': SLOT_RENAME,
  },
  idReferences: [],
  gatedData: [],
};
