import { expect, vi } from "vitest";

import { mountFileUpload } from "../../fixtures/effect/file-upload";
import type { FilePickerFixtureOptions } from "../../fixtures/effect/file-upload";
import { renderFileUploadOracle } from "../../fixtures/react/file-upload";
import { differenceCase, forCases } from "../parity-module";
import type { ParityModule } from "../parity-module";

const SLOTS = new Set([
  "file-upload",
  "file-upload-dropzone",
  "file-upload-trigger",
  "file-upload-description",
]);

const STATES: ReadonlyArray<readonly [string, FilePickerFixtureOptions]> = [
  ["enabled", { disabled: false }],
  ["disabled", { disabled: true }],
  ["posting", { disabled: false, posting: true }],
];

/** Why Effect draws no picker input. */
const PICKER_INPUT =
  "React Fuse's Root holds the hidden file input its picker opens; the Effect intake opens a detached input through HtmlFiles.pick, as the kit's FileDrop does, and draws only the posting input the consumer places";

const NAMES = STATES.map(([state]) => `file-upload/${state}`);

/** The FileUpload, enabled, disabled, and posting a required, empty list. */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    differenceCase(`FileUpload ${state}`, `file-upload/${state}`, async (compare) => {
      const { host: oracle } = renderFileUploadOracle(options);
      const { host: effect } = mountFileUpload(options);
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="file-upload-trigger"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {
    'file-upload/disabled file-upload-trigger: data-disabled="" only in Effect':
      "the Effect trigger writes data-disabled as the kit's FileDrop trigger does; React Fuse's Trigger carries the native disabled alone",
  },
  recorded: {
    ...forCases(
      NAMES.filter((name) => name !== "file-upload/posting"),
      "file-upload > input: 1 in React, 0 in Effect",
      PICKER_INPUT
    ),
    "file-upload/posting file-upload > input: 2 in React, 1 in Effect": PICKER_INPUT,
    'file-upload/posting file-upload > input #1: aria-hidden="true" only in Effect': `${PICKER_INPUT}. So the record pairs React's hidden picker input, its first, with Effect's posting input, its only one; React's posting input, its second, is aria-hidden too`,
  },
  idReferences: [],
  // The drag states each side writes, absent in both while no drag is over the root.
  gatedData: ["data-drag-over", "data-dragging", "data-drop-target"],
};
