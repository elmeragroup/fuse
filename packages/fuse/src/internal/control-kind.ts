/**
 * The mark on the hidden input of a Fuse `Select.Root`, `Combobox.Root` or `Switch`, which names
 * the kind of control it stands for. Base UI's Select, Combobox and Autocomplete each keep their
 * value in the same kind of visually hidden text input, and its Switch in a hidden checkbox, so
 * `Field.Error` cannot tell a choice from free text, or a switch from a checkbox, by the input
 * alone when it words an empty required field. The mark is an attribute on the input, so it holds
 * for every copy of this module and every realm.
 */
const CONTROL_KIND_ATTRIBUTE = "data-fuse-control";

/** A kind of control whose hidden input does not show what it is. */
export type ControlKind = "choice" | "switch";

const CONTROL_KINDS: readonly ControlKind[] = ["choice", "switch"];

/**
 * Marks the hidden input Base UI renders for a Select or Combobox. Pass it as the root's
 * `inputRef`, merged with the consumer's.
 *
 * @param input - The hidden input, or `null` when it unmounts.
 */
export function markChoiceInput(input: HTMLInputElement | null): void {
  input?.setAttribute(CONTROL_KIND_ATTRIBUTE, "choice");
}

/**
 * Marks the hidden checkbox Base UI renders for a Switch. Pass it as the root's `inputRef`, merged
 * with the consumer's.
 *
 * @param input - The hidden input, or `null` when it unmounts.
 */
export function markSwitchInput(input: HTMLInputElement | null): void {
  input?.setAttribute(CONTROL_KIND_ATTRIBUTE, "switch");
}

/**
 * The kind a mark names on the element.
 *
 * @param control - The control a field checked.
 * @returns The marked kind, or `null` for an element without a mark.
 */
export function markedControlKind(control: Element): ControlKind | null {
  if (control.localName !== "input") return null;
  const value = control.getAttribute(CONTROL_KIND_ATTRIBUTE);
  return CONTROL_KINDS.find((kind) => kind === value) ?? null;
}
