import { expect, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { mountDialog, mountTriggerButton } from "../../fixtures/effect/dialogs";
import { renderDialogOracle, renderTriggerButtonOracle } from "../../fixtures/react/dialogs";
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
import { BUTTON_GATED_DATA } from "./button";

const SLOTS = new Set([
  "dialog-trigger",
  "dialog-portal",
  "dialog-overlay",
  "dialog-content",
  "dialog-header",
  "dialog-title",
  "dialog-description",
  "dialog-close",
]);

const TRIGGER_SLOTS = new Set(["dialog-trigger", "button"]);

const openTerms = async (): Promise<void> => {
  await userEvent.click(page.getByRole("button", { name: "Open terms" }));
  await settledDialog();
};

/** The Dialog's trigger composed with a Button, and the Dialog open. */
export const parity: ParityModule = {
  order: 40,
  cases: [
    differenceCase("Dialog trigger composed with Button", "dialog/trigger-button", async (compare) => {
      const { host: oracle } = renderTriggerButtonOracle();
      const { host: effect } = mountTriggerButton();
      await vi.waitFor(() => {
        expect(effect.querySelector("button")).not.toBeNull();
      });
      return compare.differences(
        compare.describe([oracle], TRIGGER_SLOTS),
        compare.describe([effect], TRIGGER_SLOTS)
      );
    }),
    differenceCase("Dialog, open", "dialog/open", (compare) => {
      const options = { open: false, locale: "en-US", closeLabel: null, popupClass: null } as const;
      return openedDifferences({
        compare,
        slots: SLOTS,
        oracle: () => renderDialogOracle(options),
        effect: () => mountDialog(options),
        ready: () => expect.element(page.getByRole("button", { name: "Open terms" })).toBeInTheDocument(),
        open: openTerms,
      });
    }),
  ],
  expected: {
    'dialog/open dialog-overlay: aria-hidden="true" only in React': BASE_UI_MODAL,
    'dialog/open dialog-content: aria-modal="true" only in Effect': KIT_ARIA_MODAL,
  },
  recorded: {
    'dialog/open dialog-overlay: data-base-ui-inert="" only in React': BASE_UI_MODAL,
    'dialog/open dialog-portal > div: aria-hidden="true" only in React': BASE_UI_MODAL,
    'dialog/open dialog-portal > div: data-base-ui-inert="" only in React': BASE_UI_MODAL,
    'dialog/open dialog-trigger: data-base-ui-click-trigger="" only in React': BASE_UI_TRIGGER,
    'dialog/open dialog-trigger: data-dialog-trigger="→dialog-content" only in Effect': KIT_TRIGGER,
    'dialog/trigger-button dialog-trigger: data-base-ui-click-trigger="" only in React': BASE_UI_TRIGGER,
    'dialog/trigger-button dialog-trigger: data-dialog-trigger="→?" only in Effect':
      "the kit's marker that pairs a trigger with its popup, which a closed dialog does not render",
    'dialog/open dialog-portal: data-base-ui-portal="" only in React': BASE_UI_PORTAL,
    'dialog/open dialog-portal: data-dialog-portal="→dialog-content" only in Effect': KIT_PORTAL,
    'dialog/open dialog-overlay: data-dialog-backdrop="→dialog-content" only in Effect': KIT_BACKDROP,
    'dialog/open dialog-portal > div: data-dialog-blocker="" only in Effect': SCRIM_LAYER,
    "dialog/open dialog-portal > span: 2 in React, 0 in Effect": FOCUS_GUARDS,
    'dialog/open dialog-content: data-base-ui-focusable="" only in React': BASE_UI_FOCUSABLE,
  },
  idReferences: [
    // The kit's markers that pair a dialog's trigger, portal and backdrop with its popup. While the
    // dialog is closed the popup is absent, and the raw id would carry the mount's generated key.
    "data-dialog-trigger",
    "data-dialog-portal",
    "data-dialog-backdrop",
  ],
  gatedData: BUTTON_GATED_DATA,
};
