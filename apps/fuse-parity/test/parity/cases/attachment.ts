import { expect, vi } from "vitest";

import { mountAttachment, ATTACHMENT_DEFAULTS } from "../../fixtures/effect/attachment";
import type { AttachmentFixtureOptions } from "../../fixtures/effect/attachment";
import { renderAttachmentOracle } from "../../fixtures/react/attachment";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { SCROLL_AREA_GATED_DATA } from "./scroll-area";

const SLOTS = new Set([
  "attachment-group",
  "attachment-group-viewport",
  "attachment-group-list",
  "attachment-group-focus-indicator",
  "attachment",
  "attachment-media",
  "attachment-content",
  "attachment-title",
  "attachment-description",
  "attachment-actions",
  "attachment-action",
  "attachment-trigger",
  "scroll-area-scrollbar",
  "scroll-area-thumb",
]);

/** The cause of the kit's scroll area markers. */
const KIT_SCROLL_AREA =
  "the kit's marker that ties a scroll area's parts to its root, which its mount finds them by";

/** The cause of Base UI's scroll area ids. */
const BASE_UI_SCROLL_AREA = "Base UI's own id for a scroll area's part";

const SCROLLBAR = '[data-slot="scroll-area-scrollbar"]';

/** Each state, and whether its group overflows the parity frame and so draws a scrollbar. */
const STATES: ReadonlyArray<readonly [string, AttachmentFixtureOptions, boolean]> = [
  ["row", ATTACHMENT_DEFAULTS, true],
  ["uploading tile", { state: "uploading", orientation: "vertical" }, false],
];

/** The Attachment in each of its states. */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options, overflows]) =>
    differenceCase(`Attachment ${state}`, `attachment/${state}`, async (compare) => {
      const { host: oracle } = renderAttachmentOracle(options);
      const { host: effect } = mountAttachment(options);
      // A scroll area draws its scrollbar once it has measured an overflow, so a case whose groups
      // overflow waits until both have.
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="attachment"]')).not.toBeNull();
        expect(effect.querySelectorAll(SCROLLBAR)).toHaveLength(oracle.querySelectorAll(SCROLLBAR).length);
        expect(oracle.querySelectorAll(SCROLLBAR)).toHaveLength(overflows ? 1 : 0);
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {},
  recorded: {
    ...Object.fromEntries(
      ["row", "uploading tile"].flatMap((state) => [
        [
          `attachment/${state} attachment-group-list: data-scroll-area-content="→?" only in Effect`,
          KIT_SCROLL_AREA,
        ],
        [
          `attachment/${state} attachment-group-viewport: data-scroll-area-viewport="→?" only in Effect`,
          KIT_SCROLL_AREA,
        ],
        [`attachment/${state} attachment-group-viewport: data-id="→?" only in React`, BASE_UI_SCROLL_AREA],
      ])
    ),
    'attachment/row scroll-area-scrollbar: data-scroll-area-scrollbar-x="→?" only in Effect': KIT_SCROLL_AREA,
    'attachment/row scroll-area-thumb: data-scroll-area-thumb-x="→?" only in Effect': KIT_SCROLL_AREA,
    'attachment/row scroll-area-scrollbar: data-id="→?" only in React': BASE_UI_SCROLL_AREA,
  },
  idReferences: [
    // Base UI's and the kit's markers that tie a scroll area's parts to one another, generated keys
    // that no element carries as its id, which would otherwise print the mount's key.
    "data-id",
    "data-scroll-area-content",
    "data-scroll-area-viewport",
    "data-scroll-area-scrollbar-x",
    "data-scroll-area-thumb-x",
  ],
  gatedData: ["data-state", ...SCROLL_AREA_GATED_DATA],
};
