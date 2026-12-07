import { expect, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { mountCombobox } from "../../fixtures/effect/combobox";
import { renderComboboxOracle } from "../../fixtures/react/combobox";
import { animationsSettled } from "../../settled-animations";
import { differenceCase, openedDifferences } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { BASE_UI_FOCUSABLE } from "../shared-causes";

/** The parts of the combobox and the field box around its input. Its positioner carries no slot on either side. */
const SLOTS = new Set([
  "input-group",
  "input-group-control",
  "input-group-addon",
  "input-group-button",
  "combobox-clear",
  "combobox-content",
  "combobox-empty",
  "combobox-list",
  "combobox-item",
]);

/** The kit's markers that tie each part of the field box to its combobox, with no counterpart in Base UI. */
const KIT_MARKERS: Readonly<Record<string, string>> = Object.fromEntries(
  [
    "combobox-clear: data-combobox-inside",
    "input-group-button: data-combobox-inside",
    "input-group-button: data-combobox-trigger",
    "input-group-control: data-combobox-input",
    "input-group-control: data-combobox-inside",
    "input-group: data-combobox-group",
    "input-group: data-combobox-inside",
  ].map((line) => [
    `combobox/open ${line}="→?" only in Effect`,
    "the kit's marker that ties a part to its combobox, for its anchor and its presses outside",
  ])
);

/** Opens the combobox from the keyboard and waits for its enter transition to finish. */
async function openCombobox(): Promise<void> {
  const input = page.getByRole("combobox", { name: "Fruit" });
  await expect.element(input).toBeInTheDocument();
  await userEvent.click(input);
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("listbox")).toBeInTheDocument();
  await vi.waitFor(() => {
    expect(document.querySelector("[data-starting-style]")).toBeNull();
  });
  await animationsSettled();
}

/**
 * The combobox's state attributes, which its recipes select, wherever its parts are drawn: the
 * popup's anchor, the empty list's and popup's `data-empty`, and the caret's `data-pressed`.
 */
export const COMBOBOX_GATED_DATA = ["data-external-anchor", "data-empty", "data-pressed"];

/** The combobox open from the keyboard with an option selected. */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    differenceCase("Combobox, open with an option selected", "combobox/open", (compare) =>
      openedDifferences({
        compare,
        slots: SLOTS,
        oracle: () => renderComboboxOracle(),
        effect: () => mountCombobox(),
        open: openCombobox,
      })
    ),
  ],
  expected: {
    'combobox/open input-group-addon: aria-hidden="true" only in React':
      "Base UI hides the page outside the input and the popup from assistive technology while the popup is open, the addon's buttons included; the kit hides nothing outside a non-modal popup",
    'combobox/open input-group-button: aria-labelledby="" only in React':
      "React Fuse empties the caret button's aria-labelledby so a Field.Label around it cannot override its aria-label; the button here takes no field wiring, so its aria-label names it",
  },
  recorded: {
    ...KIT_MARKERS,
    'combobox/open combobox-content: data-base-ui-focusable="" only in React': BASE_UI_FOCUSABLE,
    "combobox/open input-group > span: 1 in React, 0 in Effect":
      "Base UI's visually hidden Dismiss button sits in the input group; the kit draws its own in the positioner",
    'combobox/open input-group: data-base-ui-inert="" only in React':
      "Base UI's marker on the page outside its open popup; the kit writes no marker",
    'combobox/open combobox-item > span: data-selected="" only in React':
      "Base UI passes the item's selected state to its indicator; the kit draws the indicator only while the item is selected and marks the item alone",
  },
  idReferences: [
    "data-combobox-inside",
    "data-combobox-group",
    "data-combobox-input",
    "data-combobox-trigger",
  ],
  gatedData: COMBOBOX_GATED_DATA,
};
