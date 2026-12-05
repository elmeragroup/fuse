import { expect, vi } from "vitest";

import { mountAspectRatio } from "../../fixtures/effect/aspect-ratio";
import type { AspectRatioFixtureOptions } from "../../fixtures/effect/aspect-ratio";
import { renderAspectRatioOracle } from "../../fixtures/react/aspect-ratio";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

const SLOTS = new Set(["aspect-ratio"]);

const RATIOS: ReadonlyArray<AspectRatioFixtureOptions["ratio"]> = ["1:1", "16:9", "9:16"];

/** The AspectRatio at three of its ratios. */
export const parity: ParityModule = {
  order: 1000,
  cases: RATIOS.map((ratio) =>
    differenceCase(`AspectRatio ${ratio}`, `aspect-ratio/${ratio}`, async (compare) => {
      const { host: oracle } = renderAspectRatioOracle({ ratio });
      const { host: effect } = mountAspectRatio({ ratio });
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="aspect-ratio"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: [],
};
