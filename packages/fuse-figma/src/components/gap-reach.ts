/**
 * Which boxes a gap separates anything in: the items of a flex or grid container, and the columns of
 * a multi-column one (CSS Box Alignment 3 §8). `box-mapping.ts` spaces a box's layers by its gap only
 * where it separates items and drops it where it separates nothing, and `width-cap.ts` takes a gap
 * out of a row's room everywhere but there.
 */

import { normalizeCss, splitTopLevel } from "./css-values";
import type { LayerStyle } from "./layer-style";

/** The displays of a flex or grid container, whose items a gap separates (CSS Box Alignment 3 §8). */
const GAP_DISPLAYS: ReadonlySet<string> = new Set(["flex", "inline-flex", "grid", "inline-grid"]);

/** The properties that make a block a multi-column container, whose columns `column-gap` separates. */
const MULTI_COLUMN = ["columns", "column-count", "column-width"] as const;

/**
 * What a box's gaps separate, by its `display` as `box-flow.ts` reads it, as declared (CSS Box
 * Alignment 3 §8):
 *
 * - `items`: a flex or grid container's items.
 * - `nothing`: a `display` the build reads that makes no such container, as a block or a table row.
 * - `unread`: a `display` the build does not read, as one that binds a variable or spells two
 *   keywords, so it cannot tell what the gaps separate.
 *
 * @param style - The box's style.
 */
export function gapReach(style: LayerStyle): "items" | "nothing" | "unread" {
  const display = normalizeCss(style.raw("display") ?? "");
  if (GAP_DISPLAYS.has(display)) {
    return "items";
  }
  return display.includes("var(") || display.includes(" ") ? "unread" : "nothing";
}

/**
 * Whether a box may be a multi-column container, whose columns `column-gap` separates (CSS
 * Multi-column 1 §4.1): it declares a `columns`, `column-count` or `column-width` other than `auto`.
 * Both `auto`, as `columns-auto` sets them, make no multi-column container (§3), so a gap there
 * separates nothing.
 *
 * @param style - The box's style.
 */
export function makesColumns(style: LayerStyle): boolean {
  return MULTI_COLUMN.some((property) => {
    const value = style.resolved(property);
    return (
      value !== undefined &&
      splitTopLevel(normalizeCss(value), " ").some((token) => token.toLowerCase() !== "auto")
    );
  });
}
