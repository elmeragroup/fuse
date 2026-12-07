import { expect, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { mountPhoneNumberField, PHONE_NUMBER_FIELD_DEFAULTS } from "../../fixtures/effect/phone-number-field";
import type { PhoneNumberFieldFixtureOptions } from "../../fixtures/effect/phone-number-field";
import { renderPhoneNumberFieldOracle } from "../../fixtures/react/phone-number-field";
import { animationsSettled } from "../../settled-animations";
import { differenceCase, forCases, openedDifferences } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { BASE_UI_FOCUSABLE, FOCUS_GUARDS, KIT_TRIGGER, LABELLED_BY } from "../shared-causes";
import { COMBOBOX_GATED_DATA } from "./combobox";

/** The frame, the field box and its parts, and the country trigger. */
const SLOTS = new Set([
  "field",
  "field-label",
  "field-description",
  "field-error",
  "input-group",
  "input-group-addon",
  "input-group-control",
  "phone-number-field-country-trigger",
]);

const STATES: ReadonlyArray<readonly [string, PhoneNumberFieldFixtureOptions]> = [
  ["default", { ...PHONE_NUMBER_FIELD_DEFAULTS, description: "For delivery updates." }],
  ["disabled", { ...PHONE_NUMBER_FIELD_DEFAULTS, disabled: true }],
  ["read-only", { ...PHONE_NUMBER_FIELD_DEFAULTS, readOnly: true }],
  ["invalid", { ...PHONE_NUMBER_FIELD_DEFAULTS, invalid: true, error: "Enter a mobile number." }],
  ["sm", { ...PHONE_NUMBER_FIELD_DEFAULTS, size: "sm" }],
  ["one-country", { ...PHONE_NUMBER_FIELD_DEFAULTS, value: "", countries: ["SE"] }],
];

/** The closed field's parts and the open picker's popup, list, rows and empty row. */
const OPEN_SLOTS = new Set([
  ...SLOTS,
  "combobox-content",
  "combobox-list",
  "combobox-item",
  "combobox-empty",
]);

/** A field that offers three countries, so the open list holds three rows. */
const OPEN_OPTIONS: PhoneNumberFieldFixtureOptions = {
  ...PHONE_NUMBER_FIELD_DEFAULTS,
  countries: ["DK", "NO", "SE"],
};

/** Opens the picker from its trigger and waits for the popup's enter transition to finish. */
async function openPicker(): Promise<void> {
  await userEvent.click(page.getByRole("button", { name: "+47 Norway", exact: true }));
  await expect.element(page.getByRole("listbox")).toBeInTheDocument();
  await vi.waitFor(() => {
    expect(document.querySelector("[data-starting-style]")).toBeNull();
  });
  await animationsSettled();
}

const OPEN = "phone-number-field/open";

/** The closed states. */
const NAMES = STATES.map(([state]) => `phone-number-field/${state}`);

/** The states that draw a picker, where the field has more than one country. */
const PICKERS = [
  ...STATES.filter(([, options]) => options.countries?.length !== 1).map(
    ([state]) => `phone-number-field/${state}`
  ),
  OPEN,
];

/** The closed states that draw a picker. */
const CLOSED_PICKERS = PICKERS.filter((name) => name !== OPEN);

const GROUP_NAMED =
  "React Fuse points the field box's aria-labelledby at the Field label's id; the kit's Field label carries no id, so the field box takes the label's text as its aria-label, and the accessible name is the same";

/**
 * The PhoneNumberField in its frame, closed, in each of its states, and with its country picker
 * open over three countries.
 */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    ...STATES.map(([state, options]) =>
      differenceCase(`PhoneNumberField ${state}`, `phone-number-field/${state}`, async (compare) => {
        const { host: oracle } = renderPhoneNumberFieldOracle(options);
        const { host: effect } = mountPhoneNumberField(options);
        await vi.waitFor(() => {
          expect(effect.querySelector('[data-slot="input-group-control"]')).not.toBeNull();
        });
        return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
      })
    ),
    differenceCase("PhoneNumberField, country picker open", "phone-number-field/open", (compare) =>
      openedDifferences({
        compare,
        slots: OPEN_SLOTS,
        oracle: () => renderPhoneNumberFieldOracle(OPEN_OPTIONS),
        effect: () => mountPhoneNumberField(OPEN_OPTIONS),
        ready: () =>
          expect.element(page.getByRole("button", { name: "+47 Norway", exact: true })).toBeInTheDocument(),
        open: openPicker,
      })
    ),
  ],
  expected: {
    ...forCases(NAMES, 'input-group-control: aria-labelledby="→field-label" only in React', LABELLED_BY),
    ...forCases(NAMES, 'input-group: aria-label="Mobile" only in Effect', GROUP_NAMED),
    ...forCases(NAMES, 'input-group: aria-labelledby="→field-label" only in React', GROUP_NAMED),
    // The open popup draws a second field box, around its search box, so the parts are numbered.
    [`${OPEN} input-group-control #1: aria-labelledby="→field-label" only in React`]: LABELLED_BY,
    [`${OPEN} input-group #1: aria-label="Mobile" only in Effect`]: GROUP_NAMED,
    [`${OPEN} input-group #1: aria-labelledby="→field-label" only in React`]: GROUP_NAMED,
    [`${OPEN} input-group-control #2: aria-labelledby="" only in React`]:
      "React Fuse writes an empty aria-labelledby on the search box so Base UI's labelable scope cannot name it with the field's label; the kit's combobox input is no Field control, so aria-label names it with no safeguard, and the name is the same",
    [`${OPEN} combobox-content: aria-modal="false" only in Effect`]:
      'the kit marks the popup that holds its combobox input a non-modal dialog with aria-modal="false"; Base UI writes no aria-modal',
    [`${OPEN} combobox-list: aria-activedescendant="→combobox-item #2" only in React`]:
      "Base UI points the list's aria-activedescendant at the highlighted row as well as the search box's; the kit writes it on the search box alone, which holds focus",
  },
  recorded: {
    ...forCases(
      CLOSED_PICKERS,
      "field > div: 1 in React, 2 in Effect",
      "the kit's combobox positioner, a manual popover, stays drawn and hidden while the popup is closed, with no row inside; Base UI draws its portal only while open"
    ),
    ...forCases(
      PICKERS,
      "input-group > input: 1 in React, 0 in Effect",
      "Base UI's combobox draws a hidden country input, which React Fuse detaches from the form; the kit draws its form inputs only for a combobox with a name, and the picker has none"
    ),
    ...forCases(
      PICKERS,
      'phone-number-field-country-trigger: data-combobox-inside="→?" only in Effect',
      KIT_TRIGGER
    ),
    ...forCases(
      PICKERS,
      'phone-number-field-country-trigger: data-combobox-trigger="→?" only in Effect',
      KIT_TRIGGER
    ),
    [`${OPEN} field > div: 1 in React, 2 in Effect`]:
      "the kit's combobox positioner, a manual popover in the top layer, sits in the field; Base UI portals the popup out of the field",
    [`${OPEN} input-group > span: 3 in React, 0 in Effect`]: `${FOCUS_GUARDS}; and Base UI's span whose aria-owns ties the portaled popup to the field, which the kit's popup, inside the field, does not need`,
    [`${OPEN} field: data-base-ui-inert="" only in React`]:
      "Base UI's marker on the page outside its open popup; the kit writes no marker",
    [`${OPEN} combobox-content: data-base-ui-focusable="" only in React`]: BASE_UI_FOCUSABLE,
    [`${OPEN} combobox-item > span #7: data-selected="" only in React`]:
      "Base UI passes the item's selected state to its indicator; the kit draws the indicator only while the item is selected and marks the item alone",
    [`${OPEN} input-group-control #2: data-combobox-inside="→?" only in Effect`]: KIT_TRIGGER,
    [`${OPEN} input-group-control #2: data-combobox-input="→?" only in Effect`]:
      "the kit's marker that pairs its combobox input with its popup",
  },
  idReferences: [
    // The kit's markers that tie the combobox's parts to its generated owner id.
    "data-combobox-inside",
    "data-combobox-input",
    "data-combobox-trigger",
  ],
  // The combobox's attributes, whose `data-pressed` the country trigger's recipe selects too.
  gatedData: COMBOBOX_GATED_DATA,
};
