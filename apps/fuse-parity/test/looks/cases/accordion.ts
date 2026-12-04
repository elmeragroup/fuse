import { mountAccordion } from "../../fixtures/effect/accordion";
import { renderAccordionOracle } from "../../fixtures/react/accordion";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/** The accordion with its first item open. */
export const looks: LooksModule = {
  order: 20,
  cases: [
    columnsCase({
      name: "accordion",
      draw: (react, effect, theme) => {
        const oracle = renderAccordionOracle(["shipping"], theme);
        react.append(oracle.host);
        const adapter = mountAccordion(["shipping"], effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: '[data-slot="accordion-content"]',
      // The root alone: the Effect fixture prints its reports below it.
      subject: '[data-slot="accordion"]',
    }),
  ],
};
