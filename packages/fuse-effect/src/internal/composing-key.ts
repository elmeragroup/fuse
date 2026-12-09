/**
 * Whether a key belongs to an input method's composition, which owns keys such as Enter, Escape and
 * Backspace until it commits. keyCode 229 marks an input method's key, which some browsers send
 * without `isComposing`.
 *
 * @param event - The keydown or keyup.
 * @returns Whether an input method is composing.
 */
export const isComposingKey = (event: KeyboardEvent): boolean => event.isComposing || event.keyCode === 229;
