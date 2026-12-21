// The causes that several components' parity cases share: Base UI's and the kit's wording for the
// field, the modal and the dialog parts that more than one Fuse component draws.

/** Base UI's Field names its control by id; the kit's labels it with `<label for>`. */
export const LABELLED_BY =
  "Base UI's Field names its control with aria-labelledby; the kit's Field uses <label for> on the control, so the accessible name is the same";

/** Where a Field label's `for` points beside a control whose root is not its input. */
export const LABEL_FOR =
  "Base UI's Field.Label points `for` at the control's hidden input and the root takes aria-labelledby; the kit's label points `for` at the control's native <button>, so the accessible name is the same";

/** How each library keeps the page outside a modal out of reach. */
export const BASE_UI_MODAL =
  "Base UI marks the page outside a modal with aria-hidden and data-base-ui-inert; the kit makes it inert and writes no marker";

/** The kit's `aria-modal` on a modal popup. */
export const KIT_ARIA_MODAL =
  "the kit marks a modal popup aria-modal; Base UI hides the rest of the page with aria-hidden instead";

/** Base UI's marker on a trigger. */
export const BASE_UI_TRIGGER = "Base UI's own marker for its trigger";

/** The kit's marker on a trigger. */
export const KIT_TRIGGER = "the kit's marker that pairs a trigger with its popup";

/** Base UI's marker on a portal. */
export const BASE_UI_PORTAL = "Base UI's own marker for its portal";

/** The kit's marker on a portal. */
export const KIT_PORTAL = "the kit's marker for its portal, a manual popover in the top layer";

/** The kit's marker on a backdrop. */
export const KIT_BACKDROP = "the kit's marker for its backdrop";

/** The layer each library draws over the page in a modal's portal. */
export const SCRIM_LAYER =
  "both draw a layer over the page in the portal: Base UI's internal backdrop as its first child, the kit's blocker as its last, beneath the popup at z-index -2";

/** Base UI's focus guards around a modal popup. */
export const FOCUS_GUARDS =
  "Base UI's focus guards around the popup; the kit draws none, and row D shows Tab still stays inside";

/**
 * React Fuse's form, submitted to validate a required field, focuses it; the Effect consumer passes
 * `invalid`. Base UI writes `data-focused` only while the window has focus.
 */
export const SUBMIT_FOCUS =
  "React Fuse's Form focuses the first invalid control after the submit that validates the field; the Effect consumer passes `invalid` with no submit, so nothing takes focus";

/** Base UI's marker on a focus target. */
export const BASE_UI_FOCUSABLE = "Base UI's own marker for a focus target";

/** Base UI's checkbox root against the kit's. */
export const CHECKBOX_BUTTON =
  "Base UI's checkbox root is a <span> with a sibling hidden input; the kit's is a native <button> with its input inside, which also lets a <label for> or a wrapping <label> name it";

/** How each library reports a disabled checkbox. */
export const CHECKBOX_DISABLED =
  "a <span> cannot be disabled natively, so Base UI writes aria-disabled; the kit's <button> carries the native disabled";

/** The kit's indicator, hidden from the accessibility tree. */
export const CHECKBOX_INDICATOR_HIDDEN =
  "the kit hides the indicator from the accessibility tree; Base UI's indicator is a bare span holding an aria-hidden glyph";

/** The kit's indicator, kept while unchecked. */
export const CHECKBOX_INDICATOR_KEPT =
  "Base UI unmounts the indicator of an unchecked box; the kit keeps it wherever the view draws it, and Fuse draws no glyph in it while unchecked";

/** Where each library keeps a checkbox's form value. */
export const CHECKBOX_INPUT =
  "Base UI draws a visually hidden checkbox input beside every root; the kit draws an <input type=hidden> inside the button, and only while the box submits a value";

/** Base UI's hidden checkbox input, hidden from assistive technology. */
export const CHECKBOX_INPUT_HIDDEN =
  "Base UI's input is a visually hidden checkbox it hides from assistive technology; the kit's is an <input type=hidden>, which has no role";

/** Base UI's Field marks a checked control filled. */
export const CHECKBOX_FILLED =
  "Base UI's Field marks a checked control, its parts and its Field.Item filled; the kit's Field takes `filled` from the consumer, and these checkboxes sit in none";

/** A label around a checkbox, against Base UI's `for` on its hidden input. */
export const CHECKBOX_WRAPPING_LABEL =
  "Base UI's Field.Label points `for` at the checkbox's hidden input and the root takes aria-labelledby; the kit's checkbox is named by the <label> around it, so the accessible name is the same";

/** Base UI's radio against the kit's. */
export const RADIO_BUTTON =
  "Base UI's radio is a <span role=radio> with a hidden radio input beside it; the kit's is a native <button role=radio>";

/** How each library reports a disabled radio. */
export const RADIO_DISABLED =
  "a <span> cannot be disabled natively, so Base UI writes aria-disabled; the kit's <button> carries the native disabled";

/** A label around a radio, against Base UI's aria-labelledby. */
export const RADIO_WRAPPING_LABEL =
  "Base UI names the radio with aria-labelledby on its Field label; the kit's button sits inside the row's <label>, which names it, so the accessible name is the same";

/** The kit's radio indicator, hidden from the accessibility tree. */
export const RADIO_INDICATOR_HIDDEN =
  "the kit hides the indicator from the accessibility tree; Base UI's indicator is a bare span";

/** Base UI's Field marks a radio group with a value filled. */
export const RADIO_FILLED =
  "Base UI's Field marks a group with a value filled and passes it to every part; the kit's RadioGroup writes no data-filled";

/** How each library states that an enabled toggle in a group is enabled. */
export const TOGGLE_ENABLED =
  "Base UI's Toggle inside a group writes aria-disabled=\"false\" on an enabled item; the kit's item writes aria-disabled only to remove it, and the native disabled carries the state";
