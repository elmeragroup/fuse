// The numeric filter's insertion rule, which React Fuse's Input and Fuse's Input for Effect UI both
// attach to their input's `beforeinput`.

import { isHTMLElementNamed } from "./dom-node";

/** One normalizer for the warning guards and the change handler, so they cannot drift. */
export function stripNonDigits(value: string): string {
  return value.replace(/\D/g, "");
}

/**
 * Under the numeric filter, this listener replaces an insertion that mixes digits with other
 * characters, such as a pasted `912 34 567`, with its digits before the browser applies
 * `maxlength`, so the limit counts digits rather than separators. The digits that fit land at the
 * caret, and the caret ends after them. An insertion of digits only, or of no digits at all, keeps
 * the native path, where `maxlength` still blocks a full field and the change handler strips the
 * rest. So do a read-only or disabled input, to which Chromium still sends `beforeinput` before it
 * refuses the edit, an input type without a selection API, such as `email`, where `setRangeText` throws, and
 * an insertion another listener has already canceled. A host veto has to run before this
 * listener, in the capture phase or on the input before it mounts. Once this listener has run,
 * it has canceled the event and inserted the digits.
 */
export function insertDigitsOnly(event: InputEvent): void {
  const input = event.currentTarget;
  if (
    !isHTMLElementNamed(input, "input") ||
    !event.cancelable ||
    event.defaultPrevented ||
    !event.inputType.startsWith("insert")
  ) {
    return;
  }
  const start = input.selectionStart;
  const end = input.selectionEnd;
  if (input.readOnly || input.disabled || start === null || end === null) {
    return;
  }
  const inserted = event.data ?? event.dataTransfer?.getData("text/plain") ?? "";
  const digits = stripNonDigits(inserted);
  if (digits === "" || digits === inserted) {
    return;
  }
  event.preventDefault();
  const room = input.maxLength < 0 ? digits.length : input.maxLength - input.value.length + (end - start);
  const accepted = digits.slice(0, Math.max(0, room));
  if (accepted === "") {
    return;
  }
  input.setRangeText(accepted, start, end, "end");
  // setRangeText fires no input event; React, Base UI and Effect UI's host read the edit from this one.
  input.dispatchEvent(
    new InputEvent("input", { bubbles: true, composed: true, inputType: event.inputType, data: accepted })
  );
}
