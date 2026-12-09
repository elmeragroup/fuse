/**
 * Chart.Background's tiles. A background repeats one small tile over the plot and fades it out
 * toward the plot's edges. A pattern clips each tile at its edges, so a shape that crosses an edge
 * is drawn whole by every tile it reaches. A straight line runs edge to edge, the wave runs past
 * both edges, and a ring on a corner sits on all four corners, so neighboring tiles join with no
 * seam. Every tile paints `currentColor`, the border role, in strokes under a pixel wide or faint
 * fills, so the pattern stays a texture under the marks. Both renderers draw the tiles from here,
 * with attribute names in React's camel case, which an SVG attribute takes in kebab case.
 */
import type { ChartBackgroundPattern } from "./chart-types";

/** One mark in a tile, its attributes in React's names. */
export type TileMark = {
  readonly tag: "circle" | "path" | "polygon";
  readonly attributes: Readonly<Record<string, string | number>>;
};

/** One pattern's tile, in user-space pixels. */
export type BackgroundTile = {
  readonly width: number;
  readonly height: number;
  /** The pattern's turn, such as `rotate(45)`. */
  readonly transform?: string;
  readonly marks: readonly TileMark[];
};

/** The ring centers of the overlapping circles: the tile's middle and its four corners. */
const RINGS = [
  [8, 8],
  [0, 0],
  [16, 0],
  [0, 16],
  [16, 16],
] as const;

/** The bubbles' centers and radii, each wholly inside the 40 px tile. */
const BUBBLES = [
  [9, 10, 3.5],
  [28, 6, 1.5],
  [33, 25, 2.5],
  [15, 31, 2.5],
  [23, 17, 1],
  [4, 24, 1.25],
  [37, 37, 1],
] as const;

/** A tile for every pattern. */
export type BackgroundTiles = Readonly<Record<ChartBackgroundPattern, BackgroundTile>>;

/** Each pattern's tile. */
export const BACKGROUND_TILES: BackgroundTiles = {
  dots: {
    width: 16,
    height: 16,
    marks: [{ tag: "circle", attributes: { cx: "8", cy: "8", r: "0.9", fill: "currentColor" } }],
  },
  // Each line covers the half pixel from 12 to 12.5, whole device pixels at 1x and 2x alike.
  grid: {
    width: 24,
    height: 24,
    marks: [
      {
        tag: "path",
        attributes: {
          d: "M12.25 0V24M0 12.25H24",
          fill: "none",
          stroke: "currentColor",
          strokeOpacity: "0.6",
          strokeWidth: "0.5",
        },
      },
    ],
  },
  // A finer grid turned 45 degrees, so its lines cross on the diagonals.
  "cross-hatch": {
    width: 12,
    height: 12,
    transform: "rotate(45)",
    marks: [
      {
        tag: "path",
        attributes: {
          d: "M6 0V12M0 6H12",
          fill: "none",
          stroke: "currentColor",
          strokeOpacity: "0.5",
          strokeWidth: "0.5",
        },
      },
    ],
  },
  "diagonal-lines": {
    width: 5,
    height: 5,
    transform: "rotate(45)",
    marks: [
      {
        tag: "path",
        attributes: { d: "M2.5 0V5", stroke: "currentColor", strokeOpacity: "0.5", strokeWidth: "0.5" },
      },
    ],
  },
  plus: {
    width: 15,
    height: 15,
    marks: [
      {
        tag: "path",
        attributes: {
          d: "M7.5 5V10M5 7.5H10",
          fill: "none",
          stroke: "currentColor",
          strokeOpacity: "0.8",
          strokeWidth: "0.6",
          strokeLinecap: "round",
        },
      },
    ],
  },
  // Two downward triangles half a tile apart on the diagonal, so every other column sits half a
  // tile lower.
  "falling-triangles": {
    width: 16,
    height: 16,
    marks: [
      {
        tag: "path",
        attributes: { d: "M2 3H7L4.5 7ZM10 11H15L12.5 15Z", fill: "currentColor", fillOpacity: "0.35" },
      },
    ],
  },
  "4-pointed-star": {
    width: 18,
    height: 18,
    marks: [
      {
        tag: "polygon",
        attributes: {
          points: "9 5.5 9.9 8.1 12.5 9 9.9 9.9 9 12.5 8.1 9.9 5.5 9 8.1 8.1",
          fill: "currentColor",
          fillOpacity: "0.45",
        },
      },
    ],
  },
  "tiny-checkers": {
    width: 6,
    height: 6,
    marks: [
      { tag: "path", attributes: { d: "M0 0H3V3H0ZM3 3H6V6H3Z", fill: "currentColor", fillOpacity: "0.15" } },
    ],
  },
  // Rings on a square lattice 11.3 px apart, each 15 px across, so neighbors cross in lenses. A
  // corner ring is a quarter in each of the four tiles that share the corner.
  "overlapping-circles": {
    width: 16,
    height: 16,
    marks: RINGS.map(([cx, cy]) => ({
      tag: "circle",
      attributes: {
        cx,
        cy,
        r: "7.5",
        fill: "none",
        stroke: "currentColor",
        strokeOpacity: "0.5",
        strokeWidth: "0.5",
      },
    })),
  },
  // A wave 4 px high with a 16 px period, drawn from half a period before the tile to half a period
  // after it.
  "wiggle-lines": {
    width: 16,
    height: 12,
    marks: [
      {
        tag: "path",
        attributes: {
          d: "M-8 6Q-4 10 0 6T8 6T16 6T24 6",
          fill: "none",
          stroke: "currentColor",
          strokeOpacity: "0.7",
          strokeWidth: "0.6",
        },
      },
    ],
  },
  bubbles: {
    width: 40,
    height: 40,
    marks: BUBBLES.map(([cx, cy, r]) => ({
      tag: "circle",
      attributes: { cx, cy, r, fill: "currentColor", fillOpacity: "0.4" },
    })),
  },
};

/** The blur that softens the fade mask's edges, in user-space pixels. */
export const BACKGROUND_SOFTEN = 25;

/** The fade mask's rectangle: the pattern shows most inside it and fades out past its edges. */
export const BACKGROUND_FADE = { x: "8%", y: "20%", width: "85%", height: "60%" } as const;
