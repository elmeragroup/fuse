/**
 * The value axis of one layout. The domain holds the data's extent, 0 under the zero baseline and
 * every `yInclude` value, niced with d3-array's rule for 5 ticks. Flat and near-flat extents widen
 * first, because d3 cannot nice a range of zero width. No bound or tick is ever −0.
 */
import { tickStep } from "d3-array";

import { linearScale, niceScale, scaleTicks } from "./linear-scale";
import { sameItems } from "./same-items";

/** Whether a layout's domain keeps 0. */
export type Baseline = "zero" | "none";

/** The inputs of a value domain. */
export type ValueDomainInput = {
  /** Every drawn value of the layout's series, stack ends included. The domain skips non-finite values. */
  readonly values: Iterable<number>;
  /** `"zero"` keeps 0 in the domain. */
  readonly baseline: Baseline;
  /** Values the domain must reach, such as a price cap. */
  readonly include?: readonly number[];
  /**
   * The tick count the nice step aims for. 5 by default, the value axis's. A scatter chart's x
   * axis aims for 10, d3's own default, since it runs along the plot's long side.
   */
  readonly count?: number;
  /** The smallest power of ten the value format prints, or 0 for no limit. */
  readonly finestStep?: number;
};

/** A niced value domain and its ticks. */
export type ValueDomain = {
  /** The lower and upper bound. */
  readonly domain: readonly [number, number];
  /** The tick values, lowest first. */
  readonly ticks: readonly number[];
};

/** Every value axis aims for 5 ticks, as the Figma price chart does. */
const TICK_COUNT = 5;

/**
 * The tick count a numeric x axis aims for, d3's own default, since it runs along the plot's long
 * side: a scatter chart's x axis and a cartesian chart's linear one.
 */
export const X_TICK_COUNT = 10;

/**
 * A range narrower than this fraction of its magnitude follows the flat rule. A double carries
 * about 16 significant digits, so closer ticks format as duplicates.
 */
export const NARROW = 1e-12;

/**
 * The largest magnitude a value may have. 1e15 Wh is 1 PWh, and the d3 tick port stays exact up to
 * it, so a larger value breaks d3's nice step: a reading above it counts as missing and a scatter
 * coordinate above it skips its row.
 */
export const VALUE_LIMIT = 1e15;

/**
 * Whether a value is finite and within `VALUE_LIMIT`, the bound every chart value keeps.
 *
 * @param value - The value.
 * @returns True when the value is finite and its magnitude is at most 1e15.
 */
export function isBoundedValue(value: number): boolean {
  return Number.isFinite(value) && Math.abs(value) <= VALUE_LIMIT;
}

/**
 * A magnitude below this counts as 0 in the domain. It mirrors the 1e15 upper bound, and below it
 * d3's step search overflows, so a subnormal such as 5e-324 would yield no tick at all.
 */
const TINY = 1e-15;

/** The domain of a layout with no value, `[0, 1]` with d3's ticks. */
export const EMPTY_DOMAIN: ValueDomain = { domain: [0, 1], ticks: [0, 0.2, 0.4, 0.6, 0.8, 1] };

/**
 * Whether two value domains hold the same bounds and ticks, as a data update that keeps a linear
 * axis's x range builds them.
 *
 * @param a - One domain, or null.
 * @param b - The other, or null.
 * @returns Whether they match.
 */
export function sameValueDomain(a: ValueDomain | null, b: ValueDomain | null): boolean {
  if (a === null || b === null) return a === b;
  return sameItems(a.domain, b.domain) && sameItems(a.ticks, b.ticks);
}

/** Turns −0 into 0 and leaves every other number alone. */
function withoutNegativeZero(value: number): number {
  return value === 0 ? 0 : value;
}

/**
 * The printable steps that hold `lo` to `hi` and `margin` whole steps on each side of their middle.
 * The margin counts whole steps so 0.2 plus one tenth lands on 0.3.
 */
function printableDomain(lo: number, hi: number, step: number, margin: number): ValueDomain {
  const per = Math.round(1 / step);
  // Compare in series units because 0.29 * 100 falls just short of 29.
  const below = (value: number): number => {
    const index = Math.round(value * per);
    return index / per > value ? index - 1 : index;
  };
  const above = (value: number): number => {
    const index = Math.round(value * per);
    return index / per < value ? index + 1 : index;
  };
  // A step's quotient can round to just inside an end the middle's margin should pass, so the ends count too.
  const middle = (lo + hi) / 2;
  const first = Math.min(below(lo), below(middle) - margin);
  const last = Math.max(above(hi), above(middle) + margin);
  return {
    domain: [withoutNegativeZero(first / per), withoutNegativeZero(last / per)],
    ticks: Array.from({ length: last - first + 1 }, (_, index) => (first + index) / per),
  };
}

/** The nice domain and ticks of an extent, through the scale functions the d3 oracle checks. */
function niced(lo: number, hi: number, count: number, finestStep: number): ValueDomain {
  if (finestStep > 0 && tickStep(lo, hi, count) < finestStep) {
    return printableDomain(lo, hi, finestStep, 0);
  }
  const scale = niceScale(linearScale([lo, hi], [0, 1]), count);
  const [start, stop] = scale.domain;
  return {
    domain: [withoutNegativeZero(start), withoutNegativeZero(stop)],
    ticks: scaleTicks(scale, count).map(withoutNegativeZero),
  };
}

/**
 * Computes a layout's value domain.
 *
 * - With no value and no include, the domain is `[0, 1]` unless whole numbers need room on both sides of 0.
 * - Under `"zero"` an all-zero series gives `[0, 1]` with the single tick 0, because zero is a
 *   reading and the baseline sits at the plot bottom.
 * - A flat or near-flat extent under `"none"` widens by a tenth of its magnitude, or to ±1 at 0.
 *   It leaves at least one printable step on each side.
 *
 * @param input - The drawn values, the baseline and the include list.
 * @returns The niced domain and its ticks.
 */
export function valueDomain(input: ValueDomainInput): ValueDomain {
  let lo = Number.POSITIVE_INFINITY;
  let hi = Number.NEGATIVE_INFINITY;
  const take = (raw: number): void => {
    if (!Number.isFinite(raw)) return;
    const value = Math.abs(raw) < TINY ? 0 : raw;
    if (value < lo) lo = value;
    if (value > hi) hi = value;
  };
  for (const value of input.values) take(value);
  for (const value of input.include ?? []) take(value);
  const finestStep = input.finestStep ?? 0;
  const count = input.count ?? TICK_COUNT;
  if (lo > hi) return finestStep >= 1 ? niced(-finestStep, finestStep, count, finestStep) : EMPTY_DOMAIN;
  if (input.baseline === "zero") take(0);
  lo = withoutNegativeZero(lo);
  hi = withoutNegativeZero(hi);
  if (lo === 0 && hi === 0 && input.baseline === "zero") return { domain: [0, 1], ticks: [0] };
  if (hi - lo <= Math.max(Math.abs(lo), Math.abs(hi)) * NARROW) {
    const middle = (lo + hi) / 2;
    const spread = middle === 0 ? 1 : Math.abs(middle) / 10;
    if (spread <= finestStep) return printableDomain(lo, hi, finestStep, 1);
    return niced(middle - spread, middle + spread, count, finestStep);
  }
  if (input.baseline === "none" && hi - lo < 2 * finestStep) {
    return printableDomain(lo, hi, finestStep, 1);
  }
  return niced(lo, hi, count, finestStep);
}
