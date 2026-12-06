import { expect, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { mountAutocomplete } from "../../fixtures/effect/autocomplete";
import { renderAutocompleteOracle } from "../../fixtures/react/autocomplete";
import { animationsSettled } from "../../settled-animations";
import { differenceCase, openedDifferences } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { BASE_UI_FOCUSABLE } from "../shared-causes";

/** The parts of the autocomplete and the field box around its input. Its positioner carries no slot on either side. */
const SLOTS = new Set([
  "input-group",
  "input-group-control",
  "input-group-addon",
  "input-group-button",
  "autocomplete-clear",
  "autocomplete-content",
  "autocomplete-empty",
  "autocomplete-list",
  "autocomplete-item",
]);

/** The kit's markers that tie each part of the field box to its combobox, with no counterpart in Base UI. */
const KIT_MARKERS: Readonly<Record<string, string>> = Object.fromEntries(
  [
    "autocomplete-clear: data-combobox-inside",
    "input-group-button: data-combobox-inside",
    "input-group-button: data-combobox-trigger",
    "input-group-control: data-combobox-input",
    "input-group-control: data-combobox-inside",
    "input-group: data-combobox-group",
    "input-group: data-combobox-inside",
  ].map((line) => [
    `autocomplete/open ${line}="→?" only in Effect`,
    "the kit's marker that ties a part to its combobox, for its anchor and its presses outside",
  ])
);

/** Types "s" in the autocomplete, highlights the first suggestion and waits for the popup to settle. */
async function openAutocomplete(): Promise<void> {
  const input = page.getByRole("combobox", { name: "Tag" });
  await expect.element(input).toBeInTheDocument();
  await userEvent.click(input);
  await userEvent.keyboard("s");
  await expect.element(page.getByRole("listbox")).toBeInTheDocument();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("option", { name: "schema" })).toHaveAttribute("data-highlighted");
  await vi.waitFor(() => {
    expect(document.querySelector("[data-starting-style]")).toBeNull();
  });
  await animationsSettled();
}

/** The autocomplete's caret state, which its recipe selects, wherever its parts are drawn. */
export const AUTOCOMPLETE_GATED_DATA = ["data-pressed"];

/** The autocomplete open on what the user typed, with a suggestion highlighted. */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    differenceCase(
      "Autocomplete, open on typed text with a suggestion highlighted",
      "autocomplete/open",
      (compare) =>
        openedDifferences({
          compare,
          slots: SLOTS,
          oracle: () => renderAutocompleteOracle(),
          effect: () => mountAutocomplete(),
          open: openAutocomplete,
        })
    ),
  ],
  expected: {
    'autocomplete/open input-group-addon: aria-hidden="true" only in React':
      "Base UI hides the page outside the input and the popup from assistive technology while the popup is open, the addon's buttons included; the kit hides nothing outside a non-modal popup",
    'autocomplete/open input-group-button: aria-labelledby="" only in React':
      "React Fuse empties the caret button's aria-labelledby so a Field.Label around it cannot override its aria-label; the button here takes no field wiring, so its aria-label names it",
  },
  recorded: {
    ...KIT_MARKERS,
    'autocomplete/open autocomplete-content: data-base-ui-focusable="" only in React': BASE_UI_FOCUSABLE,
    "autocomplete/open input-group > span: 1 in React, 0 in Effect":
      "Base UI's visually hidden Dismiss button sits in the input group; the kit draws its own in the positioner",
    'autocomplete/open input-group: data-base-ui-inert="" only in React':
      "Base UI's marker on the page outside its open popup; the kit writes no marker",
  },
  idReferences: [
    "data-combobox-inside",
    "data-combobox-group",
    "data-combobox-input",
    "data-combobox-trigger",
  ],
  gatedData: AUTOCOMPLETE_GATED_DATA,
};
