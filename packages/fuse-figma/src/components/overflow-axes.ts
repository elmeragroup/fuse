/**
 * Which `overflow` keyword wins each axis of a box, the one place the build decides it. Each axis
 * takes its keyword from the declaration that wins its longhand, `overflow-x` or `overflow-y`, and
 * only from that one: an `overflow: hidden visible` that a later `overflow-x: visible` overrides
 * gives the box `visible` across and its own `visible` down. The shorthand's first value sets
 * `overflow-x`, and its second, or the first again, sets `overflow-y` (CSS Overflow 3 §3).
 */

import type { LayerStyle } from "./layer-style";
import { longhandPart, winningLonghand } from "./winning-longhand";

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
  return keywordOf(longhandPart(property, value, axis));
}

/**
 * The overflow keyword a longhand's value names, with `initial` and `unset` as the initial `visible`.
 *
 * @param value - The longhand's value, or undefined where the build cannot read it.
 * @returns The keyword, or undefined where the value is not one.
 */
function keywordOf(value: string | undefined): string | undefined {
  const keyword = value?.toLowerCase();
  if (keyword === "initial" || keyword === "unset") {
    return "visible";
  }
  return keyword !== undefined && KEYWORDS.has(keyword) ? keyword : undefined;
}

/** One axis of a box's overflow: the declaration that wins it, and the keyword it writes and computes to. */
type AxisOverflow = {
  /** The declaration of the box's own that wins the axis, or undefined where it takes `visible`. */
  readonly declaration: string | undefined;
  /** The keyword the winner writes, or undefined where the build cannot read it. */
  readonly written: string | undefined;
  /**
   * The keyword it computes to: beside a `hidden`, `auto` or `scroll` on the other axis, a `visible`
   * computes to `auto` and a `clip` to `hidden` (CSS Overflow 3 §3), so `overflow-hidden
   * overflow-x-visible` makes a box whose `overflow-x` computes to `auto`.
   */
  readonly computed: string | undefined;
};

/** What a box's overflow does, from the declarations that win its two axes. */
export type BoxOverflow = {
  /** Whether each axis clips: it computes to `hidden`, `clip`, `auto` or `scroll` (CSS Overflow 3 §3). */
  readonly clips: Readonly<Record<OverflowAxis, boolean>>;
  /**
   * Whether the box is a scroll container: the keyword that wins either axis hides, scrolls or
   * scrolls on overflow (CSS Overflow 3 §3).
   */
  readonly scrollContainer: boolean;
  /**
   * The box's own declarations that clip its content at its padding box: each that wins an axis that
   * clips. An `overflow: visible hidden` clips down, and across too, since its `visible` computes to
   * `auto` beside the `hidden`. Once a later `overflow-y: visible` wins that axis, the shorthand gives
   * only `visible` across, and the box clips nothing.
   *
   * The box clips where the list holds any declaration. `clip` clips its own axis only, but `hidden`,
   * `auto` or `scroll` on either axis clips both, and Figma clips both axes or neither. The
   * declarations that write a clipping keyword come first, each group in the order of
   * {@link OVERFLOW_PROPERTIES}, so the first names what makes the box clip: of
   * `overflow-x-visible overflow-y-hidden`, the `overflow-y`.
   */
  readonly clipping: readonly OverflowProperty[];
  /**
   * The box's own declarations that win an axis with a value the build reads no keyword from, as
   * `overflow-x: overlay`. Such an axis counts as clipping nothing in the fields above, which may
   * not hold, so a reader that needs to know refuses where this is not empty.
   */
  readonly unread: readonly string[];
};

/**
 * Read a box's overflow once from the declarations that win its two axes.
 *
 * @param style - The box's style.
 * @returns Which axes clip, whether the box is a scroll container, the declarations that clip, and
 *   those whose keyword the build cannot read.
 */
export function boxOverflow(style: LayerStyle): BoxOverflow {
  const won = (axis: OverflowAxis) => {
    const winner = winningLonghand(style, axis);
    return {
      declaration: winner?.declaration,
      written: winner === undefined ? "visible" : keywordOf(winner.value),
    };
  };
  const across = won("overflow-x");
  const down = won("overflow-y");
  const x: AxisOverflow = { ...across, computed: computedKeyword(across.written, down.written) };
  const y: AxisOverflow = { ...down, computed: computedKeyword(down.written, across.written) };
  const declarations = (clips: (axis: AxisOverflow) => boolean): readonly OverflowProperty[] =>
    OVERFLOW_PROPERTIES.filter((property) =>
      [x, y].some((axis) => clips(axis) && axis.declaration === property)
    );
  const written = declarations((axis) => CLIPPING.has(axis.written ?? ""));
  const computed = declarations((axis) => CLIPPING.has(axis.computed ?? ""));
  return {
    clips: { "overflow-x": CLIPPING.has(x.computed ?? ""), "overflow-y": CLIPPING.has(y.computed ?? "") },
    scrollContainer: [x, y].some((axis) => SCROLLING.has(axis.written ?? "")),
    clipping: [...written, ...computed.filter((property) => !written.includes(property))],
    unread: [x, y].flatMap(({ declaration, written }) =>
      declaration !== undefined && written === undefined ? [declaration] : []
    ),
  };
}

/** The keyword an axis computes to, from its own written keyword and the other axis's. */
function computedKeyword(own: string | undefined, other: string | undefined): string | undefined {
  if (!SCROLLING.has(other ?? "")) {
    return own;
  }
  return own === "visible" ? "auto" : own === "clip" ? "hidden" : own;
}
