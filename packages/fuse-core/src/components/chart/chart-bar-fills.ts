/**
 * The SVG paint servers a Bar's looks need, as data a renderer draws. A pattern or gradient paints
 * its content in the colors it was defined with, never the colors of the bar that uses it, so each
 * look gets one server per distinct bar paint, and a series colored by a scale or a threshold gets
 * one per color step it draws. A plain fill needs no server, and `chart.css` paints it from
 * `--_paint`. Each server's content names its paint through `--chart-fill` or `--chart-stop`, which
 * `chart.css` reads, so no color sits in an inline style.
 */
import type { ChartBarVariant } from "./chart-types";
import { escapeColorKey } from "./layout/color-key";

/** Which paint server a bar fills from. */
export type FillKind = "hatched" | "projected" | "gradient" | "duotone" | "duotone-reverse";

/**
 * The paint server a bar fills from, or null for a plain fill.
 *
 * @param variant - The bar's look.
 * @param projected - Whether the bar draws a projected reading, which is hatched in every look.
 * @returns The server's kind.
 */
export function fillKind(variant: ChartBarVariant, projected: boolean): FillKind | null {
  if (projected) return "projected";
  switch (variant) {
    case "hatched":
    case "gradient":
    case "duotone":
    case "duotone-reverse":
      return variant;
    default:
      return null;
  }
}

/** The geometry the plot-anchored servers read. */
export type FillPlot = {
  readonly orientation: "vertical" | "horizontal";
  /** The plot's width and height in CSS pixels. */
  readonly width: number;
  readonly height: number;
};

/**
 * One paint server's id. The paint escapes one to one into id characters, so a bar and the active
 * overlay name the same server for the same paint.
 *
 * @param prefix - The series' id prefix.
 * @param kind - The server's look.
 * @param paint - The paint the server draws in.
 * @returns The id.
 */
export function fillId(prefix: string, kind: FillKind, paint: string): string {
  return `${prefix}-${kind}-${escapeColorKey(paint)}`;
}

/** One gradient stop: its offset, its paint, and its opacity when it fades out. */
export type FillStop = { readonly offset: number; readonly paint: string; readonly opacity?: 0 };

/**
 * One `linearGradient` server: the attributes it takes besides its id, in the order a renderer
 * writes them, and its stops.
 */
export type FillServer = {
  readonly attributes: readonly (readonly [name: string, value: string | number])[];
  readonly stops: readonly FillStop[];
};

/** A pale tint of a paint, as the tinted looks fill most of a bar. */
function tint(paint: string, share: number): string {
  return `color-mix(in oklab, ${paint} ${String(share)}%, transparent)`;
}

/** The period of a hatch across its stripes, in CSS pixels. */
const HATCH = 5;

/**
 * A 45° hatch of a solid line and a tint, as CSS draws `repeating-linear-gradient(45deg, …)`: a
 * gradient that repeats every 5 px toward the top right, with hard stops, so the stripes run from
 * top left to bottom right and step from pixel to pixel as the CSS gradient's do.
 */
function hatch(paint: string, line: number, shade: number): FillServer {
  const reach = HATCH / Math.SQRT2;
  const split = line / HATCH;
  return {
    attributes: [
      ["gradientUnits", "userSpaceOnUse"],
      ["spreadMethod", "repeat"],
      ["x1", "0"],
      ["y1", "0"],
      ["x2", reach],
      ["y2", -reach],
    ],
    stops: [
      { offset: 0, paint },
      { offset: split, paint },
      { offset: split, paint: tint(paint, shade) },
      { offset: 1, paint: tint(paint, shade) },
    ],
  };
}

/**
 * One server of one kind for one paint.
 *
 * @param kind - The server's look.
 * @param paint - The paint it draws in.
 * @param plot - The plot, which a gradient's fade spans.
 * @returns The server.
 */
export function fillServer(kind: FillKind, paint: string, plot: FillPlot): FillServer {
  const vertical = plot.orientation === "vertical";
  switch (kind) {
    case "hatched":
      return hatch(paint, 1.5, 30);
    case "projected":
      return hatch(paint, 1, 20);
    case "gradient":
      // The fade runs in user space over the whole plot from the far edge, so every bar meets the
      // same opacity at the same height and a short bar shows only the fade's faint end.
      return {
        attributes: [
          ["gradientUnits", "userSpaceOnUse"],
          ["x1", vertical ? 0 : plot.width],
          ["y1", "0"],
          ["x2", "0"],
          ["y2", vertical ? plot.height : 0],
        ],
        stops: [
          { offset: 0.2, paint },
          { offset: 0.9, paint, opacity: 0 },
        ],
      };
    case "duotone":
    case "duotone-reverse": {
      const [first, second] = kind === "duotone" ? [tint(paint, 40), paint] : [paint, tint(paint, 40)];
      return {
        attributes: [
          ["x1", "0"],
          ["y1", "0"],
          ["x2", "1"],
          ["y2", "0"],
        ],
        stops: [
          { offset: 0.5, paint: first },
          { offset: 0.5, paint: second },
        ],
      };
    }
  }
}

/**
 * The two role-list gradients of a series, from the bar's tip, the list's first role, to its base.
 * A negative bar's tip is its far end below zero, so it takes the reversed one.
 *
 * @param orientation - The chart's orientation.
 * @returns Each sign's id suffix and its `x1`, `y1`, `x2` and `y2`.
 */
export function listDirections(
  orientation: "vertical" | "horizontal"
): readonly (readonly [sign: "positive" | "negative", ends: readonly [number, number, number, number]])[] {
  const vertical = orientation === "vertical";
  // Each direction runs from the tip of a bar of that sign to its base.
  return [
    ["positive", vertical ? [0, 0, 0, 1] : [1, 0, 0, 0]],
    ["negative", vertical ? [0, 1, 0, 0] : [0, 0, 1, 0]],
  ];
}
