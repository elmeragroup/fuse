import { expect, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { mountSidebar, SIDEBAR_DEFAULTS } from "../../fixtures/effect/sidebar";
import type { SidebarFixtureOptions } from "../../fixtures/effect/sidebar";
import { renderSidebarOracle } from "../../fixtures/react/sidebar";
import { differenceCase, openedDifferences } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { settledDialog } from "../settle";
import {
  BASE_UI_FOCUSABLE,
  BASE_UI_MODAL,
  BASE_UI_PORTAL,
  FOCUS_GUARDS,
  KIT_ARIA_MODAL,
  KIT_BACKDROP,
  KIT_PORTAL,
  SCRIM_LAYER,
} from "../shared-causes";

const KIT_DRAWER =
  "the kit's marker that pairs a drawer's popup and backdrop, a generated key that no element carries as its id";

const SHEET_HOLDER =
  "a view draws one node, and the closed Sheet's portal draws none, so the phone Sheet sits in a display: contents holder; React Fuse's Sheet renders nothing in place";

const SLOTS = new Set([
  "sidebar-wrapper",
  "sidebar",
  "sidebar-gap",
  "sidebar-container",
  "sidebar-inner",
  "sidebar-trigger",
  "sidebar-rail",
  "sidebar-inset",
  "sidebar-input",
  "sidebar-header",
  "sidebar-footer",
  "sidebar-separator",
  "sidebar-content",
  "sidebar-group",
  "sidebar-group-label",
  "sidebar-group-action",
  "sidebar-group-content",
  "sidebar-menu",
  "sidebar-menu-item",
  "sidebar-menu-button",
  "sidebar-menu-action",
  "sidebar-menu-badge",
  "sidebar-menu-skeleton",
  "sidebar-menu-skeleton-icon",
  "sidebar-menu-skeleton-text",
  "sidebar-menu-sub",
  "sidebar-menu-sub-item",
  "sidebar-menu-sub-button",
  "sidebar-icon",
]);

const STATES: ReadonlyArray<readonly [string, SidebarFixtureOptions]> = [
  ["expanded", SIDEBAR_DEFAULTS],
  ["icon-collapsed", { ...SIDEBAR_DEFAULTS, open: false }],
  ["floating", { ...SIDEBAR_DEFAULTS, variant: "floating" }],
];

/** The rows are a phone's, 414px wide, so the desktop cases draw on a laptop's viewport. */
const DESKTOP = { width: 1024, height: 768 } as const;

/** The parity project's own viewport, which the desktop cases restore. */
const PHONE = { width: 414, height: 896 } as const;

const MOBILE_SLOTS = new Set([
  ...SLOTS,
  "sheet-portal",
  "sheet-overlay",
  "sheet-viewport",
  "sheet-content-inner",
  "sheet-header",
  "sheet-title",
  "sheet-description",
  "sheet-close",
]);

/** The contained Sidebar expanded, collapsed to its icon rail and floating on a laptop, and open as a phone's Sheet. */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    ...STATES.map(([state, options]) =>
      differenceCase(`Sidebar ${state}`, `sidebar/${state}`, async (compare) => {
        await page.viewport(DESKTOP.width, DESKTOP.height);
        try {
          const { host: oracle } = renderSidebarOracle(options);
          const { host: effect } = mountSidebar(options);
          await vi.waitFor(() => {
            expect(effect.querySelector('[data-slot="sidebar-gap"]')).not.toBeNull();
          });
          return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
        } finally {
          await page.viewport(PHONE.width, PHONE.height);
        }
      })
    ),
    differenceCase("Sidebar, phone Sheet open", "sidebar/mobile", (compare) =>
      openedDifferences({
        compare,
        slots: MOBILE_SLOTS,
        oracle: () => renderSidebarOracle(SIDEBAR_DEFAULTS),
        effect: () => mountSidebar(SIDEBAR_DEFAULTS),
        // The first frame draws the desktop rail, and the viewport's query then swaps in the Sheet.
        ready: () =>
          vi.waitFor(() => {
            expect(document.querySelector('[data-slot="sidebar-trigger"]')).not.toBeNull();
            expect(document.querySelector('[data-slot="sidebar-gap"]')).toBeNull();
          }),
        open: async () => {
          await userEvent.click(page.getByRole("button", { name: "Toggle sidebar" }));
          await settledDialog();
        },
      })
    ),
  ],
  // The phone Sheet is Fuse's Sheet, so it differs where Sheet does.
  expected: {
    'sidebar/mobile sheet-overlay: aria-hidden="true" only in React': BASE_UI_MODAL,
    'sidebar/mobile sidebar: aria-modal="true" only in Effect': KIT_ARIA_MODAL,
  },
  // Sheet's markers, from the kit's drawer and Base UI's, and the phone Sheet's holder.
  recorded: {
    'sidebar/mobile sheet-overlay: data-base-ui-inert="" only in React': BASE_UI_MODAL,
    'sidebar/mobile sheet-overlay: data-dialog-backdrop="→sidebar" only in Effect': KIT_BACKDROP,
    'sidebar/mobile sheet-overlay: data-drawer-backdrop="→?" only in Effect': KIT_DRAWER,
    'sidebar/mobile sheet-portal > div: aria-hidden="true" only in React': BASE_UI_MODAL,
    'sidebar/mobile sheet-portal > div: data-base-ui-inert="" only in React': BASE_UI_MODAL,
    'sidebar/mobile sheet-portal > div: data-dialog-blocker="" only in Effect': SCRIM_LAYER,
    'sidebar/mobile sheet-portal: data-base-ui-portal="" only in React': BASE_UI_PORTAL,
    'sidebar/mobile sheet-portal: data-dialog-portal="→sidebar" only in Effect': KIT_PORTAL,
    "sidebar/mobile sheet-viewport > span: 2 in React, 0 in Effect": FOCUS_GUARDS,
    "sidebar/mobile sidebar-wrapper > div: 0 in React, 1 in Effect": SHEET_HOLDER,
    'sidebar/mobile sidebar: data-base-ui-focusable="" only in React': BASE_UI_FOCUSABLE,
    'sidebar/mobile sidebar: data-drawer-popup="→?" only in Effect': KIT_DRAWER,
  },
  idReferences: ["data-drawer-popup", "data-drawer-backdrop", "data-dialog-portal", "data-dialog-backdrop"],
  // The recipes and the density roles select these.
  gatedData: [
    "data-state",
    "data-collapsible",
    "data-variant",
    "data-side",
    "data-size",
    "data-active",
    "data-mobile",
  ],
};
