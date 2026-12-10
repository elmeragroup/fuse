/**
 * How a scatter series draws, which its legend swatch, the active dot and the tooltip's offset
 * read, and the series' paint its marks share.
 */
import type { ChartConfig } from "./chart-types";
import { seriesPaint, singleRole } from "./layout/color-key";

/** How a part draws a series, which the legend's swatch and the active dot's ring read. */
export type ScatterMark =
  | { readonly kind: "points"; readonly diameter: number; readonly variant: "default" | "quiet" }
  | { readonly kind: "line"; readonly variant: "default" | "dashed" | "flowing" | "quiet" };

/** Each Points size step's diameter in CSS pixels. */
export const POINT_SIZE = { sm: 5, md: 8, lg: 11 } as const;

/** The gap between a point's edge and the active ring, in CSS pixels. */
const RING_GAP = 3;

/** The active dot's radius over a line's vertex, as Chart.ActiveDot draws it. */
const VERTEX_RADIUS = 4;

/**
 * A mark's dot diameter: a Points part's, or 0 for a line or no mark.
 *
 * @param mark - The mark a series draws, or undefined.
 * @returns The diameter in CSS pixels.
 */
export function dotOf(mark: ScatterMark | undefined): number {
  return mark?.kind === "points" ? mark.diameter : 0;
}

/**
 * The mark a series draws among the mounted parts' marks: its points when a part draws them, else
 * its line, or undefined. A series that Points and Line both draw reads as points, whose dots the
 * active ring circles.
 *
 * @param entries - Each mounted part's series key and mark.
 * @param key - A config key.
 * @returns The mark.
 */
export function markOf(
  entries: Iterable<{ readonly key: string; readonly mark: ScatterMark }>,
  key: string
): ScatterMark | undefined {
  let line: ScatterMark | undefined;
  for (const entry of entries) {
    if (entry.key !== key) continue;
    if (entry.mark.kind === "points") return entry.mark;
    line ??= entry.mark;
  }
  return line;
}

/**
 * The active dot's radius: a ring past a point's edge, never smaller than a vertex dot, or a
 * vertex dot.
 *
 * @param variant - The ActiveDot's look.
 * @param diameter - The active point's dot diameter, 0 for a line.
 * @returns The radius in CSS pixels.
 */
export function activeDotRadius(variant: "ring" | "dot", diameter: number): number {
  return variant === "ring" ? Math.max(diameter / 2 + RING_GAP, VERTEX_RADIUS) : VERTEX_RADIUS;
}

/**
 * A series' paint, with the consumer's `--chart-color-<key>` first, which its marks, its swatches
 * and the active dot share.
 *
 * @param config - The Root's config.
 * @param key - A config key.
 * @returns A CSS color.
 */
export function scatterPaint(config: ChartConfig, key: string): string {
  return seriesPaint(key, singleRole(config[key]?.color));
}

/**
 * The loading placeholder's dots, as shares of the plot from the left and from the top. The list is
 * fixed, so the server and the client agree, and it falls from the top left like a typical signature.
 */
export const SCATTER_SKELETON_DOTS = [
  [0.06, 0.18],
  [0.12, 0.3],
  [0.2, 0.22],
  [0.27, 0.41],
  [0.35, 0.35],
  [0.42, 0.52],
  [0.5, 0.46],
  [0.57, 0.6],
  [0.64, 0.55],
  [0.72, 0.7],
  [0.8, 0.64],
  [0.88, 0.8],
  [0.94, 0.74],
] as const;
