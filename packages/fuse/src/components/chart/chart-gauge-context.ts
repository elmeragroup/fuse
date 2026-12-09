"use client";

/**
 * What a gauge's Root shares with its parts: the model its props describe and the frame that paints
 * every mark from one value per frame. It is a small module of its own, so the scope every chart
 * Root starts can reset it without importing the gauge's modules.
 */
import { createContext, use } from "react";

import { ChartCompositionError } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import type { GaugeDomain, GaugePlace } from "@elmeragroup/fuse-core/components/chart/layout/gauge";
import type { Sweep, SweepBox } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import type { GaugeFrame } from "./chart-gauge-frame";
import type { ValueFormat } from "./chart-types";

/** A gauge's reading: none, which Empty shows, or a value with its place against the domain. */
export type GaugeReading =
  | { readonly kind: "empty" }
  | {
      readonly kind: "value";
      /** The true value, which the center and the meter's text print. */
      readonly value: number;
      readonly place: GaugePlace;
    };

/**
 * What a gauge's domain and angles describe, which a new reading leaves as it is, so the parts that
 * lay out from it key their layout on it alone.
 */
export type GaugeGeometry = {
  readonly domain: GaugeDomain;
  readonly sweep: Sweep;
  /** The sweep's box in units of the outer radius, whose aspect the cell keeps. */
  readonly box: SweepBox;
};

/** What a gauge's Root's props describe. */
export type GaugeModel = {
  readonly geometry: GaugeGeometry;
  readonly reading: GaugeReading;
  /**
   * The reading's share of the domain at rest, from 0 at `min` to 1 at `max`, clamped, and 0 while
   * the chart has no reading. It is the one number the loop moves and every painter draws from.
   */
  readonly rest: number;
  /** Root's value format, which the center, the meter's text and the ruler's labels read. */
  readonly format: ValueFormat;
  readonly locale: SupportedLocale;
};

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
