import { expect, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { DATE_FIELD_DEFAULTS, mountDateField, mountDatePicker } from "../../fixtures/effect/date-field";
import type { DateFieldFixtureOptions } from "../../fixtures/effect/date-field";
import { renderDateFieldOracle, renderDatePickerOracle } from "../../fixtures/react/date-field";
import { differenceCase, forCases, openedDifferences } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { settledDialog } from "../settle";
import { BASE_UI_FOCUSABLE, BASE_UI_TRIGGER } from "../shared-causes";
import { CALENDAR_GATED_DATA, CALENDAR_SLOTS, HEADING_SPAN, calendarCauses } from "./calendar";

/** The frame, the box and the picker's own parts, as both renderers slot them. */
const FIELD_SLOTS = new Set([
  "field",
  "field-label",
  "field-description",
  "field-error",
  "field-group",
  "date-picker",
  "date-picker-trigger",
  // React Fuse's segments, and the one input each Effect side draws in their place.
  "date-input-segment",
  "date-field-input",
  "date-picker-input",
]);

/** The picker's parts with its popup and the calendar inside. */
const OPEN_SLOTS = new Set([...FIELD_SLOTS, "date-picker-popup", ...CALENDAR_SLOTS]);

const STATES: ReadonlyArray<readonly [string, DateFieldFixtureOptions]> = [
  ["default", DATE_FIELD_DEFAULTS],
  ["empty", { ...DATE_FIELD_DEFAULTS, value: null }],
  ["invalid", { ...DATE_FIELD_DEFAULTS, invalid: true, errorMessage: "Choose another date." }],
  ["disabled", { ...DATE_FIELD_DEFAULTS, disabled: true }],
  ["read-only", { ...DATE_FIELD_DEFAULTS, readOnly: true }],
  ["sm", { ...DATE_FIELD_DEFAULTS, size: "sm" }],
];

const STATE_NAMES = STATES.map(([state]) => state);
const FIELDS = STATE_NAMES.map((state) => `date-field/${state}`);
const PICKERS = [...STATE_NAMES, "open"].map((state) => `date-picker/${state}`);
const field = (...states: ReadonlyArray<string>) => states.map((state) => `date-field/${state}`);
const picker = (...states: ReadonlyArray<string>) => states.map((state) => `date-picker/${state}`);
/** Every state but the empty one, whose field holds no value. */
const FILLED_FIELDS = field("default", "invalid", "disabled", "read-only", "sm");
const FILLED_PICKERS = picker("default", "invalid", "disabled", "read-only", "sm", "open");
const CLOSED_PICKERS = picker(...STATE_NAMES);

const SINGLE_INPUT =
  "the kit draws one text input in the box where React Fuse draws a spinbutton per unit (decided difference), so the box is no group: the input carries the label's name and the field's description and error";

const SEGMENTS =
  "React Fuse's segments, five spans with their literals, against the kit's one text input (decided difference)";

const NAMED_BY_TEXT =
  "Base UI lists the trigger's id and the Field label's in aria-labelledby; the kit's Field label has no id to list, so the wrapper writes \"Calendar\" and the label in aria-label, and the accessible name is the same";

const KIT_FIELD_INVALID =
  "the kit's Field writes its invalid state on the input it describes as an empty data-invalid; React Fuse's segment row writes the picker's as \"true\", which the row does not style";

const HIDDEN_ISO_INPUT =
  "React Fuse's hidden ISO input is the label's target and the box's sibling; the kit's hidden input sits in a display:contents span beside the visible input, which the label names";

const SELECTED_NOTE =
  "React Fuse's segments are described by a hidden \"Selected Date\" note; the kit's input shows the date as its own text (decided difference)";

const KIT_INPUT_WRAPPER =
  "the kit wraps its input in a display:contents span, which also holds the hidden form input";

const KIT_PICKER_MARKERS = "the kit's markers that pair the picker's input and trigger with its popup";

const RING_MARKER =
  "the date box rings while a date-segment focus-ring control inside it is keyboard-focused, as React Fuse's segments carry the marker; the kit's input carries it in their place";

const KIT_FILLED =
  "the kit's Field writes data-filled on its focusWithin root and its members; Base UI's Field writes it on its own parts";

const FOCUS_IN_POPUP =
  "the kit's popup is the picker root's descendant in the top layer, so the kit's Field counts focus in it as the field's; Base UI portals the popup outside its Field";

const KIT_POPUP_KEPT =
  "the kit keeps the closed popup and its calendar in the document, a hidden manual popover, where Base UI unmounts them";

const BASE_UI_PRESSED = "Base UI marks its trigger pressed while its popup is open";

const BASE_UI_INERT = "Base UI's own marker for the page outside a popup that has focus";

const KIT_FOCUSED_DAY = "the kit marks the day that holds the grid's tab stop data-focused";

const KIT_READONLY_TRIGGER = "the kit writes the picker's read-only state on its trigger";

const ROW_EMPTY =
  "React Fuse's segment row writes data-empty for an empty picker; the kit's input is empty text";

const FOCUS_GUARDS =
  "Base UI's popover draws its focus guards and its own hidden input beside the popup; the kit draws none";

const ready = async (host: Element) =>
  vi.waitFor(() => {
    expect(host.querySelector('[data-slot="field-group"]')).not.toBeNull();
  });

/** The DateField and the DatePicker in their frames, and the picker open on its calendar. */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    ...STATES.map(([state, options]) =>
      differenceCase(`DateField ${state}`, `date-field/${state}`, async (compare) => {
        const { host: oracle } = renderDateFieldOracle(options);
        const { host: effect } = mountDateField(options);
        await ready(effect);
        return compare.differences(
          compare.describe([oracle], FIELD_SLOTS),
          compare.describe([effect], FIELD_SLOTS)
        );
      })
    ),
    ...STATES.map(([state, options]) =>
      differenceCase(`DatePicker ${state}`, `date-picker/${state}`, async (compare) => {
        const { host: oracle } = renderDatePickerOracle(options);
        const { host: effect } = mountDatePicker(options);
        await ready(effect);
        return compare.differences(
          compare.describe([oracle], FIELD_SLOTS),
          compare.describe([effect], FIELD_SLOTS)
        );
      })
    ),
    differenceCase("DatePicker open on its calendar", "date-picker/open", (compare) =>
      openedDifferences({
        compare,
        slots: OPEN_SLOTS,
        oracle: () => renderDatePickerOracle(DATE_FIELD_DEFAULTS),
        effect: () => mountDatePicker(DATE_FIELD_DEFAULTS),
        ready: () =>
          expect.element(page.getByRole("button", { name: "Calendar Moving date" })).toBeInTheDocument(),
        open: async () => {
          await userEvent.click(page.getByRole("button", { name: "Calendar Moving date" }));
          await settledDialog();
          await expect
            .element(page.getByRole("button", { name: "Thursday, October 14, 2021 selected" }))
            .toHaveFocus();
        },
      })
    ),
  ],
  expected: {
    ...forCases(FIELDS, "date-field-input: 0 in React, 1 in Effect", SEGMENTS),
    ...forCases(FIELDS, "date-input-segment: 5 in React, 0 in Effect", SEGMENTS),
    ...forCases(PICKERS, "date-input-segment: 5 in React, 0 in Effect", SEGMENTS),
    ...forCases(PICKERS, "date-picker-input: tag div (React) / input (Effect)", SEGMENTS),
    ...forCases(PICKERS, 'date-picker-input: role="presentation" only in React', SEGMENTS),
    ...forCases(FIELDS, 'field-group: role="group" only in React', SINGLE_INPUT),
    ...forCases(FIELDS, 'field-group: aria-labelledby="→field-label" only in React', SINGLE_INPUT),
    ...forCases(PICKERS, 'field-group: role="group" only in React', SINGLE_INPUT),
    ...forCases(PICKERS, 'field-group: aria-labelledby="→field-label" only in React', SINGLE_INPUT),
    ...forCases(
      field("default", "disabled", "read-only", "sm"),
      'field-group: aria-describedby="→field > span →field-description" only in React',
      SINGLE_INPUT
    ),
    ...forCases(
      field("empty"),
      'field-group: aria-describedby="→field-description" only in React',
      SINGLE_INPUT
    ),
    ...forCases(
      field("invalid"),
      'field-group: aria-describedby="→field > span →field-error →field-description" only in React',
      SINGLE_INPUT
    ),
    ...forCases(
      PICKERS.filter((name) => name !== "date-picker/invalid"),
      'field-group: aria-describedby="→field-description" only in React',
      SINGLE_INPUT
    ),
    ...forCases(
      picker("invalid"),
      'field-group: aria-describedby="→field-error →field-description" only in React',
      SINGLE_INPUT
    ),
    ...forCases(
      PICKERS.filter((name) => name !== "date-picker/invalid"),
      'date-picker-input: aria-describedby="→field-description" only in Effect',
      SINGLE_INPUT
    ),
    ...forCases(
      picker("invalid"),
      'date-picker-input: aria-describedby="→field-description →field-error" only in Effect',
      SINGLE_INPUT
    ),
    ...forCases(picker("invalid"), 'date-picker-input: aria-invalid="true" only in Effect', SINGLE_INPUT),
    ...forCases(
      picker("invalid"),
      'date-picker-input: data-invalid="true" (React) / "" (Effect)',
      KIT_FIELD_INVALID
    ),
    ...forCases(
      PICKERS,
      'date-picker-trigger: aria-label="Calendar" (React) / "Calendar Moving date" (Effect)',
      NAMED_BY_TEXT
    ),
    ...forCases(
      PICKERS,
      'date-picker-trigger: aria-labelledby="→date-picker-trigger →field-label" only in React',
      NAMED_BY_TEXT
    ),
    'date-picker/open date-picker-popup: aria-label="Calendar Moving date" only in Effect': NAMED_BY_TEXT,
    'date-picker/open date-picker-popup: aria-labelledby="→date-picker-trigger →field-label" only in React':
      NAMED_BY_TEXT,
    ...calendarCauses(["date-picker/open"], [], []),
  },
  recorded: {
    'date-picker/empty date-picker-input: data-empty="" only in React': ROW_EMPTY,
    ...forCases(FIELDS, "field > input: 1 in React, 0 in Effect", HIDDEN_ISO_INPUT),
    ...forCases(
      FIELDS,
      'field-label: for="→field > input" (React) / "→date-field-input" (Effect)',
      HIDDEN_ISO_INPUT
    ),
    ...forCases(FILLED_FIELDS, "field > span: 1 in React, 0 in Effect", SELECTED_NOTE),
    ...forCases(FIELDS, "field-group > span: 0 in React, 1 in Effect", KIT_INPUT_WRAPPER),
    ...forCases(PICKERS, "date-picker > input: 1 in React, 0 in Effect", HIDDEN_ISO_INPUT),
    ...forCases(
      PICKERS,
      'field-label: for="→field-group > input" (React) / "→date-picker-input" (Effect)',
      HIDDEN_ISO_INPUT
    ),
    ...forCases(PICKERS, "field-group > input: 1 in React, 0 in Effect", HIDDEN_ISO_INPUT),
    ...forCases(
      FILLED_PICKERS.filter((name) => name !== "date-picker/open"),
      "field-group > span: 3 in React, 1 in Effect",
      SELECTED_NOTE
    ),
    "date-picker/open field-group > span: 3 in React, 1 in Effect": SELECTED_NOTE,
    "date-picker/empty field-group > span: 0 in React, 1 in Effect": KIT_INPUT_WRAPPER,
    ...forCases(PICKERS, 'date-picker-input: data-date-picker-input="→?" only in Effect', KIT_PICKER_MARKERS),
    ...forCases(
      PICKERS,
      'date-picker-trigger: data-date-picker-trigger="→?" only in Effect',
      KIT_PICKER_MARKERS
    ),
    ...forCases(
      PICKERS,
      'date-picker-input: data-focus-ring-control="date-segment" only in Effect',
      RING_MARKER
    ),
    ...forCases(FILLED_PICKERS, 'date-picker-input: data-filled="" only in Effect', KIT_FILLED),
    ...forCases(FILLED_PICKERS, 'date-picker: data-filled="" only in Effect', KIT_FILLED),
    ...forCases(PICKERS, 'date-picker-trigger: data-base-ui-click-trigger="" only in React', BASE_UI_TRIGGER),
    'date-picker/read-only date-picker-trigger: data-readonly="" only in Effect': KIT_READONLY_TRIGGER,
    ...Object.fromEntries(
      [
        "button: 0 in React, 44 in Effect",
        "div: 0 in React, 7 in Effect",
        "h2: 0 in React, 1 in Effect",
        "path: 0 in React, 2 in Effect",
        "svg: 0 in React, 2 in Effect",
        "table: 0 in React, 1 in Effect",
        "tbody: 0 in React, 1 in Effect",
        "td: 0 in React, 42 in Effect",
        "th: 0 in React, 7 in Effect",
        "thead: 0 in React, 1 in Effect",
        "tr: 0 in React, 7 in Effect",
      ].flatMap((line) => CLOSED_PICKERS.map((name) => [`${name} date-picker > ${line}`, KIT_POPUP_KEPT]))
    ),
    "date-picker/open date-picker > div: 0 in React, 1 in Effect": KIT_POPUP_KEPT,
    "date-picker/open date-picker > span: 3 in React, 0 in Effect": FOCUS_GUARDS,
    "date-picker/open calendar-month-heading > span: 1 in React, 0 in Effect": HEADING_SPAN,
    'date-picker/open calendar-day-button #19: data-focused="" only in Effect': KIT_FOCUSED_DAY,
    'date-picker/open date-picker-popup: data-base-ui-focusable="" only in React': BASE_UI_FOCUSABLE,
    'date-picker/open date-picker-trigger: data-pressed="" only in React': BASE_UI_PRESSED,
    'date-picker/open field: data-base-ui-inert="" only in React': BASE_UI_INERT,
    ...Object.fromEntries(
      ["field", "field-label", "field-description", "date-picker", "date-picker-input"].map((part) => [
        `date-picker/open ${part}: data-focused="" only in Effect`,
        FOCUS_IN_POPUP,
      ])
    ),
  },
  idReferences: ["data-date-picker-input", "data-date-picker-trigger"],
  // The open picker's calendar.
  gatedData: CALENDAR_GATED_DATA,
};
