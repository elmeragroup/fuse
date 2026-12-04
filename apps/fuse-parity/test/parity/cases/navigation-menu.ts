import { expect, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import {
  mountNavigationMenu,
  mountNavigationMenuInline,
  mountNavigationMenuNested,
} from "../../fixtures/effect/navigation-menu";
import {
  renderNavigationMenuInlineOracle,
  renderNavigationMenuNestedOracle,
  renderNavigationMenuOracle,
} from "../../fixtures/react/navigation-menu";
import { differenceCase, forParts, openedDifferences, upTo } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { BASE_UI_TRIGGER } from "../shared-causes";

/**
 * The parts of the navigation menu. Its portal, positioner and popup viewport carry no slot on
 * either side; an inline menu's viewport carries one.
 */
const SLOTS = new Set([
  "navigation-menu-viewport",
  "navigation-menu",
  "navigation-menu-list",
  "navigation-menu-item",
  "navigation-menu-trigger",
  "navigation-menu-indicator",
  "navigation-menu-link",
  "navigation-menu-popup",
  "navigation-menu-content",
]);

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

/** How many triggers each case draws. */
const TRIGGERS = { open: 2, nested: 4, inline: 4 } as const;

/**
 * Waits for the open navigation menu's popup and the subtree's animations, so neither side shows its
 * first frame.
 *
 * @param shown - A link in the last panel to open.
 */
async function settledNavigationMenu(shown = "Electricity"): Promise<void> {
  await expect.element(page.getByRole("link", { name: shown })).toBeVisible();
  await vi.waitFor(() => {
    expect(document.querySelector("[data-starting-style]")).toBeNull();
  });
  await Promise.allSettled(document.getAnimations().map((animation) => animation.finished));
}

/** Waits for a trigger with the given name to draw. */
const drawn = (name: string) => () => expect.element(page.getByRole("button", { name })).toBeInTheDocument();

/** The navigation menu with a panel open, with a submenu open in a panel, and with an inline menu. */
export const parity: ParityModule = {
  order: 100,
  cases: [
    differenceCase("NavigationMenu, a panel open from a press", "navigation-menu/open", (compare) =>
      openedDifferences({
        compare,
        slots: SLOTS,
        oracle: () => renderNavigationMenuOracle(),
        effect: () => mountNavigationMenu(),
        ready: drawn("Products"),
        open: async () => {
          await userEvent.click(page.getByRole("button", { name: "Products" }));
          await settledNavigationMenu();
        },
      })
    ),
    differenceCase("NavigationMenu, a submenu open in a panel", "navigation-menu/nested", (compare) =>
      openedDifferences({
        compare,
        slots: SLOTS,
        oracle: () => renderNavigationMenuNestedOracle(),
        effect: () => mountNavigationMenuNested(),
        open: async () => {
          await drawn("Products")();
          await userEvent.click(page.getByRole("button", { name: "Products" }));
          await settledNavigationMenu();
          await userEvent.click(page.getByRole("button", { name: "Business" }));
          await settledNavigationMenu("Power contracts");
        },
      })
    ),
    differenceCase("NavigationMenu, an inline menu open in a panel", "navigation-menu/inline", (compare) =>
      openedDifferences({
        compare,
        slots: SLOTS,
        oracle: () => renderNavigationMenuInlineOracle(),
        effect: () => mountNavigationMenuInline(),
        ready: drawn("Audiences"),
        open: async () => {
          await userEvent.click(page.getByRole("button", { name: "Audiences" }));
          await settledNavigationMenu("Spot price");
        },
      })
    ),
  ],
  expected: {
    "navigation-menu/open navigation-menu-popup: tag nav (React) / div (Effect)": NAVIGATION_POPUP_TAG,
    "navigation-menu/inline navigation-menu-popup: tag nav (React) / div (Effect)": NAVIGATION_POPUP_TAG,
    ...forParts(
      "navigation-menu/nested navigation-menu-popup",
      [1, 2],
      "tag nav (React) / div (Effect)",
      NAVIGATION_POPUP_TAG
    ),
    ...Object.fromEntries(
      Object.entries(TRIGGERS).flatMap(([state, count]) =>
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
  },
  recorded: {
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
    'navigation-menu/inline navigation-menu #1: data-navigation-menu="→?" only in Effect':
      KIT_NAVIGATION_SCOPE,
    ...Object.fromEntries(
      Object.entries(TRIGGERS).flatMap(([state, count]) =>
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
  },
  idReferences: [
    // The kit's markers that scope a navigation menu's root and the triggers and links of its list: a
    // generated key that no element carries as its id, which would otherwise print the mount's key.
    "data-navigation-menu",
    "data-navigation-item",
    // Fuse's inline navigation menu's markers that scope its list's triggers and links and its
    // viewport to one menu, the same kind of generated key.
    "data-navigation-inline-item",
    "data-navigation-inline-viewport",
  ],
  gatedData: [],
};
