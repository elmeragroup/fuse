/**
 * Where an edit leaves the caret in the display the editor makes of it. The editor keeps each end
 * of the selection as the digits and `+` signs after it, which the new display keeps even where
 * its separators or prefix change. Offsets are UTF-16 indices, as `setSelectionRange` takes them.
 */

/** A selection direction, as `HTMLInputElement.selectionDirection` reports it. */
export type PhoneSelectionDirection = "forward" | "backward" | "none";

/** One change to the input's text, read from the input after the browser applied it. */
export type PhoneEdit = {
  /** The input's value after the change. */
  readonly value: string;
  /** The input's `selectionStart` after the change. */
  readonly selectionStart: number | null;
  /** The input's `selectionEnd` after the change. */
  readonly selectionEnd: number | null;
  /** The input's `selectionDirection` after the change. */
  readonly selectionDirection: PhoneSelectionDirection | null;
  /** The `inputType` of the change's `InputEvent`, or `null` for any other event. */
  readonly inputType: string | null;
};

/** A selection as UTF-16 offsets into the display, as `setSelectionRange` takes them. */
export type PhoneSelection = {
  /** The offset of the selection's start. */
  readonly start: number;
  /** The offset of the selection's end. */
  readonly end: number;
  /** The selection's direction, when the edit reported one. */
  readonly direction: PhoneSelectionDirection | null;
};

/** Which side of the separators between two digits a caret takes. */
type CaretSide =
  /** Right after the digit before it, as after typing or Backspace. */
  | "afterPrevious"
  /** Right before the digit after it, so a forward Delete reaches that digit. */
  | "beforeNext";

/** Edits that remove what follows the caret, so it waits before the next digit. */
const FORWARD_DELETIONS = new Set([
  "deleteContentForward",
  "deleteWordForward",
  "deleteSoftLineForward",
  "deleteHardLineForward",
  "deleteByCut",
]);

/** A character a caret position counts: a digit or `+`. */
const SIGNIFICANT_REGEX = /[\d+]/;

/**
 * Where `change` leaves the caret in `display`, the display the editor made of the input's value. A
 * forward deletion leaves it before the next digit, any other edit after the previous one.
 *
 * @param change - The input's value and selection after the change.
 * @param display - The display the editor made of `change.value`.
 * @returns The selection in `display`, or `null` when the display is the value as typed or the
 * input reported no selection.
 */
export function editSelection(
  { value, selectionStart, selectionEnd, selectionDirection, inputType }: PhoneEdit,
  display: string
): PhoneSelection | null {
  if (display === value || selectionStart === null || selectionEnd === null) return null;
  const side: CaretSide =
    inputType !== null && FORWARD_DELETIONS.has(inputType) ? "beforeNext" : "afterPrevious";
  return {
    start: caretOffset(display, significantAfter(value, selectionStart), side),
    end: caretOffset(display, significantAfter(value, selectionEnd), side),
    direction: selectionDirection,
  };
}

function significantOffsets(text: string): number[] {
  const offsets: number[] = [];
  for (let index = 0; index < text.length; index += 1) {
    if (SIGNIFICANT_REGEX.test(text.charAt(index))) offsets.push(index);
  }
  return offsets;
}

/** How many digits and `+` signs follow `offset` in `text`. */
function significantAfter(text: string, offset: number): number {
  return significantOffsets(text).filter((index) => index >= offset).length;
}

/**
 * The offset in `text` with `after` digits or `+` signs after it, on the given side. Offsets
 * are UTF-16 indices, as `setSelectionRange` takes them.
 */
function caretOffset(text: string, after: number, side: CaretSide): number {
  const offsets = significantOffsets(text);
  const before = offsets.length - after;
  if (side === "beforeNext") {
    return offsets[Math.max(0, before)] ?? text.length;
  }
  const previous = before > 0 ? offsets[Math.min(before, offsets.length) - 1] : undefined;
  return previous === undefined ? 0 : previous + 1;
}
