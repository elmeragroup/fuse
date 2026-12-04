import { expect } from "vitest";

import { mountFileUpload } from "../../fixtures/effect/file-upload";
import { renderFileUploadOracle } from "../../fixtures/react/file-upload";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * The FileUpload's dropzone with its trigger and description. Zero differing pixels proves the
 * renderers match, not that either is styled, so the case first holds both dropzones to the
 * recipe's dashed border: a sheet that misses the recipe's classes leaves no border.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    columnsCase({
      name: "file-upload",
      draw: (react, effect, theme) => {
        const oracle = renderFileUploadOracle({ disabled: false }, theme);
        react.append(oracle.host);
        const adapter = mountFileUpload({ disabled: false }, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: '[data-slot="file-upload-trigger"]',
      check: (sheet) => {
        for (const zone of document.querySelectorAll('[data-slot="file-upload-dropzone"]')) {
          expect(getComputedStyle(zone).borderTopStyle, `${sheet}: the dropzone's dashed border`).toBe(
            "dashed"
          );
        }
      },
    }),
  ],
};
