/**
 * The names of a Sparkline's server markup and the place its hover marks rest at: what the
 * hook-free component writes and what CSS, or a client module that reads the markup back, selects
 * by and reads. Both renderers draw the same markup from these names.
 *
 * Each slot is an attribute object a part spreads, so the density lint and the theme studio read
 * the slot here as a literal `data-slot`.
 */
import type { SparklinePoint, SparklineSpan } from "./layout/sparkline-layout";

/**
 * The private attributes `SparklineHover` finds the svg, each value group and the glide group by.
 * Only Fuse writes them, so the lookups do not depend on `data-slot`, which CSS and the theme
 * studio read.
 */
export const SPARKLINE_MARKER = {
  root: "data-sparkline",
  value: "data-sparkline-value",
  glide: "data-sparkline-glide",
} as const;

/**
 * The `data-slot` of each Sparkline part, as the attributes a part spreads. The svg, a value group
 * and the glide group also take their `SPARKLINE_MARKER`.
 */
export const SPARKLINE_SLOT = {
  root: { "data-slot": "sparkline", [SPARKLINE_MARKER.root]: "" },
  path: { "data-slot": "sparkline-path" },
  bar: { "data-slot": "sparkline-bar" },
  dot: { "data-slot": "sparkline-dot" },
  reference: { "data-slot": "sparkline-reference" },
  value: { "data-slot": "sparkline-value", [SPARKLINE_MARKER.value]: "" },
  crosshair: { "data-slot": "sparkline-crosshair" },
  glide: { "data-slot": "sparkline-glide", [SPARKLINE_MARKER.glide]: "" },
} as const;

/**
 * The `data-part` values a Sparkline's parts take: a value's hit cell, the hover dot, the
 * highlight a hover shows at full strength, an area's fill and the zero line; and, inside the
 * glide group, the marks `SparklineHover` moves and the groups that translate them.
 */
export const SPARKLINE_PART = {
  hit: "hit",
  hover: "hover",
  highlight: "highlight",
  fill: "fill",
  zero: "zero",
  glide: "glide",
  crosshair: "crosshair",
  dot: "dot",
  bandStart: "band-start",
  bandEnd: "band-end",
} as const;

/**
 * A place to mark, in percent of the box, with the band its highlight clips to, if it has one.
 * The part that marks it writes `--_value-x` and `--_value-y`, and `--_band-start` and
 * `--_band-end` with a band, which CSS places the crosshair, the dot and the highlight by.
 */
export type SparklineMarkPlace = SparklinePoint & { readonly band?: SparklineSpan };

/**
 * A Sparkline's accessible name: its label, then the range sentence. The name reads as two
 * sentences, so a label without its own stop takes one.
 *
 * @param label - The consumer's label.
 * @param sentence - The range sentence, or the consumer's description.
 * @returns The name.
 */
export function sparklineName(label: string, sentence: string): string {
  return /[.!?:]$/u.test(label) ? `${label} ${sentence}` : `${label}. ${sentence}`;
}
