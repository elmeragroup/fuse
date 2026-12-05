import { expect } from "vitest";

import { mountTextarea, TEXTAREA_DEFAULTS } from "../../fixtures/effect/textarea";
import { renderTextareaOracle } from "../../fixtures/react/textarea";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * The Textarea in a Field, holding two lines, at each size. Each textarea is first held to the
 * recipe's 64px minimum height, so a sheet that misses the recipe cannot pass.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: (["default", "sm"] as const).map((size) =>
    columnsCase({
      name: `textarea-${size}`,
      draw: (react, effect, theme) => {
        const options = { ...TEXTAREA_DEFAULTS, size };
        const oracle = renderTextareaOracle(options, theme);
        react.append(oracle.host);
        const fixture = mountTextarea(options, effect);
        return async () => {
          oracle.unmount();
          await fixture.stop();
        };
      },
      ready: "textarea",
      check: (sheet) => {
        for (const area of document.querySelectorAll("textarea")) {
          expect(getComputedStyle(area).minHeight, `${sheet}: the textarea recipe's height`).toBe("64px");
        }
      },
    })
  ),
};
