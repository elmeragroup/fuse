import { isHTMLElementNamed, isKeyboardEvent } from "./dom-node";

// These input types can submit their form on Enter. Leave other controls' key actions alone.
const implicitInputs = new Set([
  "text",
  "search",
  "url",
  "tel",
  "email",
  "password",
  "date",
  "month",
  "week",
  "time",
  "datetime-local",
  "number",
  "checkbox",
  "radio",
  "range",
]);

/**
 * Cancels repeated Enter presses that would click a form's default submit button.
 * The input and button can both live outside the form through the `form` attribute.
 *
 * @param button - The confirmation button.
 * @returns A function that removes the listener.
 */
export function guardImplicitSubmit(button: HTMLElement | null): (() => void) | undefined {
  if (!isHTMLElementNamed(button, "button")) return;
  // The input can be a sibling of the form. Listen in the button's tree, including a shadow root.
  const root = button.getRootNode();
  const guard = (event: Event) => {
    if (!isKeyboardEvent(event, button) || !event.repeat || event.key !== "Enter") return;
    const input = event.target;
    if (
      isHTMLElementNamed(input, "input") &&
      implicitInputs.has(input.type) &&
      input.form !== null &&
      input.form === button.form &&
      button.matches(":default")
    ) {
      event.preventDefault();
    }
  };
  root.addEventListener("keydown", guard, true);
  return () => root.removeEventListener("keydown", guard, true);
}
