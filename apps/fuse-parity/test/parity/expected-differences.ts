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

const KIT_ARIA_MODAL =
  "the kit marks a modal popup aria-modal; Base UI hides the rest of the page with aria-hidden instead";
const BASE_UI_TRIGGER = "Base UI's own marker for its trigger";
const KIT_TRIGGER = "the kit's marker that pairs a trigger with its popup";
const BASE_UI_PORTAL = "Base UI's own marker for its portal";
const KIT_PORTAL = "the kit's marker for its portal, a manual popover in the top layer";
const KIT_BACKDROP = "the kit's marker for its backdrop";
const SCRIM_LAYER =
  "both draw a layer over the page in the portal: Base UI's internal backdrop as its first child, the kit's blocker as its last, beneath the popup at z-index -2";
const FOCUS_GUARDS =
  "Base UI's focus guards around the popup; the kit draws none, and row D shows Tab still stays inside";
const BASE_UI_FOCUSABLE = "Base UI's own marker for a focus target";
const KIT_DRAWER =
  "the kit's marker that pairs a drawer's popup and backdrop, a generated key that no element carries as its id";

const KIT_INDICATOR_CHECKED =
  "the kit writes the item's checked state on its indicator too, which stays hidden from assistive technology; Base UI writes it on the item only, as both do";

const KIT_MENU_ITEM = "the kit's marker that keys an item by its value";
const KIT_MENU_ACTIVE = "the kit's marker for the trigger the menu is open for";
const KIT_MENU_POPUP = "the kit's marker for a menu popup";
const BASE_UI_ROOT_OWNER = "Base UI's marker that ties a menu popup to its root menu";

const MENU_PORTAL =
  "React Fuse portals each menu's popup into its theme scope through a slotted portal; the kit's positioner is the element in the top layer, drawn in place, so there is no portal";
const MENU_PORTAL_INSIDE =
  "the elements Base UI draws in a menu's portal: its positioner, its internal backdrop and its focus guards. The kit's positioner is drawn in place with no portal";

/** Base UI's own test for an Apple platform, where it expects VoiceOver (`@base-ui/utils/platform`). */
const APPLE_PLATFORM = /^(mac|i(os$|p))/.test(navigator.platform.toLowerCase());

const NAVIGATION_POPUP_PORTAL =
  "React Fuse portals the navigation menu's positioner and popup into its theme scope; the kit draws its portal, a manual popover in the top layer, and the positioner inside the root, after the list";
const BASE_UI_OPEN_ROOT =
  "Base UI marks its root, list and open content while a panel is open; the recipe reads none of them";
const KIT_NAVIGATION_SCOPE =
  "the kit's marker that scopes the list's triggers and links, and the root, to one menu, for its arrow keys and its hover and focus watch";
const KIT_NAVIGATION_TRIGGER = "the kit's marker that names the item a trigger opens";

const NAVIGATION_POPUP_TAG =
  "Base UI's popup is a second <nav>, portaled out of the root; the kit's is a <div> inside the root, the one landmark, which names the panel's links already";
const NAVIGATION_TRIGGER_DISABLED =
  "Base UI writes aria-disabled on every trigger; the kit writes none on an enabled trigger and `disabled` on a disabled one, so the trigger's state reads the same";
const NAVIGATION_NESTED_ROOT =
  "Base UI renders a Root nested in a panel as a <div>; the kit's root is always a <nav>, so the submenu is a second landmark, which the consumer names, here after the trigger whose panel holds it";

const BASE_UI_PRESSED = "Base UI's marker for a trigger pressed by the last click; the recipe reads none";
const BASE_UI_NESTED = "Base UI's marker on a Root nested in a panel; the recipe reads none";
const NAVIGATION_TRIGGER_GUARDS =
  "Base UI's focus guards around each open trigger and the span that owns its portaled content for assistive technology; the kit draws none and bridges Tab between the trigger and the panel itself";
const NAVIGATION_PANEL_GUARDS =
  "Base UI's focus guards around each open panel, which carry Tab between it and its trigger; the kit draws none and moves focus itself";
const FUSE_INLINE_SCOPE =
  "Fuse's inline menu's marker that scopes its list's triggers and links, and its viewport, to one menu, for its arrow keys and its Tab order";
const FUSE_INLINE_TRIGGER = "Fuse's inline menu's marker that names the item a trigger shows";

/** The menu cases' entries for both states, as row F keys them. */
const forMenuStates = (line: string, cause: string): Readonly<Record<string, string>> =>
  Object.fromEntries(["open", "submenu"].map((state) => [`dropdown-menu/${state} ${line}`, cause]));

/** The variants the alert dialog's parity case opens. */
const ALERT_VARIANTS = ["destructive", "neutral"] as const;

/**
 * The entries for the parts that row F numbers because they share a key, such as
 * `navigation-menu/open navigation-menu-trigger #2`, with one cause.
 */
const forParts = (
  key: string,
  parts: ReadonlyArray<number>,
  detail: string,
  cause: string
): Readonly<Record<string, string>> =>
  Object.fromEntries(parts.map((part) => [`${key} #${String(part)}: ${detail}`, cause]));

/** The number of each part from the first to `count`. */
const upTo = (count: number): ReadonlyArray<number> => Array.from({ length: count }, (_, index) => index + 1);

/** How many triggers each navigation menu case draws. */
const NAVIGATION_TRIGGERS = { open: 2, nested: 4, inline: 4 } as const;

/** The same entry for each alert dialog variant, as row F keys it. */
const forAlertVariants = (line: string, cause: string): Readonly<Record<string, string>> =>
  Object.fromEntries(ALERT_VARIANTS.map((variant) => [`alert-dialog/${variant} ${line}`, cause]));

/** Each gated difference, keyed as row F prints it, with its cause. */
export const EXPECTED_DIFFERENCES = {
  "navigation-menu/open navigation-menu-popup: tag nav (React) / div (Effect)": NAVIGATION_POPUP_TAG,
  "navigation-menu/inline navigation-menu-popup: tag nav (React) / div (Effect)": NAVIGATION_POPUP_TAG,
  ...forParts(
    "navigation-menu/nested navigation-menu-popup",
    [1, 2],
    "tag nav (React) / div (Effect)",
    NAVIGATION_POPUP_TAG
  ),
  ...Object.fromEntries(
    Object.entries(NAVIGATION_TRIGGERS).flatMap(([state, count]) =>
      Object.entries(
        forParts(
          `navigation-menu/${state} navigation-menu-trigger`,
          upTo(count),
          'aria-disabled="false" only in React',
          NAVIGATION_TRIGGER_DISABLED
        )
      )
    )
  ),
  "navigation-menu/nested navigation-menu #2: tag div (React) / nav (Effect)": NAVIGATION_NESTED_ROOT,
  'navigation-menu/nested navigation-menu #2: aria-label="Products" only in Effect': NAVIGATION_NESTED_ROOT,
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
  // The alert dialog draws Dialog's parts on the kit's dialog, so it differs where Dialog does.
  ...forAlertVariants('dialog-overlay: aria-hidden="true" only in React', BASE_UI_MODAL),
  ...forAlertVariants('dialog-content: aria-modal="true" only in Effect', KIT_ARIA_MODAL),
  // The sheet is the kit's drawer, a dialog, so it differs where Dialog does.
  'sheet/open sheet-overlay: aria-hidden="true" only in React': BASE_UI_MODAL,
  'sheet/open sheet-content: aria-modal="true" only in Effect': KIT_ARIA_MODAL,
  // The dropdown menu's items, groups, labels and state attributes match, apart from where the two
  // libraries' menus differ.
  ...forMenuStates(
    'dropdown-menu-checkbox-item-indicator: aria-checked="true" only in Effect',
    KIT_INDICATOR_CHECKED
  ),
  ...forMenuStates(
    'dropdown-menu-radio-item-indicator: aria-checked="true" only in Effect',
    KIT_INDICATOR_CHECKED
  ),
  "dropdown-menu/open dropdown-menu-portal: 1 in React, 0 in Effect": MENU_PORTAL,
  "dropdown-menu/submenu dropdown-menu-portal: 2 in React, 0 in Effect": MENU_PORTAL,
  "dropdown-menu/open dropdown-menu-sub-content: 0 in React, 1 in Effect":
    "the kit keeps a closed submenu's positioner and popup in the page, as a hidden popover; Base UI unmounts them",
  "dropdown-menu/open dropdown-menu-item: 3 in React, 4 in Effect":
    "the closed submenu's item, Team, inside the popup the kit keeps hidden in the page",
  ...(APPLE_PLATFORM && {
    'dropdown-menu/submenu dropdown-menu-sub-trigger: aria-expanded="true" only in Effect':
      "the kit marks a submenu trigger expanded while its submenu is open. On an Apple platform Base UI drops aria-expanded from a submenu opened from the keyboard, so VoiceOver announces the submenu's first item, and writes aria-haspopup only; elsewhere both write it",
  }),
  'dropdown-menu/submenu dropdown-menu-sub-trigger: data-highlighted="" only in Effect':
    "the kit keeps the sub-trigger highlighted while focus is in its submenu; Base UI moves the highlight there. The recipe fills an open sub-trigger from data-popup-open, which both write",
  // The toasts' roles, labels, statuses, placement and stack state match, apart from how each
  // library keeps a toast's copy from being announced twice.
  'toast/stack toast-root #1: aria-hidden="true" only in React':
    "Base UI hides a high-priority toast from assistive technology until it has focus, since its copy is announced in the assertive region; the kit keeps the alertdialog exposed and turns off its live announcement with aria-live=off",
  'toast/stack toast-root #1: aria-live="off" only in Effect':
    "the kit's way of keeping the polite viewport from announcing a high-priority toast that the assertive region already announced; Base UI hides the toast with aria-hidden instead",
  ...forParts(
    "toast/stack toast-close",
    [1, 2],
    'aria-hidden="true" only in React',
    "Base UI hides a toast's close button from assistive technology while the stack is collapsed and the button has no focus; the kit leaves it exposed"
  ),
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
  'accordion/open accordion-item #2: data-hidden="" only in React':
    "Base UI writes data-hidden on a closed item's root, header and trigger; the kit writes data-closed only, as both do",
  'accordion/open accordion-header #2: data-hidden="" only in React':
    "Base UI writes data-hidden on a closed item's root, header and trigger; the kit writes data-closed only, as both do",
  'accordion/open accordion-trigger #2: data-hidden="" only in React':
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
  ...forAlertVariants('alert-dialog-trigger: data-base-ui-click-trigger="" only in React', BASE_UI_TRIGGER),
  ...forAlertVariants(
    'alert-dialog-trigger: data-dialog-trigger="→dialog-content" only in Effect',
    KIT_TRIGGER
  ),
  ...forAlertVariants('dialog-content: data-base-ui-focusable="" only in React', BASE_UI_FOCUSABLE),
  ...forAlertVariants('dialog-overlay: data-base-ui-inert="" only in React', BASE_UI_MODAL),
  ...forAlertVariants('dialog-overlay: data-dialog-backdrop="→dialog-content" only in Effect', KIT_BACKDROP),
  ...forAlertVariants('dialog-portal > div: aria-hidden="true" only in React', BASE_UI_MODAL),
  ...forAlertVariants('dialog-portal > div: data-base-ui-inert="" only in React', BASE_UI_MODAL),
  ...forAlertVariants('dialog-portal > div: data-dialog-blocker="" only in Effect', SCRIM_LAYER),
  ...forAlertVariants("dialog-portal > span: 2 in React, 0 in Effect", FOCUS_GUARDS),
  ...forAlertVariants('dialog-portal: data-base-ui-portal="" only in React', BASE_UI_PORTAL),
  ...forAlertVariants('dialog-portal: data-dialog-portal="→dialog-content" only in Effect', KIT_PORTAL),
  // The sheet: Dialog's markers, the kit's drawer markers, and Base UI's focus guards, which the
  // Drawer draws inside its viewport.
  'sheet/open sheet-trigger: data-base-ui-click-trigger="" only in React': BASE_UI_TRIGGER,
  'sheet/open sheet-trigger: data-dialog-trigger="→sheet-content" only in Effect': KIT_TRIGGER,
  'sheet/open sheet-content: data-base-ui-focusable="" only in React': BASE_UI_FOCUSABLE,
  'sheet/open sheet-content: data-drawer-popup="→?" only in Effect': KIT_DRAWER,
  'sheet/open sheet-overlay: data-base-ui-inert="" only in React': BASE_UI_MODAL,
  'sheet/open sheet-overlay: data-dialog-backdrop="→sheet-content" only in Effect': KIT_BACKDROP,
  'sheet/open sheet-overlay: data-drawer-backdrop="→?" only in Effect': KIT_DRAWER,
  'sheet/open sheet-portal > div: aria-hidden="true" only in React': BASE_UI_MODAL,
  'sheet/open sheet-portal > div: data-base-ui-inert="" only in React': BASE_UI_MODAL,
  'sheet/open sheet-portal > div: data-dialog-blocker="" only in Effect': SCRIM_LAYER,
  'sheet/open sheet-portal: data-base-ui-portal="" only in React': BASE_UI_PORTAL,
  'sheet/open sheet-portal: data-dialog-portal="→sheet-content" only in Effect': KIT_PORTAL,
  "sheet/open sheet-viewport > span: 2 in React, 0 in Effect": FOCUS_GUARDS,
  // The popover is the kit's non-modal dialog: no scrim, no aria-modal and no focus guards, so only
  // the two libraries' own markers differ.
  'popover/open popover-trigger: data-base-ui-click-trigger="" only in React': BASE_UI_TRIGGER,
  'popover/open popover-trigger: data-dialog-trigger="→popover-content" only in Effect': KIT_TRIGGER,
  'popover/open popover-content: data-base-ui-focusable="" only in React': BASE_UI_FOCUSABLE,
  // PopoverInfoButton is Popover's: its trigger as a Button, the popup's name, the body and the
  // arrow match, and only the two libraries' markers differ.
  'popover-info-button/open popover-trigger: data-base-ui-click-trigger="" only in React': BASE_UI_TRIGGER,
  'popover-info-button/open popover-trigger: data-dialog-trigger="→popover-content" only in Effect':
    KIT_TRIGGER,
  'popover-info-button/open popover-content: data-base-ui-focusable="" only in React': BASE_UI_FOCUSABLE,
  // The tooltip's role, its description and its side match. Only the two libraries' own markers differ.
  'tooltip/open tooltip-trigger: data-base-ui-tooltip-trigger="" only in React': BASE_UI_TRIGGER,
  'tooltip/open tooltip-trigger: data-tooltip-trigger="→?" only in Effect':
    "the kit's marker that pairs a trigger with its tooltip, a generated key that no element carries as its id",
  'tooltip/open tooltip-content: data-base-ui-focusable="" only in React': BASE_UI_FOCUSABLE,
  // The dropdown menu: the two libraries' own markers, and where each draws a submenu.
  ...Object.fromEntries(
    [
      ["dropdown-menu-item #1", "profile"],
      ["dropdown-menu-item #2", "settings"],
      ["dropdown-menu-item #3", "logout"],
      ["dropdown-menu-checkbox-item", "toolbar"],
      ["dropdown-menu-radio-item #1", "status"],
      ["dropdown-menu-radio-item #2", "panel"],
      ["dropdown-menu-link-item", "billing"],
      ["dropdown-menu-sub-trigger", "more"],
    ].flatMap(([slot, value]) =>
      Object.entries(forMenuStates(`${slot}: data-menu-item="${value}" only in Effect`, KIT_MENU_ITEM))
    )
  ),
  'dropdown-menu/submenu dropdown-menu-item #4: data-menu-item="team" only in Effect': KIT_MENU_ITEM,
  ...forMenuStates(
    'dropdown-menu-trigger: data-menu-trigger="→dropdown-menu-content" only in Effect',
    KIT_TRIGGER
  ),
  ...forMenuStates(
    'dropdown-menu-sub-trigger: data-menu-trigger="→dropdown-menu-sub-content" only in Effect',
    KIT_TRIGGER
  ),
  ...forMenuStates('dropdown-menu-trigger: data-menu-active="" only in Effect', KIT_MENU_ACTIVE),
  'dropdown-menu/submenu dropdown-menu-sub-trigger: data-menu-active="" only in Effect': KIT_MENU_ACTIVE,
  ...forMenuStates('dropdown-menu-trigger: data-base-ui-inert="" only in React', BASE_UI_MODAL),
  ...forMenuStates('dropdown-menu-content: data-menu-popup="" only in Effect', KIT_MENU_POPUP),
  'dropdown-menu/submenu dropdown-menu-sub-content: data-menu-popup="" only in Effect': KIT_MENU_POPUP,
  ...forMenuStates('dropdown-menu-content: data-base-ui-focusable="" only in React', BASE_UI_FOCUSABLE),
  'dropdown-menu/submenu dropdown-menu-sub-content: data-base-ui-focusable="" only in React':
    BASE_UI_FOCUSABLE,
  ...forMenuStates('dropdown-menu-content: data-rootownerid="→?" only in React', BASE_UI_ROOT_OWNER),
  'dropdown-menu/submenu dropdown-menu-sub-content: data-rootownerid="→?" only in React': BASE_UI_ROOT_OWNER,
  ...forMenuStates(
    "dropdown-menu-content > div: 0 in React, 2 in Effect",
    "the fixture's element around the submenu's view and the submenu's positioner, which the kit draws in place inside the parent's popup; Base UI portals the submenu out of it"
  ),
  "dropdown-menu/open dropdown-menu-portal > div: 2 in React, 0 in Effect": MENU_PORTAL_INSIDE,
  "dropdown-menu/open dropdown-menu-portal > span: 2 in React, 0 in Effect": MENU_PORTAL_INSIDE,
  "dropdown-menu/submenu dropdown-menu-portal > div: 3 in React, 0 in Effect": MENU_PORTAL_INSIDE,
  "dropdown-menu/submenu dropdown-menu-portal > span: 4 in React, 0 in Effect": MENU_PORTAL_INSIDE,
  "dropdown-menu/submenu dropdown-menu-content > span: 3 in React, 0 in Effect":
    "Base UI's focus guards around an open submenu; the kit draws none",
  'dropdown-menu/submenu dropdown-menu-sub-trigger: data-tabindex="0" only in React':
    "Base UI's own record of the sub-trigger's tab stop",
  'select/open select-content: data-base-ui-focusable="" only in React': BASE_UI_FOCUSABLE,
  'select/open select-trigger: data-base-ui-inert="" only in React':
    "Base UI's marker on the page outside its modal popup, which includes the trigger; the kit writes no marker",
  'select/open select-item > span: data-selected="" only in React':
    "Base UI passes the item's selected state to its indicator; the kit draws the indicator only while the item is selected and marks the item alone",
  ...forParts(
    "select/open select-item > div",
    upTo(4),
    'data-select-item-text="" only in Effect',
    "the kit's marker for an option's text, which it lines up with the trigger's value when the popup opens over the trigger"
  ),
  'select/open select-value: data-select-value="" only in Effect':
    "the kit's marker for the trigger's value, which it lines up with the selected option's text",
  "navigation-menu/open navigation-menu > div: 0 in React, 2 in Effect": NAVIGATION_POPUP_PORTAL,
  "navigation-menu/nested navigation-menu > div: 0 in React, 4 in Effect": NAVIGATION_POPUP_PORTAL,
  "navigation-menu/inline navigation-menu > div: 0 in React, 2 in Effect": NAVIGATION_POPUP_PORTAL,
  // The open case draws one root, list and panel; the nested and inline cases draw two of each.
  'navigation-menu/open navigation-menu: data-open="" only in React': BASE_UI_OPEN_ROOT,
  'navigation-menu/open navigation-menu-list: data-open="" only in React': BASE_UI_OPEN_ROOT,
  'navigation-menu/open navigation-menu-content: data-open="" only in React': BASE_UI_OPEN_ROOT,
  'navigation-menu/open navigation-menu: data-navigation-menu="→?" only in Effect': KIT_NAVIGATION_SCOPE,
  ...Object.fromEntries(
    ["nested", "inline"].flatMap((state) =>
      ["navigation-menu", "navigation-menu-list", "navigation-menu-content"].flatMap((slot) =>
        Object.entries(
          forParts(
            `navigation-menu/${state} ${slot}`,
            [1, 2],
            'data-open="" only in React',
            BASE_UI_OPEN_ROOT
          )
        )
      )
    )
  ),
  ...forParts(
    "navigation-menu/nested navigation-menu",
    [1, 2],
    'data-navigation-menu="→?" only in Effect',
    KIT_NAVIGATION_SCOPE
  ),
  // The inline case's second root is Fuse's inline menu, which writes its own scope marker.
  'navigation-menu/inline navigation-menu #1: data-navigation-menu="→?" only in Effect': KIT_NAVIGATION_SCOPE,
  ...Object.fromEntries(
    Object.entries(NAVIGATION_TRIGGERS).flatMap(([state, count]) =>
      Object.entries(
        forParts(
          `navigation-menu/${state} navigation-menu-trigger`,
          upTo(count),
          'data-base-ui-navigation-menu-trigger="" only in React',
          BASE_UI_TRIGGER
        )
      )
    )
  ),
  ...forParts(
    "navigation-menu/open navigation-menu-trigger",
    [1, 2],
    'data-navigation-item="→?" only in Effect',
    KIT_NAVIGATION_SCOPE
  ),
  ...forParts(
    "navigation-menu/nested navigation-menu-trigger",
    upTo(4),
    'data-navigation-item="→?" only in Effect',
    KIT_NAVIGATION_SCOPE
  ),
  ...forParts(
    "navigation-menu/inline navigation-menu-trigger",
    [1, 2],
    'data-navigation-item="→?" only in Effect',
    KIT_NAVIGATION_SCOPE
  ),
  ...forParts(
    "navigation-menu/open navigation-menu-trigger",
    [1],
    'data-pressed="" only in React',
    BASE_UI_PRESSED
  ),
  ...forParts(
    "navigation-menu/nested navigation-menu-trigger",
    [1, 3],
    'data-pressed="" only in React',
    BASE_UI_PRESSED
  ),
  ...forParts(
    "navigation-menu/inline navigation-menu-trigger",
    [1, 3],
    'data-pressed="" only in React',
    BASE_UI_PRESSED
  ),
  ...forParts(
    "navigation-menu/nested navigation-menu-link",
    upTo(4),
    'data-navigation-item="→?" only in Effect',
    KIT_NAVIGATION_SCOPE
  ),
  'navigation-menu/nested navigation-menu-trigger #1: data-navigation-menu-trigger="products" only in Effect':
    KIT_NAVIGATION_TRIGGER,
  'navigation-menu/nested navigation-menu-trigger #2: data-navigation-menu-trigger="services" only in Effect':
    KIT_NAVIGATION_TRIGGER,
  'navigation-menu/nested navigation-menu-trigger #3: data-navigation-menu-trigger="business" only in Effect':
    KIT_NAVIGATION_TRIGGER,
  'navigation-menu/nested navigation-menu-trigger #4: data-navigation-menu-trigger="homes" only in Effect':
    KIT_NAVIGATION_TRIGGER,
  'navigation-menu/inline navigation-menu-trigger #1: data-navigation-menu-trigger="audiences" only in Effect':
    KIT_NAVIGATION_TRIGGER,
  'navigation-menu/inline navigation-menu-trigger #2: data-navigation-menu-trigger="services" only in Effect':
    KIT_NAVIGATION_TRIGGER,
  'navigation-menu/nested navigation-menu #2: data-nested="" only in React': BASE_UI_NESTED,
  'navigation-menu/inline navigation-menu #2: data-nested="" only in React': BASE_UI_NESTED,
  "navigation-menu/nested navigation-menu-item > span: 6 in React, 0 in Effect": NAVIGATION_TRIGGER_GUARDS,
  "navigation-menu/nested navigation-menu-popup > span: 4 in React, 0 in Effect": NAVIGATION_PANEL_GUARDS,
  "navigation-menu/nested navigation-menu-popup > div: 2 in React, 4 in Effect":
    "the viewport of each popup on both sides; inside each the kit adds a `data-current` container around the open panel",
  'navigation-menu/nested navigation-menu-popup > div #2: data-current="" only in Effect':
    "the kit's container around the open panel inside a popup's viewport, which it keeps apart from the outgoing one while the panel switches",
  "navigation-menu/inline navigation-menu-item > span: 6 in React, 0 in Effect":
    "Base UI's focus guards and `aria-owns` span beside the open outer trigger and the open inline trigger; the kit bridges Tab around the popup, Fuse's inline menu around its viewport, and neither draws a span",
  "navigation-menu/inline navigation-menu-popup > span: 2 in React, 0 in Effect": NAVIGATION_PANEL_GUARDS,
  "navigation-menu/inline navigation-menu-popup > div: 1 in React, 2 in Effect":
    "the viewport on both sides; inside it the kit adds a `data-current` container around the open panel",
  ...forParts(
    "navigation-menu/inline navigation-menu-link",
    [1, 2],
    'data-navigation-inline-item="→?" only in Effect',
    FUSE_INLINE_SCOPE
  ),
  ...forParts(
    "navigation-menu/inline navigation-menu-trigger",
    [3, 4],
    'data-navigation-inline-item="→?" only in Effect',
    FUSE_INLINE_SCOPE
  ),
  'navigation-menu/inline navigation-menu-viewport: data-navigation-inline-viewport="→?" only in Effect':
    FUSE_INLINE_SCOPE,
  'navigation-menu/inline navigation-menu-trigger #3: data-navigation-inline-trigger="homes" only in Effect':
    FUSE_INLINE_TRIGGER,
  'navigation-menu/inline navigation-menu-trigger #4: data-navigation-inline-trigger="businesses" only in Effect':
    FUSE_INLINE_TRIGGER,
  "navigation-menu/inline navigation-menu-viewport > div: 1 in React, 0 in Effect":
    "Base UI moves the open Content into the viewport inside a <div> of its own; the consumer draws Fuse's inline content in the viewport directly",
  "navigation-menu/inline navigation-menu-viewport > span: 2 in React, 0 in Effect":
    "Base UI's focus guards around the inline panel; Fuse's inline menu moves focus around its viewport itself",
  ...forParts(
    "navigation-menu/open navigation-menu-link",
    upTo(3),
    'data-navigation-item="→?" only in Effect',
    KIT_NAVIGATION_SCOPE
  ),
  'navigation-menu/open navigation-menu-trigger #1: data-navigation-menu-trigger="products" only in Effect':
    KIT_NAVIGATION_TRIGGER,
  'navigation-menu/open navigation-menu-trigger #2: data-navigation-menu-trigger="services" only in Effect':
    KIT_NAVIGATION_TRIGGER,
  "navigation-menu/open navigation-menu-item > span: 3 in React, 0 in Effect":
    "Base UI's focus guards around the open trigger and the span that owns the portaled content for assistive technology; the kit draws none and bridges Tab between the trigger and the panel itself",
  "navigation-menu/open navigation-menu-popup > span: 2 in React, 0 in Effect":
    "Base UI's focus guards around the panel, which carry Tab between it and its trigger; the kit draws none and moves focus itself",
  "navigation-menu/open navigation-menu-popup > div: 1 in React, 2 in Effect":
    "the viewport on both sides; inside it the kit adds a `data-current` container around the open panel, which it keeps apart from the outgoing one while the panel switches",
  ...forParts(
    "toast/stack toast-root",
    [1, 2],
    'data-toast-root="→?" only in Effect',
    "the kit's marker that ties a toast to its provider's viewport, so focus and taps stay with this provider's toasts"
  ),
  "toast/stack toast-viewport > div: 0 in React, 4 in Effect":
    "the kit's visually hidden assertive live region at the end of the viewport, with a copy of the high-priority toast's title and description; Base UI draws its assertive region outside the viewport",
} satisfies Readonly<Record<string, string>>;
