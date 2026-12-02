/**
 * The CSS number grammar the functional-notation parsers share.
 */

import { clampToUnitInterval } from "./component-range.ts";

/**
 * A CSS Syntax 3 `<number-token>`: an optional sign, digits with an optional fraction, and
 * an optional exponent. The two-branch alternation stays linear on a long digit run that
 * fails to match, where the shorter `\d*\.?\d+` backtracks quadratically.
 */
export const CSS_NUMBER = "[+-]?(?:\\d*\\.\\d+|\\d+)(?:[eE][+-]?\\d+)?";

/**
 * Read a component that runs from 0 to 1 and that CSS writes as a number or a percentage, where
 * 100% is 1, such as an alpha or an `oklab()` or `oklch()` lightness. It clamps to `0..1` as CSS
 * clamps it at parse time. The text matched {@link CSS_NUMBER}, so an exponent too large for a
 * double reads as infinity and clamps to 0 or 1.
 *
 * @param value - The matched number text.
 * @param percent - The matched `%` suffix, for a component written as a percentage.
 * @returns The component in `0..1`.
 */
export function readUnitComponent(value: string, percent?: string): number {
  return clampToUnitInterval(Number(value) / (percent === "%" ? 100 : 1));
}

/**
 * Read an alpha as {@link readUnitComponent} reads it.
 *
 * @param value - The matched number text, or `undefined` when the color wrote no alpha.
 * @param percent - The matched `%` suffix, for a notation that accepts a percentage alpha.
 * @returns The alpha in `0..1`, and `1` when the color wrote none.
 */
export function readAlpha(value: string | undefined, percent?: string): number {
  return value === undefined ? 1 : readUnitComponent(value, percent);
}
