import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { mountSheet } from "../../fixtures/effect/sheet";
import { renderSheetOracle } from "../../fixtures/react/sheet";
import { differenceCase, openedDifferences } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { settledDialog } from "../settle";
import {
  BASE_UI_FOCUSABLE,
  BASE_UI_MODAL,
  BASE_UI_PORTAL,
  BASE_UI_TRIGGER,
  FOCUS_GUARDS,
  KIT_ARIA_MODAL,
  KIT_BACKDROP,
  KIT_PORTAL,
  KIT_TRIGGER,
  SCRIM_LAYER,
} from "../shared-causes";

const SLOTS = new Set([
  "sheet-trigger",
  "sheet-portal",
  "sheet-overlay",
  "sheet-viewport",
  "sheet-content",
  "sheet-content-inner",
  "sheet-header",
  "sheet-title",
  "sheet-description",
  "sheet-body",
  "sheet-footer",
  "sheet-close",
]);

const KIT_DRAWER =
  "the kit's marker that pairs a drawer's popup and backdrop, a generated key that no element carries as its id";

/** The sheet open on the right. */
export const parity: ParityModule = {
  order: 50,
  cases: [
    differenceCase("Sheet, open", "sheet/open", (compare) => {
      const options = { side: "right", locale: "en-US" } as const;
      return openedDifferences({
        compare,
        slots: SLOTS,
        oracle: () => renderSheetOracle(options),
        effect: () => mountSheet(options),
        ready: () => expect.element(page.getByRole("button", { name: "Open details" })).toBeInTheDocument(),
        open: async () => {
          await userEvent.click(page.getByRole("button", { name: "Open details" }));
          await settledDialog();
        },
      });
    }),
  ],
  // The sheet is the kit's drawer, a dialog, so it differs where Dialog does.
  expected: {
    'sheet/open sheet-overlay: aria-hidden="true" only in React': BASE_UI_MODAL,
    'sheet/open sheet-content: aria-modal="true" only in Effect': KIT_ARIA_MODAL,
  },
  // Dialog's markers, the kit's drawer markers, and Base UI's focus guards, which the Drawer draws
  // inside its viewport.
  recorded: {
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
  },
  idReferences: [
    // The kit's markers that pair a drawer's popup and backdrop: a generated key that no element
    // carries as its id, which would otherwise print the mount's key.
    "data-drawer-popup",
    "data-drawer-backdrop",
    // The kit's dialog markers under the drawer, as `dialog.ts` reads them.
    "data-dialog-trigger",
    "data-dialog-portal",
    "data-dialog-backdrop",
  ],
  gatedData: [],
};
