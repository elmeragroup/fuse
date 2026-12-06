import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { mountTour, mountTourTip } from "../../fixtures/effect/tour";
import { renderTourOracle, renderTourTipOracle } from "../../fixtures/react/tour";
import { differenceCase, openedDifferences } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { settledDialog } from "../settle";
import { BASE_UI_FOCUSABLE, BASE_UI_MODAL, KIT_ARIA_MODAL, KIT_BACKDROP } from "../shared-causes";

/** The parts of the tour. The portal and the positioner carry no slot on either side. */
const SLOTS = new Set([
  "tour-target",
  "tour-popup",
  "tour-header",
  "tour-progress",
  "tour-close",
  "tour-title",
  "tour-description",
  "tour-footer",
  "tour-skip",
  "tour-prev",
  "tour-next",
]);

/** Why Effect's step elements carry the step's entry. */
const STEP_ENTRY =
  "the tour finds a step's element by its data-tour-step entry, which Effect's TourTarget and TourBeacon write; React Fuse's registers the element through a ref";

/** The parts a beacon's tip draws under a spotlight with a ring. */
const TIP_SLOTS = new Set([
  "tour-beacon",
  "tour-backdrop",
  "tour-cutout",
  "tour-ring",
  "tour-popup",
  "tour-close",
  "tour-title",
  "tour-next",
]);

/** The tour open on its first step, which points at the usage card. */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    differenceCase("Tour, open on a step with an element", "tour/open", (compare) =>
      openedDifferences({
        compare,
        slots: SLOTS,
        oracle: () => renderTourOracle(),
        effect: () => mountTour(),
        ready: () => expect.element(page.getByRole("button", { name: "Start tour" })).toBeInTheDocument(),
        open: async () => {
          await userEvent.click(page.getByRole("button", { name: "Start tour" }));
          await expect.element(page.getByRole("dialog", { name: "Usage" })).toBeVisible();
          await settledDialog();
        },
      })
    ),
    differenceCase("Tour, a beacon's tip under a spotlight with a ring", "tour/spotlight", (compare) =>
      openedDifferences({
        compare,
        slots: TIP_SLOTS,
        oracle: () => renderTourTipOracle(),
        effect: () => mountTourTip(),
        ready: () => expect.element(page.getByRole("button", { name: "Show tip" })).toBeInTheDocument(),
        open: async () => {
          await userEvent.click(page.getByRole("button", { name: "Show tip" }));
          await expect.element(page.getByRole("dialog", { name: "Export your data" })).toBeVisible();
          await settledDialog();
        },
      })
    ),
  ],
  // The tip holds focus under a spotlight, a modal dialog: each library marks it its own way.
  expected: {
    'tour/spotlight tour-backdrop: aria-hidden="true" only in React': BASE_UI_MODAL,
    'tour/spotlight tour-popup: aria-modal="true" only in Effect': KIT_ARIA_MODAL,
  },
  // Only the two libraries' own markers differ.
  recorded: {
    'tour/open tour-popup: data-base-ui-focusable="" only in React': BASE_UI_FOCUSABLE,
    'tour/open tour-target: data-tour-step="parity.usage" only in Effect': STEP_ENTRY,
    'tour/spotlight tour-beacon: data-tour-step="parity-tip.export" only in Effect': STEP_ENTRY,
    'tour/spotlight tour-popup: data-base-ui-focusable="" only in React': BASE_UI_FOCUSABLE,
    'tour/spotlight tour-backdrop: data-base-ui-inert="" only in React': BASE_UI_MODAL,
    'tour/spotlight tour-ring: data-base-ui-inert="" only in React': BASE_UI_MODAL,
    'tour/spotlight tour-backdrop: data-dialog-backdrop="→tour-popup" only in Effect': KIT_BACKDROP,
  },
  idReferences: ["data-dialog-backdrop"],
  // Both renderers write whether the popup sits at its target or in the middle of the viewport.
  gatedData: ["data-placement"],
};
