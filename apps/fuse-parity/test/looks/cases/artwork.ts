import { mountArtwork } from "../../fixtures/effect/artwork";
import { renderArtworkOracle } from "../../fixtures/react/artwork";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * Icons in each weight, a bespoke icon with theme fills, a logo with gradients, a brand logo, an
 * emoji and the illustration, drawn from core's data on both sides.
 */
export const looks: LooksModule = {
  order: 40,
  cases: [
    columnsCase({
      name: "artwork",
      draw: (react, effect, theme) => {
        const oracle = renderArtworkOracle(theme);
        react.append(oracle.host);
        const fixture = mountArtwork(effect);
        return async () => {
          oracle.unmount();
          await fixture.stop();
        };
      },
      ready: '[data-testid="artwork"] svg',
      subject: '[data-testid="artwork"]',
    }),
  ],
};
