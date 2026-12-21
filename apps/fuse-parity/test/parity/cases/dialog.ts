import { expect, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { mountDialog, mountTriggerButton } from "../../fixtures/effect/dialogs";
import type { DialogFixtureOptions } from "../../fixtures/effect/dialogs";
import { renderDialogOracle, renderTriggerButtonOracle } from "../../fixtures/react/dialogs";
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

const SLOTS = new Set([
  "dialog-trigger",
  "dialog-portal",
  "dialog-overlay",
  "dialog-content",
  "dialog-header",
  "dialog-footer",
  "dialog-title",
  "dialog-description",
  "dialog-close",
]);

const TRIGGER_SLOTS = new Set(["dialog-trigger", "button"]);

/** The dialog's parts and the footer's close button, a Fuse Button. */
const FOOTER_SLOTS = new Set([...SLOTS, "button"]);

/** The cases that open the dialog, which share the differences an open dialog has. */
const OPENED = ["dialog/open", "dialog/footer"];

const openTerms = async (): Promise<void> => {
  await userEvent.click(page.getByRole("button", { name: "Open terms" }));
  await settledDialog();
};

/** The fixture options both opened cases share: a closed dialog in `en-US` with no close label or popup class. */
const OPTIONS = { open: false, locale: "en-US", closeLabel: null, popupClass: null } as const;

/** Opens the dialog drawn with `options` in each library and compares the parts in `slots`. */
const openedDialog = (
  title: string,
  name: string,
  slots: ReadonlySet<string>,
  options: DialogFixtureOptions
) =>
  differenceCase(title, name, (compare) =>
    openedDifferences({
      compare,
      slots,
      oracle: () => renderDialogOracle(options),
      effect: () => mountDialog(options),
      ready: () => expect.element(page.getByRole("button", { name: "Open terms" })).toBeInTheDocument(),
      open: openTerms,
    })
  );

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
    openedDialog("Dialog, open", "dialog/open", SLOTS, OPTIONS),
    openedDialog("Dialog, open, with a footer and its close button", "dialog/footer", FOOTER_SLOTS, {
      ...OPTIONS,
      footer: true,
    }),
  ],
  expected: {
    ...forCases(OPENED, 'dialog-overlay: aria-hidden="true" only in React', BASE_UI_MODAL),
    ...forCases(OPENED, 'dialog-content: aria-modal="true" only in Effect', KIT_ARIA_MODAL),
  },
  recorded: {
    ...forCases(OPENED, 'dialog-overlay: data-base-ui-inert="" only in React', BASE_UI_MODAL),
    ...forCases(OPENED, 'dialog-portal > div: aria-hidden="true" only in React', BASE_UI_MODAL),
    ...forCases(OPENED, 'dialog-portal > div: data-base-ui-inert="" only in React', BASE_UI_MODAL),
    ...forCases(OPENED, 'dialog-trigger: data-base-ui-click-trigger="" only in React', BASE_UI_TRIGGER),
    ...forCases(OPENED, 'dialog-trigger: data-dialog-trigger="→dialog-content" only in Effect', KIT_TRIGGER),
    'dialog/trigger-button dialog-trigger: data-base-ui-click-trigger="" only in React': BASE_UI_TRIGGER,
    'dialog/trigger-button dialog-trigger: data-dialog-trigger="→?" only in Effect':
      "the kit's marker that pairs a trigger with its popup, which a closed dialog does not render",
    ...forCases(OPENED, 'dialog-portal: data-base-ui-portal="" only in React', BASE_UI_PORTAL),
    ...forCases(OPENED, 'dialog-portal: data-dialog-portal="→dialog-content" only in Effect', KIT_PORTAL),
    ...forCases(
      OPENED,
      'dialog-overlay: data-dialog-backdrop="→dialog-content" only in Effect',
      KIT_BACKDROP
    ),
    ...forCases(OPENED, 'dialog-portal > div: data-dialog-blocker="" only in Effect', SCRIM_LAYER),
    ...forCases(OPENED, "dialog-portal > span: 2 in React, 0 in Effect", FOCUS_GUARDS),
    ...forCases(OPENED, 'dialog-content: data-base-ui-focusable="" only in React', BASE_UI_FOCUSABLE),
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
