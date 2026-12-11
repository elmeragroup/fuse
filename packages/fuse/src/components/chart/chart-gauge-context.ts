"use client";

/**
 * What a gauge's Root shares with its parts: the model its props describe and the frame that paints
 * every mark from one value per frame. It is a small module of its own, so the scope every chart
 * Root starts can reset it without importing the gauge's modules.
 */
import { createContext, use } from "react";

import type { GaugeFrame } from "@elmeragroup/fuse-core/components/chart/gauge-frame";
import type { GaugeModel } from "@elmeragroup/fuse-core/components/chart/gauge-model";
import { ChartCompositionError } from "@elmeragroup/fuse-core/components/chart/layout/errors";

/** What a gauge part reads from its Root. */
export type GaugeContextValue = {
  readonly model: GaugeModel;
  readonly frame: GaugeFrame;
};

/**
 * The enclosing gauge Root, or null outside one. Every chart Root's own scope resets it, so a gauge
 * part under another family's Root nested in a gauge throws `part-outside-root`.
 */
export const GaugeContext = createContext<GaugeContextValue | null>(null);

/**
 * Reads the enclosing gauge Root.
 *
 * @param part - The calling part's display name, which the error names.
 * @returns The Root's context.
 * @throws {ChartCompositionError} `part-outside-root` when no `GaugeChart.Root` encloses the part.
 */
export function useGaugeContext(part: string): GaugeContextValue {
  const value = use(GaugeContext);
  if (value === null) {
    throw new ChartCompositionError(
      part,
      "part-outside-root",
      "must be used within GaugeChart.Root. Wrap the chart's parts in it."
    );
  }
  return value;
}
