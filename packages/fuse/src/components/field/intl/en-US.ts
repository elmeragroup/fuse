import type { Variables } from "@internationalized/string";

import { countOf } from "../../../intl/count-of";

/**
 * Default localized copy for the `field.*` rows: the message a `Field.Error` with no children shows
 * for each constraint the browser checks. `minLength` and `maxLength` arrive as raw counts, which
 * each dictionary formats with its own plural forms. `hint` is the control's own `title`.
 * `rangeOutside` is for a value below `min` and above `max` at once, outside a reversed range.
 */
export const enUS = {
  valueMissing: "Fill out this field.",
  valueMissingCheckbox: "Check this box to continue.",
  valueMissingSwitch: "Turn this on to continue.",
  valueMissingChoice: "Choose an option.",
  valueMissingFile: "Choose a file.",
  typeMismatchEmail: "Enter an email address.",
  typeMismatchUrl: "Enter a URL.",
  patternMismatch: "Match the requested format.",
  patternMismatchHint: (vars: Variables) => `Match the requested format: ${String(vars?.hint)}`,
  tooShort: (vars: Variables) =>
    `Use at least ${countOf("en-US", Number(vars?.minLength), { one: "character", other: "characters" })}.`,
  tooLong: (vars: Variables) =>
    `Use no more than ${countOf("en-US", Number(vars?.maxLength), { one: "character", other: "characters" })}.`,
  rangeUnderflow: "The value is too low.",
  rangeOverflow: "The value is too high.",
  rangeOutside: "Enter a value in the allowed range.",
  badInputNumber: "Enter a number.",
  invalid: "Enter a valid value.",
};
