/**
 * Which `overflow` keyword wins each axis of a box, the one place the build decides it. Each axis
 * takes its keyword from the declaration that wins its longhand, `overflow-x` or `overflow-y`, and
 * only from that one: an `overflow: hidden visible` that a later `overflow-x: visible` overrides
 * gives the box `visible` across and its own `visible` down. The shorthand's first value sets
 * `overflow-x`, and its second, or the first again, sets `overflow-y` (CSS Overflow 3 §3).
 */

import { normalizeCss } from "./css-values";
import type { LayerStyle } from "./layer-style";

/** The longhands `overflow` sets, one per axis, across and then down (CSS Overflow 3 §3). */
const OVERFLOW_AXES = ["overflow-x", "overflow-y"] as const;

/** A longhand of `overflow`, which sets one axis. */
export type OverflowAxis = (typeof OVERFLOW_AXES)[number];

/** The properties that set an axis of a box's overflow: the shorthand, then its longhands. */
export const OVERFLOW_PROPERTIES = ["overflow", ...OVERFLOW_AXES] as const;

/** A property that sets an axis of a box's overflow. */
export type OverflowProperty = (typeof OVERFLOW_PROPERTIES)[number];

/** The keywords an `overflow` longhand takes (CSS Overflow 3 §3). */
const KEYWORDS: ReadonlySet<string> = new Set(["visible", "hidden", "clip", "scroll", "auto"]);

/**
 * The overflow keywords that clip a box's content at its padding box. `auto` and `scroll` scroll it
 * too, which a static frame does not show (CSS Overflow 3 §3).
 */
const CLIPPING: ReadonlySet<string> = new Set(["hidden", "clip", "auto", "scroll"]);

/**
 * The overflow keywords that make a box a scroll container, and a `visible` on the other axis
 * compute to `auto`. `clip` clips without one (CSS Overflow 3 §3).
 */
const SCROLLING: ReadonlySet<string> = new Set(["hidden", "auto", "scroll"]);

/**
 * Whether a longhand is one of `overflow`'s.
 *
 * @param longhand - A longhand, as the capture records the ones a declaration wins.
 * @returns True for `overflow-x` and `overflow-y`.
 */
export function isOverflowAxis(longhand: string): longhand is OverflowAxis {
  return OVERFLOW_AXES.some((axis) => axis === longhand);
}

/**
 * The keyword a declaration gives one axis: a longhand's one keyword, or the shorthand's value for
 * that axis. `initial`, and `unset` on a property that does not inherit, give the initial `visible`
 * (CSS Cascade 4 §7.3).
 *
 * @param property - The declaration's property, `overflow` or the axis's own longhand.
 * @param value - The declaration's value, its `var()`s substituted.
 * @param axis - The axis.
 * @returns The keyword, or undefined where the value is not a list of overflow keywords, as a
 *   `var()` left unresolved is not, or the property does not set the axis.
 */
export function overflowKeyword(property: string, value: string, axis: OverflowAxis): string | undefined {
  const words = normalizeCss(value).toLowerCase().split(" ");
  const [first, second = first] = words;
  const keyword =
    property === axis && words.length === 1
      ? first
      : property === "overflow" && words.length <= 2
        ? axis === "overflow-x"
          ? first
          : second
        : undefined;
  if (keyword === "initial" || keyword === "unset") {
    return "visible";
  }
  return keyword !== undefined && KEYWORDS.has(keyword) ? keyword : undefined;
}

/**
 * The keyword that wins one axis of a box: the one the box's own declaration that wins the axis's
 * longhand gives it, or the initial `visible` where none does.
 *
 * @param reader - The box's style.
 * @param axis - The axis.
 * @returns The keyword, or undefined where the winning value is not one the build can read.
 */
function axisKeyword(reader: LayerStyle, axis: OverflowAxis): string | undefined {
  const property = reader.winnerOf(axis);
  return property === undefined
    ? "visible"
    : overflowKeyword(property, reader.resolved(property) ?? "", axis);
}

/**
 * The box's own declarations that clip its content at its padding box, without recording a read:
 * each `overflow`, `overflow-x` or `overflow-y` whose keyword on an axis it wins is `hidden`, `clip`,
 * `auto` or `scroll`. An `overflow: visible hidden` clips down. Once a later `overflow-y: visible`
 * wins that axis, the shorthand gives only `visible` across, and the box clips nothing.
 *
 * The box clips where the list holds any declaration. `clip` clips its own axis only, but `hidden`,
 * `auto` or `scroll` on either axis clips both, since a `visible` beside one computes to `auto` (CSS
 * Overflow 3 §3), and Figma clips both axes or neither.
 *
 * @param reader - The box's style.
 * @returns The declarations' properties, in the order of {@link OVERFLOW_PROPERTIES}, or none where
 *   the box does not clip.
 */
export function clippingDeclarations(reader: LayerStyle): readonly OverflowProperty[] {
  const winners = OVERFLOW_AXES.filter((axis) => CLIPPING.has(axisKeyword(reader, axis) ?? "")).map((axis) =>
    reader.winnerOf(axis)
  );
  return OVERFLOW_PROPERTIES.filter((property) => winners.includes(property));
}

/**
 * Whether a box is a scroll container: the keyword that wins either axis hides, scrolls or scrolls
 * on overflow (CSS Overflow 3 §3).
 *
 * @param reader - The box's style.
 * @returns True where the box is a scroll container.
 */
export function isScrollContainer(reader: LayerStyle): boolean {
  return OVERFLOW_AXES.some((axis) => SCROLLING.has(axisKeyword(reader, axis) ?? ""));
}
