import { expect, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { DATE_RANGE_PICKER_DEFAULTS, mountDateRangePicker } from "../../fixtures/effect/date-range-picker";
import type { DateRangePickerFixtureOptions } from "../../fixtures/effect/date-range-picker";
import { renderDateRangePickerOracle } from "../../fixtures/react/date-range-picker";
import { differenceCase, forCases, openedDifferences } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { settledDialog } from "../settle";
import { BASE_UI_FOCUSABLE, BASE_UI_TRIGGER, FOCUS_GUARDS, KIT_PORTAL, KIT_TRIGGER } from "../shared-causes";
import {
  CALENDAR_GATED_DATA,
  CALENDAR_SLOTS,
  GRID_NAMED_BY_HEADING,
  HEADING_SPAN,
  LIVE_MONTH_HEADING,
} from "./calendar";

/** The frame, the box and the picker's own parts, as both renderers slot them. */
const FIELD_SLOTS = new Set([
  "field",
  "field-label",
  "field-description",
  "field-error",
  "field-group",
  "date-range-picker",
  "date-range-picker-separator",
  "date-picker-trigger",
  // React Fuse's segments, and the one input per end each Effect side draws in their place.
  "date-input-segment",
  "date-picker-input",
]);

/** The picker's parts with its popup and the range calendar inside. */
const OPEN_SLOTS = new Set([...FIELD_SLOTS, "date-picker-popup", "range-calendar", ...CALENDAR_SLOTS]);

const STATES: ReadonlyArray<readonly [string, DateRangePickerFixtureOptions]> = [
  ["default", DATE_RANGE_PICKER_DEFAULTS],
  ["empty", { ...DATE_RANGE_PICKER_DEFAULTS, start: null, end: null }],
  ["invalid", { ...DATE_RANGE_PICKER_DEFAULTS, invalid: true, errorMessage: "Pick other nights." }],
  ["disabled", { ...DATE_RANGE_PICKER_DEFAULTS, disabled: true }],
  ["read-only", { ...DATE_RANGE_PICKER_DEFAULTS, readOnly: true }],
  ["sm", { ...DATE_RANGE_PICKER_DEFAULTS, size: "sm" }],
];

const ALL = [...STATES.map(([state]) => state), "open"].map((state) => `date-range-picker/${state}`);
const states = (...names: ReadonlyArray<string>) => names.map((state) => `date-range-picker/${state}`);

const SEGMENTS =
  "React Fuse's segments, five spans with their literals per end, against the kit's one text input per end (decided difference)";

const END_NAMES =
  'React Fuse names each end\'s segments by its unit, the end and the label through aria-labelledby; the kit\'s one input per end carries "Start Date" or "End Date" and the label in aria-label';

const END_DESCRIBED =
  "the kit's Field describes and marks each member input; React Fuse writes the description, the error and the invalid state on each segment, which the kit's one input stands for";

const KIT_FIELD_INVALID =
  "the kit's Field writes its invalid state on the input it describes as an empty data-invalid; React Fuse's segment row writes the picker's as \"true\", which the row does not style";

const ROW_EMPTY =
  "React Fuse's segment row writes data-empty for an empty end; the kit's input is empty text";

const BOX_AS_TRIGGER =
  "the field box carries the kit dialog's trigger marker, so the kit's popover counts focus or a press on an end as inside, as React Fuse keeps its popup open then";

const RING_MARKER =
  "the date box rings while a date-segment focus-ring control inside it is keyboard-focused, as React Fuse's segments carry the marker; the kit's inputs carry it in their place";

const GROUP_NAMED =
  "React Fuse points the group at a span inside its label; the kit's Field label has no id to list, so the wrapper writes the label in aria-label, and the accessible name is the same";

const TEXT_IDS =
  "React Fuse writes the label's, description's and error's text in spans that carry the ids the group and the trigger point at; the kit's Field puts the ids on the parts themselves, and the descriptions are the same";

const NAMED_BY_TEXT =
  "Base UI lists the trigger's id and the label's in aria-labelledby; the kit's Field label has no id to list, so the wrapper writes \"Calendar\" and the label in aria-label, and the accessible name is the same";

const FIELD_FRAME =
  "the picker draws its label, description and error through Fuse's FieldFrame, a Field root with a label element that names the start input (decided: the labeled form on FieldFrame); React Fuse's range Root holds them itself, the label a span";

const KIT_FILLED =
  "the kit's Field writes data-filled on its focusWithin root and its members; React Fuse's range Root writes none";

const FOCUS_IN_POPUP =
  "the kit's popover is the picker root's descendant in the top layer, so the kit's Field counts focus in it as the field's; Base UI portals the popup outside the picker";

const KIT_FIELD_STATE =
  "the kit's Field writes its invalid and disabled state on its label, description and error; React Fuse's range Root does not, and the recipe styles neither";

const HIDDEN_ISO_INPUT =
  "React Fuse's hidden ISO inputs and their Field wrappers sit beside the segment rows; the kit's hidden inputs sit in a display:contents span beside each visible input";

const BASE_UI_INERT = "Base UI's own marker for the page outside a popup that has focus";

const KIT_RANGE_ENDS =
  "the kit's own range-end markers, which the wrapper keeps beside React Fuse's data-selection-* (Fuse's RangeCalendar records the same)";

const ready = async (host: Element) =>
  vi.waitFor(() => {
    expect(host.querySelector('[data-slot="field-group"]')).not.toBeNull();
  });

/** The DateRangePicker in its frame, and open on its range calendar. */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    ...STATES.map(([state, options]) =>
      differenceCase(`DateRangePicker ${state}`, `date-range-picker/${state}`, async (compare) => {
        const { host: oracle } = renderDateRangePickerOracle(options);
        const { host: effect } = mountDateRangePicker(options);
        await ready(effect);
        return compare.differences(
          compare.describe([oracle], FIELD_SLOTS),
          compare.describe([effect], FIELD_SLOTS)
        );
      })
    ),
    differenceCase("DateRangePicker open on its calendar", "date-range-picker/open", (compare) =>
      openedDifferences({
        compare,
        slots: OPEN_SLOTS,
        oracle: () => renderDateRangePickerOracle(DATE_RANGE_PICKER_DEFAULTS),
        effect: () => mountDateRangePicker(DATE_RANGE_PICKER_DEFAULTS),
        ready: () => expect.element(page.getByRole("button", { name: "Calendar Stay" })).toBeInTheDocument(),
        open: async () => {
          await userEvent.click(page.getByRole("button", { name: "Calendar Stay" }));
          await settledDialog();
          await expect
            .element(
              page.getByRole("button", { name: /^Selected Range: .*Monday, October 5, 2026 selected$/u })
            )
            .toHaveFocus();
        },
      })
    ),
  ],
  expected: {
    ...forCases(ALL, "date-input-segment: 10 in React, 0 in Effect", SEGMENTS),
    ...forCases(
      states("default", "empty", "disabled", "read-only", "sm", "open"),
      'date-picker-input #1: aria-describedby="\u2192field-description" only in Effect',
      END_DESCRIBED
    ),
    ...forCases(ALL, 'date-picker-input #1: aria-label="Start Date, Stay" only in Effect', END_NAMES),
    ...forCases(ALL, 'date-picker-input #1: role="presentation" only in React', SEGMENTS),
    ...forCases(ALL, "date-picker-input #1: tag div (React) / input (Effect)", SEGMENTS),
    ...forCases(
      states("default", "empty", "disabled", "read-only", "sm", "open"),
      'date-picker-input #2: aria-describedby="\u2192field-description" only in Effect',
      END_DESCRIBED
    ),
    ...forCases(ALL, 'date-picker-input #2: aria-label="End Date, Stay" only in Effect', END_NAMES),
    ...forCases(ALL, 'date-picker-input #2: role="presentation" only in React', SEGMENTS),
    ...forCases(ALL, "date-picker-input #2: tag div (React) / input (Effect)", SEGMENTS),
    ...forCases(
      states("default", "empty", "disabled", "read-only", "sm", "open"),
      'date-picker-trigger: aria-describedby="\u2192field-description > span" (React) / "\u2192field-description" (Effect)',
      TEXT_IDS
    ),
    ...forCases(
      ALL,
      'date-picker-trigger: aria-label="Calendar" (React) / "Calendar Stay" (Effect)',
      NAMED_BY_TEXT
    ),
    ...forCases(
      ALL,
      'date-picker-trigger: aria-labelledby="\u2192date-picker-trigger \u2192field-label > span" only in React',
      NAMED_BY_TEXT
    ),
    ...forCases(ALL, "field-description: tag div (React) / p (Effect)", FIELD_FRAME),
    ...forCases(
      states("default", "empty", "disabled", "read-only", "sm", "open"),
      'field-group: aria-describedby="\u2192field-description > span" (React) / "\u2192field-description" (Effect)',
      TEXT_IDS
    ),
    ...forCases(ALL, 'field-group: aria-label="Stay" only in Effect', GROUP_NAMED),
    ...forCases(ALL, 'field-group: aria-labelledby="\u2192field-label > span" only in React', GROUP_NAMED),
    ...forCases(ALL, 'field-label: data-field-heading="" only in Effect', FIELD_FRAME),
    ...forCases(ALL, "field-label: tag span (React) / label (Effect)", FIELD_FRAME),
    ...forCases(ALL, "field: 0 in React, 1 in Effect", FIELD_FRAME),
    'date-range-picker/invalid date-picker-input #1: aria-describedby="\u2192field-description \u2192field-error" only in Effect':
      END_DESCRIBED,
    'date-range-picker/invalid date-picker-input #1: aria-invalid="true" only in Effect': END_DESCRIBED,
    'date-range-picker/invalid date-picker-input #1: data-invalid="true" (React) / "" (Effect)':
      KIT_FIELD_INVALID,
    'date-range-picker/invalid date-picker-input #2: aria-describedby="\u2192field-description \u2192field-error" only in Effect':
      END_DESCRIBED,
    'date-range-picker/invalid date-picker-input #2: aria-invalid="true" only in Effect': END_DESCRIBED,
    'date-range-picker/invalid date-picker-input #2: data-invalid="true" (React) / "" (Effect)':
      KIT_FIELD_INVALID,
    'date-range-picker/invalid date-picker-trigger: aria-describedby="\u2192field-description > span \u2192field-error > span" (React) / "\u2192field-error \u2192field-description" (Effect)':
      TEXT_IDS,
    'date-range-picker/invalid field-description: data-invalid="" only in Effect': KIT_FIELD_STATE,
    'date-range-picker/invalid field-error: data-invalid="" only in Effect': KIT_FIELD_STATE,
    'date-range-picker/invalid field-group: aria-describedby="\u2192field-description > span \u2192field-error > span" (React) / "\u2192field-error \u2192field-description" (Effect)':
      TEXT_IDS,
    'date-range-picker/invalid field-label: data-invalid="" only in Effect': KIT_FIELD_STATE,
    'date-range-picker/disabled field-description: data-disabled="" only in Effect': KIT_FIELD_STATE,
    'date-range-picker/disabled field-label: data-disabled="" only in Effect': KIT_FIELD_STATE,
    'date-range-picker/open calendar-day-grid: aria-labelledby="\u2192calendar-month-heading > span" (React) / "\u2192calendar-month-heading" (Effect)':
      GRID_NAMED_BY_HEADING,
    'date-range-picker/open calendar-month-heading: aria-live="polite" only in Effect': LIVE_MONTH_HEADING,
    'date-range-picker/open calendar-visible-range-heading: aria-live="off" only in React':
      LIVE_MONTH_HEADING,
    'date-range-picker/open date-picker-popup: aria-label="Calendar Stay" only in Effect': NAMED_BY_TEXT,
    'date-range-picker/open date-picker-popup: aria-labelledby="\u2192date-picker-trigger \u2192field-label > span" only in React':
      NAMED_BY_TEXT,
  },
  recorded: {
    'date-range-picker/empty date-picker-input #1: data-empty="" only in React': ROW_EMPTY,
    'date-range-picker/empty date-picker-input #2: data-empty="" only in React': ROW_EMPTY,
    ...forCases(
      states("default", "invalid", "disabled", "read-only", "sm", "open"),
      'date-picker-input #1: data-filled="" only in Effect',
      KIT_FILLED
    ),
    ...forCases(
      ALL,
      'date-picker-input #1: data-focus-ring-control="date-segment" only in Effect',
      RING_MARKER
    ),
    ...forCases(
      states("default", "invalid", "disabled", "read-only", "sm", "open"),
      'date-picker-input #2: data-filled="" only in Effect',
      KIT_FILLED
    ),
    ...forCases(
      ALL,
      'date-picker-input #2: data-focus-ring-control="date-segment" only in Effect',
      RING_MARKER
    ),
    ...forCases(ALL, 'date-picker-trigger: data-base-ui-click-trigger="" only in React', BASE_UI_TRIGGER),
    ...forCases(
      states("default", "empty", "invalid", "disabled", "read-only", "sm"),
      'date-picker-trigger: data-dialog-trigger="\u2192?" only in Effect',
      KIT_TRIGGER
    ),
    ...forCases(
      states("default", "empty", "invalid", "disabled", "read-only", "sm"),
      'field-group: data-dialog-trigger="\u2192?" only in Effect',
      BOX_AS_TRIGGER
    ),
    ...forCases(ALL, "date-range-picker > input: 1 in React, 0 in Effect", HIDDEN_ISO_INPUT),
    ...forCases(
      states("default", "invalid", "disabled", "read-only", "sm", "open"),
      'date-range-picker: data-filled="" only in Effect',
      KIT_FILLED
    ),
    ...forCases(ALL, "field > div: 0 in React, 1 in Effect", FIELD_FRAME),
    ...forCases(ALL, "field-description > span: 1 in React, 0 in Effect", TEXT_IDS),
    ...forCases(
      states("default", "invalid", "disabled", "read-only", "sm", "open"),
      'field-description: data-filled="" only in Effect',
      KIT_FILLED
    ),
    ...forCases(ALL, "field-group > div: 2 in React, 0 in Effect", HIDDEN_ISO_INPUT),
    ...forCases(ALL, "field-group > input: 2 in React, 0 in Effect", HIDDEN_ISO_INPUT),
    ...forCases(ALL, "field-label > span: 1 in React, 0 in Effect", TEXT_IDS),
    ...forCases(
      states("default", "invalid", "disabled", "read-only", "sm", "open"),
      'field-label: data-filled="" only in Effect',
      KIT_FILLED
    ),
    ...forCases(ALL, 'field-label: for="\u2192date-picker-input #1" only in Effect', FIELD_FRAME),
    "date-range-picker/empty field-group > span: 0 in React, 2 in Effect": HIDDEN_ISO_INPUT,
    "date-range-picker/invalid field-error > span: 1 in React, 0 in Effect": TEXT_IDS,
    'date-range-picker/invalid field-error: data-filled="" only in Effect': KIT_FILLED,
    'date-range-picker/open calendar-day-button #13: data-range-end="" only in Effect': KIT_RANGE_ENDS,
    'date-range-picker/open calendar-day-button #9: data-focused="" only in Effect': FOCUS_IN_POPUP,
    'date-range-picker/open calendar-day-button #9: data-range-start="" only in Effect': KIT_RANGE_ENDS,
    "date-range-picker/open calendar-month-heading > span: 1 in React, 0 in Effect": HEADING_SPAN,
    'date-range-picker/open date-picker-input #1: data-focused="" only in Effect': FOCUS_IN_POPUP,
    'date-range-picker/open date-picker-input #2: data-focused="" only in Effect': FOCUS_IN_POPUP,
    'date-range-picker/open date-picker-popup: data-base-ui-focusable="" only in React': BASE_UI_FOCUSABLE,
    'date-range-picker/open date-picker-trigger: data-dialog-trigger="\u2192date-picker-popup" only in Effect':
      KIT_TRIGGER,
    'date-range-picker/open field-group: data-dialog-trigger="\u2192date-picker-popup" only in Effect':
      BOX_AS_TRIGGER,
    "date-range-picker/open date-range-picker > div: 0 in React, 2 in Effect": KIT_PORTAL,
    "date-range-picker/open date-range-picker > span: 3 in React, 0 in Effect": FOCUS_GUARDS,
    'date-range-picker/open date-range-picker: data-base-ui-inert="" only in React': BASE_UI_INERT,
    'date-range-picker/open date-range-picker: data-focused="" only in Effect': FOCUS_IN_POPUP,
    'date-range-picker/open field-description: data-focused="" only in Effect': FOCUS_IN_POPUP,
    "date-range-picker/open field-group > span: 4 in React, 2 in Effect": HIDDEN_ISO_INPUT,
    'date-range-picker/open field-label: data-focused="" only in Effect': FOCUS_IN_POPUP,
  },
  idReferences: ["data-dialog-trigger", "data-dialog-portal"],
  // The open picker's calendar.
  gatedData: CALENDAR_GATED_DATA,
};
