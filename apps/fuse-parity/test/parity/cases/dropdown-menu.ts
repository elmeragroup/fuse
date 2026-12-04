import { expect, vi } from "vitest";
import { page, userEvent, utils } from "vitest/browser";

import { mountDropdownMenu } from "../../fixtures/effect/menus";
import { renderDropdownMenuOracle } from "../../fixtures/react/menus";
import { checkCase, differenceCase, forCases, openedDifferences } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { BASE_UI_FOCUSABLE, BASE_UI_MODAL, KIT_TRIGGER } from "../shared-causes";

/** The parts of the dropdown menu and its submenu. Their positioners carry no slot on either side. */
const SLOTS = new Set([
  "dropdown-menu-trigger",
  "dropdown-menu-portal",
  "dropdown-menu-content",
  "dropdown-menu-group",
  "dropdown-menu-label",
  "dropdown-menu-item",
  "dropdown-menu-shortcut",
  "dropdown-menu-separator",
  "dropdown-menu-checkbox-item",
  "dropdown-menu-checkbox-item-indicator",
  "dropdown-menu-radio-group",
  "dropdown-menu-radio-item",
  "dropdown-menu-radio-item-indicator",
  "dropdown-menu-link-item",
  "dropdown-menu-sub-trigger",
  "dropdown-menu-sub-content",
]);

/** Both cases that record differences. */
const NAMES = ["dropdown-menu/open", "dropdown-menu/submenu"];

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

/** Waits for the open menus' enter transitions to finish, so neither side shows its first frame. */
async function settledMenu(): Promise<void> {
  await expect.element(page.getByRole("menu").first()).toBeInTheDocument();
  await vi.waitFor(() => {
    expect(document.querySelector("[data-starting-style]")).toBeNull();
  });
  await Promise.allSettled(document.getAnimations().map((animation) => animation.finished));
}

const openTrigger = () => expect.element(page.getByRole("button", { name: "Open" })).toBeInTheDocument();

/** The dropdown menu open from a press, its labelled group's accessibility tree, and its submenu. */
export const parity: ParityModule = {
  order: 90,
  cases: [
    differenceCase("DropdownMenu, open", "dropdown-menu/open", (compare) =>
      openedDifferences({
        compare,
        slots: SLOTS,
        oracle: () => renderDropdownMenuOracle(),
        effect: () => mountDropdownMenu(),
        ready: openTrigger,
        open: async () => {
          await userEvent.click(page.getByRole("button", { name: "Open" }));
          await settledMenu();
        },
      })
    ),
    // Unit under test: the Effect UI menu's accessibility tree. Oracles: React Fuse's tree for the
    // same menu, and Base UI's labelling, written out by hand: the group takes its label's text as
    // its name, and the label is not exposed again as text of its own.
    checkCase("DropdownMenu, the accessibility tree of a labelled group", async () => {
      const groupTree = () =>
        utils.aria.renderAriaTree(
          utils.aria.generateAriaTree(page.getByRole("group", { name: "Account", exact: true }).element())
        );
      const oracle = renderDropdownMenuOracle();
      await userEvent.click(page.getByRole("button", { name: "Open" }));
      await settledMenu();
      const react = groupTree();
      oracle.unmount();

      mountDropdownMenu();
      await openTrigger();
      await userEvent.click(page.getByRole("button", { name: "Open" }));
      await settledMenu();
      const tree = groupTree();
      expect(tree.split("\n")[0]).toBe('- group "Account":');
      expect(tree).not.toContain("text: Account");
      expect(tree).toBe(react);
    }),
    differenceCase("DropdownMenu, submenu open from the keyboard", "dropdown-menu/submenu", (compare) =>
      openedDifferences({
        compare,
        slots: SLOTS,
        oracle: () => renderDropdownMenuOracle(),
        effect: () => mountDropdownMenu(),
        ready: openTrigger,
        open: async () => {
          const trigger = page.getByRole("button", { name: "Open" }).element();
          if (!(trigger instanceof HTMLElement)) throw new Error("Expected the trigger");
          trigger.focus();
          await userEvent.keyboard("{ArrowDown}");
          await settledMenu();
          await userEvent.keyboard("{End}{ArrowRight}");
          await expect.element(page.getByRole("menuitem", { name: "Team" })).toHaveFocus();
          await settledMenu();
        },
      })
    ),
  ],
  // The dropdown menu's items, groups, labels and state attributes match, apart from where the two
  // libraries' menus differ.
  expected: {
    ...forCases(
      NAMES,
      'dropdown-menu-checkbox-item-indicator: aria-checked="true" only in Effect',
      KIT_INDICATOR_CHECKED
    ),
    ...forCases(
      NAMES,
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
  },
  // The two libraries' own markers, and where each draws a submenu.
  recorded: {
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
        Object.entries(forCases(NAMES, `${slot}: data-menu-item="${value}" only in Effect`, KIT_MENU_ITEM))
      )
    ),
    'dropdown-menu/submenu dropdown-menu-item #4: data-menu-item="team" only in Effect': KIT_MENU_ITEM,
    ...forCases(
      NAMES,
      'dropdown-menu-trigger: data-menu-trigger="→dropdown-menu-content" only in Effect',
      KIT_TRIGGER
    ),
    ...forCases(
      NAMES,
      'dropdown-menu-sub-trigger: data-menu-trigger="→dropdown-menu-sub-content" only in Effect',
      KIT_TRIGGER
    ),
    ...forCases(NAMES, 'dropdown-menu-trigger: data-menu-active="" only in Effect', KIT_MENU_ACTIVE),
    'dropdown-menu/submenu dropdown-menu-sub-trigger: data-menu-active="" only in Effect': KIT_MENU_ACTIVE,
    ...forCases(NAMES, 'dropdown-menu-trigger: data-base-ui-inert="" only in React', BASE_UI_MODAL),
    ...forCases(NAMES, 'dropdown-menu-content: data-menu-popup="" only in Effect', KIT_MENU_POPUP),
    'dropdown-menu/submenu dropdown-menu-sub-content: data-menu-popup="" only in Effect': KIT_MENU_POPUP,
    ...forCases(NAMES, 'dropdown-menu-content: data-base-ui-focusable="" only in React', BASE_UI_FOCUSABLE),
    'dropdown-menu/submenu dropdown-menu-sub-content: data-base-ui-focusable="" only in React':
      BASE_UI_FOCUSABLE,
    ...forCases(NAMES, 'dropdown-menu-content: data-rootownerid="→?" only in React', BASE_UI_ROOT_OWNER),
    'dropdown-menu/submenu dropdown-menu-sub-content: data-rootownerid="→?" only in React':
      BASE_UI_ROOT_OWNER,
    ...forCases(
      NAMES,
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
  },
  idReferences: [
    // Base UI's marker on a menu popup that names its root menu's generated id, which would otherwise
    // print a different id each run.
    "data-rootownerid",
    // The kit's marker that pairs a menu trigger with its popup.
    "data-menu-trigger",
  ],
  gatedData: [],
};
