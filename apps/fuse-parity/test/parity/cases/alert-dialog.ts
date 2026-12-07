import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { mountAlertDialog } from "../../fixtures/effect/dialogs";
import { renderAlertDialogOracle } from "../../fixtures/react/dialogs";
import { differenceCase, forCases, openedDifferences } from "../parity-module";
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

/** The parts of the alert dialog: Dialog's, its footer, and Cancel and the action as Buttons. */
const SLOTS = new Set([
  "alert-dialog-trigger",
  "dialog-portal",
  "dialog-overlay",
  "dialog-content",
  "dialog-header",
  "dialog-title",
  "dialog-description",
  "dialog-footer",
  "button",
  "button-pending-indicator",
]);

/** Each variant, and the destructive one with its action running. */
const STATES = [
  ["destructive", { variant: "destructive", performing: false }],
  ["neutral", { variant: "neutral", performing: false }],
  ["performing", { variant: "destructive", performing: true }],
] as const;

const NAMES = STATES.map(([state]) => `alert-dialog/${state}`);

/** The alert dialog open, in each variant and with its action running. */
export const parity: ParityModule = {
  order: 60,
  cases: STATES.map(([state, { variant, performing }]) =>
    differenceCase(`AlertDialog, open, ${state}`, `alert-dialog/${state}`, (compare) => {
      const options = { variant, locale: "en-US", performing } as const;
      return openedDifferences({
        compare,
        slots: SLOTS,
        oracle: () => renderAlertDialogOracle(options),
        effect: () => mountAlertDialog(options),
        ready: () => expect.element(page.getByRole("button", { name: "Delete order" })).toBeInTheDocument(),
        open: async () => {
          await userEvent.click(page.getByRole("button", { name: "Delete order" }));
          await settledDialog("alertdialog");
        },
      });
    })
  ),
  // The alert dialog draws Dialog's parts on the kit's dialog, so it differs where Dialog does.
  expected: {
    ...forCases(NAMES, 'dialog-overlay: aria-hidden="true" only in React', BASE_UI_MODAL),
    ...forCases(NAMES, 'dialog-content: aria-modal="true" only in Effect', KIT_ARIA_MODAL),
  },
  recorded: {
    ...forCases(NAMES, 'alert-dialog-trigger: data-base-ui-click-trigger="" only in React', BASE_UI_TRIGGER),
    ...forCases(
      NAMES,
      'alert-dialog-trigger: data-dialog-trigger="→dialog-content" only in Effect',
      KIT_TRIGGER
    ),
    ...forCases(NAMES, 'dialog-content: data-base-ui-focusable="" only in React', BASE_UI_FOCUSABLE),
    ...forCases(NAMES, 'dialog-overlay: data-base-ui-inert="" only in React', BASE_UI_MODAL),
    ...forCases(NAMES, 'dialog-overlay: data-dialog-backdrop="→dialog-content" only in Effect', KIT_BACKDROP),
    ...forCases(NAMES, 'dialog-portal > div: aria-hidden="true" only in React', BASE_UI_MODAL),
    ...forCases(NAMES, 'dialog-portal > div: data-base-ui-inert="" only in React', BASE_UI_MODAL),
    ...forCases(NAMES, 'dialog-portal > div: data-dialog-blocker="" only in Effect', SCRIM_LAYER),
    ...forCases(NAMES, "dialog-portal > span: 2 in React, 0 in Effect", FOCUS_GUARDS),
    ...forCases(NAMES, 'dialog-portal: data-base-ui-portal="" only in React', BASE_UI_PORTAL),
    ...forCases(NAMES, 'dialog-portal: data-dialog-portal="→dialog-content" only in Effect', KIT_PORTAL),
  },
  // The kit's dialog markers, as `dialog.ts` reads them.
  idReferences: ["data-dialog-trigger", "data-dialog-portal", "data-dialog-backdrop"],
  // The action type, and the pending state the button recipe selects on the footer's buttons.
  gatedData: ["data-dialog-action-type", ...BUTTON_GATED_DATA],
};
