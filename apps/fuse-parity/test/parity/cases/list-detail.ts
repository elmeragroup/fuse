import { expect, vi } from "vitest";

import { LIST_DETAIL_OVERLAY, LIST_DETAIL_SPLIT, mountListDetail } from "../../fixtures/effect/list-detail";
import type { ListDetailFixtureOptions } from "../../fixtures/effect/list-detail";
import { renderListDetailOracle } from "../../fixtures/react/list-detail";
import { differenceCase } from "../parity-module";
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

const SLOTS = new Set([
  "list-detail",
  "list-detail-list",
  "list-detail-detail",
  "list-detail-title",
  "sheet-portal",
  "sheet-overlay",
  "sheet-viewport",
  "sheet-content-inner",
  "sheet-close",
]);

const KIT_DRAWER =
  "the kit's marker that pairs a drawer's popup and backdrop, a generated key that no element carries as its id";

/** Waits for the side on the page to settle in its layout: the pane beside the list, or the open Sheet. */
const settled = async (options: ListDetailFixtureOptions): Promise<void> => {
  if (options.open) {
    await settledDialog();
    return;
  }
  await vi.waitFor(() => {
    expect(document.querySelector('aside[data-slot="list-detail-detail"]')).not.toBeNull();
  });
};

const STATES: ReadonlyArray<readonly [string, ListDetailFixtureOptions]> = [
  ["split", LIST_DETAIL_SPLIT],
  ["overlay", LIST_DETAIL_OVERLAY],
];

/** The ListDetail with its pane beside the list, and with its detail open in the Sheet. */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    differenceCase(`ListDetail ${state}`, `list-detail/${state}`, async (compare) => {
      const oracle = renderListDetailOracle(options);
      await settled(options);
      const react = compare.describe([oracle.host], SLOTS);
      oracle.unmount();
      const { host: effect } = mountListDetail(options);
      await settled(options);
      return compare.differences(react, compare.describe([effect], SLOTS));
    })
  ),
  // Below the breakpoint the detail is Fuse's Sheet, the kit's drawer, so it differs where the Sheet
  // does; the split layout has no difference.
  expected: {
    'list-detail/overlay list-detail-detail: aria-modal="true" only in Effect': KIT_ARIA_MODAL,
    'list-detail/overlay sheet-overlay: aria-hidden="true" only in React': BASE_UI_MODAL,
  },
  recorded: {
    'list-detail/overlay list-detail-detail: data-base-ui-focusable="" only in React': BASE_UI_FOCUSABLE,
    'list-detail/overlay list-detail-detail: data-drawer-popup="→?" only in Effect': KIT_DRAWER,
    'list-detail/overlay sheet-overlay: data-base-ui-inert="" only in React': BASE_UI_MODAL,
    'list-detail/overlay sheet-overlay: data-dialog-backdrop="→list-detail-detail" only in Effect':
      KIT_BACKDROP,
    'list-detail/overlay sheet-overlay: data-drawer-backdrop="→?" only in Effect': KIT_DRAWER,
    'list-detail/overlay sheet-portal > div: aria-hidden="true" only in React': BASE_UI_MODAL,
    'list-detail/overlay sheet-portal > div: data-base-ui-inert="" only in React': BASE_UI_MODAL,
    'list-detail/overlay sheet-portal > div: data-dialog-blocker="" only in Effect': SCRIM_LAYER,
    'list-detail/overlay sheet-portal: data-base-ui-portal="" only in React': BASE_UI_PORTAL,
    'list-detail/overlay sheet-portal: data-dialog-portal="→list-detail-detail" only in Effect': KIT_PORTAL,
    "list-detail/overlay sheet-viewport > span: 2 in React, 0 in Effect": FOCUS_GUARDS,
  },
  idReferences: [],
  gatedData: ["data-layout"],
};
