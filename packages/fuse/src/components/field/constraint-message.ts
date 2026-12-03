// The message a bare `Field.Error` shows for a native constraint, in the LocaleProvider locale.
// The browser's own `validationMessage` is in the browser's language, so a Norwegian form in an
// English browser mixed the two. Base UI copies the failed `ValidityState` keys into the field's
// validity data; this module words the first failed key, taking the control's kind and attributes
// into account where the browser's wording does too.
//
// A message names a value only when it is the one the user typed against: `minlength` and
// `maxlength` as a count of characters, and the control's `title` as a pattern hint. A range or
// step message names no number, because a NumberField's input holds the stored value, so a percent
// field with `step={0.05}` shows 12% while its `step` reads 0.05. A value both below `min` and
// above `max` is outside a reversed range, such as a time input from 22:00 to 06:00, so it gets a
// sentence with no direction. The flags are the ones Base UI read when it last validated, and the
// attributes are read now, so a message names a count or hint only while the input still fails the
// same constraint.
//
// The checks read each element against its own window's constructors, so a control rendered into a
// same-origin iframe from this window's React tree is still recognized.

import type { Variables } from "@internationalized/string";

import type { enUS } from "@elmeragroup/fuse-core/components/field/intl/en-US";

import { markedControlKind } from "../../internal/control-kind";

/** A key of the `field.*` dictionary. */
type FieldStringKey = keyof typeof enUS;

/** What the resolver needs of the dictionary's formatter. */
export type FieldStrings = {
  readonly format: (key: FieldStringKey, variables?: Variables) => string;
};

/** The native `ValidityState` keys a Fuse control can raise, as Base UI copies them. */
export type ConstraintFlags = {
  readonly valueMissing: boolean;
  readonly badInput: boolean;
  readonly typeMismatch: boolean;
  readonly patternMismatch: boolean;
  readonly tooLong: boolean;
  readonly tooShort: boolean;
  readonly rangeUnderflow: boolean;
  readonly rangeOverflow: boolean;
  readonly stepMismatch: boolean;
};

/** One failed constraint key. */
type ConstraintKey = keyof ConstraintFlags;

/**
 * The order the keys are worded in when several fail at once, the order Chromium and WebKit report
 * them. A required number input holding `-` has both `badInput` and `valueMissing`, and both
 * browsers name the bad input.
 */
const CONSTRAINT_ORDER: readonly ConstraintKey[] = [
  "badInput",
  "valueMissing",
  "typeMismatch",
  "patternMismatch",
  "tooLong",
  "tooShort",
  "rangeUnderflow",
  "rangeOverflow",
  "stepMismatch",
];

/**
 * The constraint a browser reports when several fail at once.
 *
 * @param flags - The field's validity flags.
 * @returns The first failed key in the browser's order, or `undefined` when none failed.
 */
export function firstFailedConstraint(flags: ConstraintFlags): ConstraintKey | undefined {
  return CONSTRAINT_ORDER.find((candidate) => flags[candidate]);
}

/**
 * The dictionary message for the first failed constraint, in the order a browser reports them.
 *
 * @param flags - The field's validity flags.
 * @param control - The input the browser checked, or `null` when the field has none mounted.
 * @param strings - The `field.*` formatter in the active locale.
 * @returns The message in the locale, or `null` when no native constraint failed.
 */
export function constraintMessage(
  flags: ConstraintFlags,
  control: Element | null,
  strings: FieldStrings
): string | null {
  const key = firstFailedConstraint(flags);
  if (key === undefined) return null;
  const input = isInputElement(control) ? control : null;
  const type = input?.type ?? "";
  switch (key) {
    case "valueMissing":
      return strings.format(valueMissingKey(control));
    case "badInput":
      return strings.format(type === "number" ? "badInputNumber" : "invalid");
    case "typeMismatch":
      if (type === "email") return strings.format("typeMismatchEmail");
      if (type === "url") return strings.format("typeMismatchUrl");
      return strings.format("invalid");
    case "patternMismatch": {
      // An attribute that changed since Base UI validated may no longer be the one that failed.
      const hint = stillFails(control, key) ? (input?.title.trim() ?? "") : "";
      return hint === ""
        ? strings.format("patternMismatch")
        : strings.format("patternMismatchHint", { hint });
    }
    case "tooLong":
    case "tooShort": {
      const length = textLengthLimit(
        stillFails(control, key) ? control : null,
        key === "tooShort" ? "minLength" : "maxLength"
      );
      if (length === null) return strings.format("invalid");
      return key === "tooShort"
        ? strings.format("tooShort", { minLength: length })
        : strings.format("tooLong", { maxLength: length });
    }
    case "rangeUnderflow":
      return strings.format(flags.rangeOverflow ? "rangeOutside" : "rangeUnderflow");
    case "rangeOverflow":
      return strings.format("rangeOverflow");
    case "stepMismatch":
      return strings.format("invalid");
  }
}

/**
 * The `valueMissing` wording for the kind of control. Base UI's Select, Combobox and Autocomplete
 * all keep their value in a visually hidden text input, the input that carries `required`, and its
 * Switch in a hidden checkbox. Fuse's `Select.Root` and `Combobox.Root` mark theirs as a choice and
 * its `Switch` marks its own; an Autocomplete takes free text, so its input reads as a field to
 * fill out, as a NumberField's hidden `number` input does.
 */
function valueMissingKey(control: Element | null): FieldStringKey {
  if (isSelectElement(control)) return "valueMissingChoice";
  switch (control === null ? null : markedControlKind(control)) {
    case "choice":
      return "valueMissingChoice";
    case "switch":
      return "valueMissingSwitch";
    case null:
      break;
  }
  if (!isInputElement(control)) return "valueMissing";
  switch (control.type) {
    case "checkbox":
      return "valueMissingCheckbox";
    case "radio":
      return "valueMissingChoice";
    case "file":
      return "valueMissingFile";
    default:
      return "valueMissing";
  }
}

/** The control's `minlength` or `maxlength`, or `null` when it sets none. */
function textLengthLimit(control: Element | null, limit: "minLength" | "maxLength"): number | null {
  if (!isInputElement(control) && !isTextAreaElement(control)) return null;
  const value = control[limit];
  return value >= 0 ? value : null;
}

/** Whether the control's live validity still has the failed key. */
function stillFails(control: Element | null, key: ConstraintKey): boolean {
  if (isInputElement(control) || isTextAreaElement(control) || isSelectElement(control)) {
    return control.validity[key];
  }
  return false;
}

/** The element's own window, whose constructors the realm-safe checks compare against. */
function ownWindow(control: Element | null): (Window & typeof globalThis) | null {
  return control?.ownerDocument.defaultView ?? null;
}

function isInputElement(control: Element | null): control is HTMLInputElement {
  const view = ownWindow(control);
  return view !== null && control instanceof view.HTMLInputElement;
}

function isTextAreaElement(control: Element | null): control is HTMLTextAreaElement {
  const view = ownWindow(control);
  return view !== null && control instanceof view.HTMLTextAreaElement;
}

function isSelectElement(control: Element | null): control is HTMLSelectElement {
  const view = ownWindow(control);
  return view !== null && control instanceof view.HTMLSelectElement;
}
