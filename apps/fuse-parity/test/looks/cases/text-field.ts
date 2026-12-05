import { mountTextField } from "../../fixtures/effect/form-controls";
import { renderTextFieldOracle } from "../../fixtures/react/form-controls";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/** The Form, Field, Input and Button, invalid. */
export const looks: LooksModule = {
  order: 30,
  cases: [
    columnsCase({
      name: "text-field-invalid",
      draw: (react, effect, theme) => {
        const oracle = renderTextFieldOracle({ invalid: true }, theme);
        react.append(oracle.host);
        const fixture = mountTextField({ invalid: true }, effect);
        return async () => {
          oracle.unmount();
          await fixture.stop();
        };
      },
      ready: '[data-slot="field-error"]',
    }),
  ],
};
