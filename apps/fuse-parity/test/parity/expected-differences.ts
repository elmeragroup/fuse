// The reviewed differences between React Fuse's parts and @elmeragroup/fuse-effect's, each with its cause. Row F
// gates on Fuse's own parts and fails on a gated difference missing from `EXPECTED_DIFFERENCES` and
// on an entry there no longer found, so each change is a decision. `RECORDED_CAUSES` explains the
// ungated ones in `.artifacts/parity.md` and gates nothing.

const SPAN_TRACK =
  "Base UI's switch root is a <span> with a sibling hidden input; the kit's is a native <button>, which also lets a <label for> name it";
const LABELLED_BY =
  "Base UI's Field names its control with aria-labelledby; the kit's Field uses <label for> on the control, so the accessible name is the same";
const THUMB_HIDDEN = "the kit hides the thumb from the accessibility tree; Base UI's thumb is a bare span";
const BASE_UI_MODAL =
  "Base UI marks the page outside a modal with aria-hidden and data-base-ui-inert; the kit makes it inert and writes no marker";

/** Each gated difference, keyed as row F prints it, with its cause. */
export const EXPECTED_DIFFERENCES = {
  "switch/off switch: tag span (React) / button (Effect)": SPAN_TRACK,
  "switch/on switch: tag span (React) / button (Effect)": SPAN_TRACK,
  "switch/disabled switch: tag span (React) / button (Effect)": SPAN_TRACK,
  "switch/invalid switch: tag span (React) / button (Effect)": SPAN_TRACK,
  'switch/off switch: aria-labelledby="→field-label" only in React': LABELLED_BY,
  'switch/on switch: aria-labelledby="→field-label" only in React': LABELLED_BY,
  'switch/disabled switch: aria-labelledby="→field-label" only in React': LABELLED_BY,
  'switch/invalid switch: aria-labelledby="→field-label" only in React': LABELLED_BY,
  'switch/off switch-thumb: aria-hidden="true" only in Effect': THUMB_HIDDEN,
  'switch/on switch-thumb: aria-hidden="true" only in Effect': THUMB_HIDDEN,
  'switch/disabled switch-thumb: aria-hidden="true" only in Effect': THUMB_HIDDEN,
  'switch/invalid switch-thumb: aria-hidden="true" only in Effect': THUMB_HIDDEN,
  'switch/invalid switch-thumb: data-invalid="" only in React':
    "Base UI passes the Field's state to the thumb; the kit's Field writes it on the control only",
  'switch/disabled switch: aria-disabled="true" only in React':
    "a <span> cannot be disabled natively, so Base UI writes aria-disabled; the kit's <button> carries the native disabled",
  'text-field/valid input: aria-labelledby="→field-label" only in React': LABELLED_BY,
  'text-field/invalid input: aria-labelledby="→field-label" only in React': LABELLED_BY,
  'dialog/open dialog-overlay: aria-hidden="true" only in React': BASE_UI_MODAL,
  'dialog/open dialog-content: aria-modal="true" only in Effect':
    "the kit marks a modal popup aria-modal; Base UI hides the rest of the page with aria-hidden instead",
} satisfies Readonly<Record<string, string>>;

/**
 * The causes of the ungated differences that row F has seen: Base UI's and the kit's own markers,
 * and the elements without a `data-slot`. The record prints them; nothing fails on them.
 */
export const RECORDED_CAUSES = {
  "switch/on switch > input: 0 in React, 1 in Effect":
    "the kit keeps the form value in a hidden input inside the button, and only while it submits one; Base UI's input is the track's sibling",
  'switch/on switch: data-filled="" only in React':
    "Base UI's Field marks a checked control filled; the kit's Field takes `filled` from the consumer, and the fixture passes none",
  'switch/on switch-thumb: data-filled="" only in React':
    "Base UI passes the Field's state to the thumb; the kit's Field writes it on the control only",
  'accordion/open accordion-item: data-hidden="" only in React':
    "Base UI writes data-hidden on a closed item's root, header and trigger; the kit writes data-closed only, as both do",
  'accordion/open accordion-header: data-hidden="" only in React':
    "Base UI writes data-hidden on a closed item's root, header and trigger; the kit writes data-closed only, as both do",
  'accordion/open accordion-trigger: data-hidden="" only in React':
    "Base UI writes data-hidden on a closed item's root, header and trigger; the kit writes data-closed only, as both do",
  'dialog/open dialog-overlay: data-base-ui-inert="" only in React': BASE_UI_MODAL,
  'dialog/open dialog-portal > div: aria-hidden="true" only in React': BASE_UI_MODAL,
  'dialog/open dialog-portal > div: data-base-ui-inert="" only in React': BASE_UI_MODAL,
  'dialog/open dialog-trigger: data-base-ui-click-trigger="" only in React':
    "Base UI's own marker for its trigger",
  'dialog/open dialog-trigger: data-dialog-trigger="→dialog-content" only in Effect':
    "the kit's marker that pairs a trigger with its popup",
  'dialog/trigger-button dialog-trigger: data-base-ui-click-trigger="" only in React':
    "Base UI's own marker for its trigger",
  'dialog/trigger-button dialog-trigger: data-dialog-trigger="→?" only in Effect':
    "the kit's marker that pairs a trigger with its popup, which a closed dialog does not render",
  'dialog/open dialog-portal: data-base-ui-portal="" only in React': "Base UI's own marker for its portal",
  'dialog/open dialog-portal: data-dialog-portal="→dialog-content" only in Effect':
    "the kit's marker for its portal, a manual popover in the top layer",
  'dialog/open dialog-overlay: data-dialog-backdrop="→dialog-content" only in Effect':
    "the kit's marker for its backdrop",
  'dialog/open dialog-portal > div: data-dialog-blocker="" only in Effect':
    "both draw a layer over the page in the portal: Base UI's internal backdrop as its first child, the kit's blocker as its last, beneath the popup at z-index -2",
  "dialog/open dialog-portal > span: 2 in React, 0 in Effect":
    "Base UI's focus guards around the popup; the kit draws none, and row D shows Tab still stays inside",
  'dialog/open dialog-content: data-base-ui-focusable="" only in React':
    "Base UI's own marker for a focus target",
} satisfies Readonly<Record<string, string>>;
