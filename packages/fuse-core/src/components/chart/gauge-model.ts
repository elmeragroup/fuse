import type { SupportedLocale } from "../../intl/supported-locale";
/**
 * What a gauge's Root reads from its props, in every renderer: the geometry its domain and angles
 * describe, which a new reading leaves as it is, the reading with its place against the domain,
 * and the one share of the domain the Root's loop moves. The errors a Root's props break are
 * thrown here, so each renderer names them alike.
 */
import type { ValueFormat } from "./format/value-format";
import { ChartCompositionError, ChartDataError, DATA_MESSAGES, isChartDevelopment } from "./layout/errors";
import { GAUGE_RADII, gaugePlace } from "./layout/gauge";
import type { GaugeDomain, GaugePlace } from "./layout/gauge";
import { parseSweep, sweepBox } from "./layout/polar-angle";
import type { Sweep, SweepBox } from "./layout/polar-angle";
import { GAUGE_INTRO_START_MS, introDelay } from "./layout/polar-motion";
import type { IntroPace } from "./layout/polar-motion";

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

/**
 * A gauge's geometry from its Root's domain and angles.
 *
 * @param part - The Root's display name, which an error names.
 * @param min - The value at the sweep's start.
 * @param max - The value at its end.
 * @param startAngle - Where the sweep starts.
 * @param endAngle - Where it ends.
 * @returns The geometry.
 * @throws {ChartCompositionError} `invalid-gauge-domain` for a `max` at or below `min`, and
 *   `invalid-sweep` for an angle that is not a finite number.
 */
export function gaugeGeometry(
  part: string,
  min: number,
  max: number,
  startAngle: number,
  endAngle: number
): GaugeGeometry {
  if (!Number.isFinite(min) || !Number.isFinite(max) || !(max > min)) {
    throw new ChartCompositionError(
      part,
      "invalid-gauge-domain",
      `received min ${String(min)} and max ${String(max)}. Pass finite numbers with max above min.`
    );
  }
  const sweep = parseSweep(part, startAngle, endAngle);
  return { domain: { min, max }, sweep, box: sweepBox(sweep) };
}

/** A reading, and whether its value broke the finite-number rule, which production draws as null. */
export type GaugeReadingResult = { readonly reading: GaugeReading; readonly nonFinite: boolean };

/**
 * A gauge's reading from its Root's value.
 *
 * @param part - The Root's display name, which an error names.
 * @param geometry - The gauge's geometry, whose domain places the value.
 * @param value - The value, or null.
 * @returns The reading.
 * @throws {ChartDataError} `non-finite-value` in development for a value that is not finite.
 */
export function gaugeReading(
  part: string,
  geometry: GaugeGeometry,
  value: number | null
): GaugeReadingResult {
  const nonFinite = value !== null && !Number.isFinite(value);
  if (nonFinite && isChartDevelopment()) {
    throw new ChartDataError(part, "non-finite-value", DATA_MESSAGES["non-finite-value"]);
  }
  if (value === null || nonFinite) return { reading: { kind: "empty" }, nonFinite };
  return { reading: { kind: "value", value, place: gaugePlace(geometry.domain, value) }, nonFinite };
}

/**
 * How long a gauge's entrance runs: its one sweep, from its start.
 *
 * @param pace - The figure's pace.
 * @returns The span in milliseconds.
 */
export function gaugeSpan(pace: IntroPace): number {
  return pace.intro + introDelay("gauge", 0, pace);
}

/** The scale the layers inside a missing Track close in by: out by the notches' depth. */
export const GAUGE_CLOSED = 1 / GAUGE_RADII.notchInner;

/** When the center's digits start counting: as the sweep starts. */
export const REEL_DELAY = `${String(GAUGE_INTRO_START_MS)}ms`;
