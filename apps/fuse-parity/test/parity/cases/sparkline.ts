import { expect, vi } from "vitest";

import { mountSparkline } from "../../fixtures/effect/sparkline";
import type { SparklineFixtureOptions } from "../../fixtures/effect/sparkline";
import { renderSparklineOracle } from "../../fixtures/react/sparkline";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

/** The Sparkline's parts, and SparklineHover's. */
const SLOTS = new Set([
  "sparkline",
  "sparkline-path",
  "sparkline-bar",
  "sparkline-dot",
  "sparkline-reference",
  "sparkline-value",
  "sparkline-crosshair",
  "sparkline-glide",
  "sparkline-hover",
]);

const STATES: ReadonlyArray<SparklineFixtureOptions["state"]> = ["line", "area", "bar", "still", "gliding"];

/** The Sparkline in each of its variants, without hover, and inside a SparklineHover. */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map((state) =>
    differenceCase(`Sparkline ${state}`, `sparkline/${state}`, async (compare) => {
      const { host: oracle } = renderSparklineOracle({ state });
      const { host: effect } = mountSparkline({ state });
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="sparkline"]')).not.toBeNull();
        if (state === "gliding") {
          expect(effect.querySelector("[data-glide]")).not.toBeNull();
          expect(oracle.querySelector("[data-glide]")).not.toBeNull();
        }
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: [],
};
