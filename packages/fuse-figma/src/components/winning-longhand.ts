/**
 * Which of a box's own declarations wins a longhand, and the value it gives it: the longhand's own, or
 * a shorthand that sets it. The capture records the longhands each declaration wins, so of
 * `gap-2 gap-y-0` the `gap` wins `column-gap` alone, and `row-gap` takes its value from `gap-y-0`.
 * `LayerStyle.winnerOf` selects the winner from that record, and the shorthand's own parser here
 * takes its value for the longhand. A reader that takes the shorthand's whole value instead reads a
 * value that lost the cascade.
 */

import { evaluateLength, normalizeCss, splitTopLevel } from "./css-values";
import type { CoverageNote, Feed, LayerStyle } from "./layer-style";

/**
 * A shorthand the cascade keeps whole: the longhands it sets, and how its value splits into theirs,
 * one per longhand in order, or undefined where the value does not split.
 */
type Shorthand = {
  readonly longhands: readonly string[];
  readonly split: (value: string) => readonly string[] | undefined;
};

/** One value for both longhands, or the first for the first and the second for the second. */
function oneOrTwo(value: string): readonly string[] | undefined {
  const [first, second = first, ...rest] = splitTopLevel(value, " ");
  return first === undefined || second === undefined || rest.length > 0 ? undefined : [first, second];
}

/**
 * The shorthands this reads through, each with its own value parser: `overflow` sets `overflow-x`
 * then `overflow-y` (CSS Overflow 3 §3), and `gap` sets `row-gap` then `column-gap` (CSS Box
 * Alignment 3 §8.3), each from one value or two. A declaration of any other property that wins a
 * longhand not its own, as `grid-column-gap` wins `column-gap`, gives it no value the build reads.
 */
const SHORTHANDS: ReadonlyMap<string, Shorthand> = new Map([
  ["overflow", { longhands: ["overflow-x", "overflow-y"], split: oneOrTwo }],
  ["gap", { longhands: ["row-gap", "column-gap"], split: oneOrTwo }],
]);

/**
 * The part of a declaration's value that sets one longhand: the whole value of the longhand's own
 * declaration, or the shorthand's value for that longhand.
 *
 * @param property - The declaration's property, the longhand or a shorthand that sets it.
 * @param value - The declaration's value, its `var()`s substituted.
 * @param longhand - The longhand.
 * @returns The longhand's value, normalized, or undefined where the property does not set the
 *   longhand or the value does not split into the shorthand's values.
 */
export function longhandPart(property: string, value: string, longhand: string): string | undefined {
  const normalized = normalizeCss(value);
  if (property === longhand) {
    return normalized;
  }
  const shorthand = SHORTHANDS.get(property);
  const index = shorthand?.longhands.indexOf(longhand) ?? -1;
  return index === -1 ? undefined : shorthand?.split(normalized)?.[index];
}

/**
 * The box's own declaration that wins a longhand, and the value it gives the longhand.
 */
export type LonghandWinner = {
  /** The longhand, as `column-gap`. */
  readonly longhand: string;
  /** The declaration's property, the longhand's own or a shorthand that sets it. */
  readonly declaration: string;
  /** The longhand's value, normalized, or undefined where the build cannot read it. */
  readonly value: string | undefined;
};

/**
 * The declaration of the box's own that wins a longhand, as the capture records it, and its value for
 * it. A property that does not inherit takes no value from the boxes around it, so where none of the
 * box's own declarations wins the longhand, it takes its initial value.
 *
 * @param style - The box's style.
 * @param longhand - A longhand that does not inherit, as `row-gap` or `overflow-x`.
 * @returns The winner, or undefined where the longhand takes its initial value.
 */
export function winningLonghand(style: LayerStyle, longhand: string): LonghandWinner | undefined {
  const declaration = style.winnerOf(longhand);
  if (declaration === undefined) {
    return undefined;
  }
  const resolved = style.resolved(declaration);
  return {
    longhand,
    declaration,
    value: resolved === undefined ? undefined : longhandPart(declaration, resolved, longhand),
  };
}

/**
 * Read the declaration that wins a longhand, mapping only its value for the longhand, as a column
 * reads its `row-gap` from the first value of a `gap` that wins it. The read notes only that
 * declaration. A `gap` whose `row-gap` a later `gap-y-0` took gives a column nothing to read, while a
 * grid of two columns still reads it for `column-gap`.
 *
 * @param style - The box's style.
 * @param winner - The longhand's winner, as {@link winningLonghand} finds it.
 * @param map - Maps the longhand's value onto a Figma field, or returns undefined where none reads it.
 * @param describe - What the mapped value became, for the coverage table.
 * @param feed - The spec fields the mapped value fills.
 * @param holder - The box that places this one, where the value fills the holder's fields, as a
 *   part's `align-self` sets its row's alignment. The read goes through `LayerStyle.readPlacing`, so
 *   on an instance part it credits the frame around the instance in the holder.
 * @returns The mapped value, or undefined where the value does not map.
 */
export function readLonghand<T>(
  style: LayerStyle,
  winner: LonghandWinner,
  map: (value: string) => T | undefined,
  describe: (mapped: T) => CoverageNote,
  feed: Feed,
  holder?: LayerStyle
): T | undefined {
  const part = (value: string) => {
    const own = longhandPart(winner.declaration, value, winner.longhand);
    return own === undefined ? undefined : map(own);
  };
  return holder === undefined
    ? style.read(winner.declaration, part, describe, feed)
    : holder.readPlacing(style, winner.declaration, part, describe, feed);
}

/**
 * A flex or grid box's gap along one axis, in pixels: 0 where none of the box's own declarations wins
 * the longhand or the winner leaves it `normal`, which is 0 there (CSS Box Alignment 3 §8.1), and the
 * winning value's length otherwise.
 *
 * @param winner - The gap longhand's winner, or undefined where it takes its initial `normal`.
 * @returns The gap, or undefined where the winning value is no length the build can read in pixels.
 */
export function gapPixels(winner: LonghandWinner | undefined): number | undefined {
  if (winner === undefined || winner.value === "normal") {
    return 0;
  }
  return winner.value === undefined ? undefined : evaluateLength(winner.value);
}
