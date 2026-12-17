/**
 * Where polar labels sit. A slice's label sits inside at d3's centroid when its slice's role has an
 * on-color role and its box fits the slice, and outside otherwise, with a leader from the rim to an
 * elbow 8 % past it and then a short run sideways. Outside labels on one side relax apart by their
 * own heights, so no two boxes overlap. A radar's or a dial's angle label sits past the rim and
 * aligns away from the center. Every label is HTML placed in the cell, so these are plain boxes.
 */
import { arcCentroid } from "./arc-path";
import type { ArcSpec } from "./arc-path";
import { labelWidth } from "./label-width";
import { angleInSweep, pointerAngle, polarPoint, sweepOf } from "./polar-angle";
import type { PolarPoint } from "./polar-angle";
import { spokeAngle } from "./radar";

/** A label's box size, in the layout's unit. */
export type LabelSize = { readonly width: number; readonly height: number };

/** A box from its top left, in the layout's unit, from the center. */
export type LabelBox = {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
};

/** Where an inside label goes: inside at the centroid, or outside with a leader. */
export type InsidePlacement =
  | { readonly placement: "inside"; readonly box: LabelBox }
  | { readonly placement: "outside" };

/**
 * Whether a slice's label sits inside it: only when the slice's role has an on-color role, and
 * only when its box, centered on d3's centroid, lies wholly inside the slice.
 *
 * @param arc - The slice's arc.
 * @param size - The label's box size.
 * @param onColor - Whether the slice's role has an on-color role.
 * @returns The placement, with the box when inside.
 */
export function insideLabel(arc: ArcSpec, size: LabelSize, onColor: boolean): InsidePlacement {
  if (!onColor) return { placement: "outside" };
  const [x, y] = arcCentroid(arc);
  const box = { left: x - size.width / 2, top: y - size.height / 2, width: size.width, height: size.height };
  const pad = (arc.padAngle ?? 0) / 2;
  const direction = arc.endAngle < arc.startAngle ? -1 : 1;
  const sweep = sweepOf(arc.startAngle + pad * direction, arc.endAngle - pad * direction);
  const corners: PolarPoint[] = [
    { x: box.left, y: box.top },
    { x: box.left + box.width, y: box.top },
    { x: box.left, y: box.top + box.height },
    { x: box.left + box.width, y: box.top + box.height },
  ];
  const fits = corners.every(({ x: cx, y: cy }) => {
    const distance = Math.hypot(cx, cy);
    if (distance < arc.innerRadius || distance > arc.outerRadius) return false;
    return angleInSweep(pointerAngle(cx, cy), sweep) !== null;
  });
  return fits ? { placement: "inside", box } : { placement: "outside" };
}

/** One outside label: its leader's three points, the side it reads on and its box. */
export type OutsideLabel = {
  /** Where the leader leaves the rim, on the slice's bisector. */
  readonly anchor: PolarPoint;
  /** Where the leader turns sideways. */
  readonly elbow: PolarPoint;
  /** Where the leader ends, at the box's near edge. */
  readonly end: PolarPoint;
  /** `"end"` for a label on the right half, which reads away to the right, `"start"` for the left. */
  readonly side: "start" | "end";
  readonly box: LabelBox;
};

/** How outside labels sit: the rim, the elbow's reach past it and the run sideways. */
export type LeaderGeometry = {
  /** The rim's radius. */
  readonly radius: number;
  /** How far past the rim the elbow sits, as a share of the radius, 0.08 by default. */
  readonly reach: number;
  /** How far the leader runs sideways from the elbow. */
  readonly run: number;
};

/**
 * Outside labels with leaders. Each leader leaves the rim on its slice's bisector, turns at an elbow
 * past the rim and runs sideways to its label. Labels on each side sort top to bottom and move down
 * until each box clears the one above it, so no two boxes overlap. A label on the right half reads
 * from its leader's end rightward, and one on the left half ends at its leader's end.
 *
 * @param bisectors - Each slice's bisector in degrees.
 * @param sizes - Each label's box size.
 * @param geometry - The rim, the elbow's reach and the run.
 * @returns Each label's leader and box, in the input's order.
 */
export function outsideLabels(
  bisectors: readonly number[],
  sizes: readonly LabelSize[],
  geometry: LeaderGeometry
): readonly OutsideLabel[] {
  const { radius, reach, run } = geometry;
  const placed = bisectors.map((angle, index) => {
    const elbow = polarPoint(angle, radius * (1 + reach));
    const side: "start" | "end" = elbow.x >= 0 ? "end" : "start";
    return { index, angle, center: elbow.y, side, size: sizes[index] ?? { width: 0, height: 0 } };
  });
  for (const side of ["start", "end"] as const) {
    const group = placed.filter((label) => label.side === side).sort((a, b) => a.center - b.center);
    for (let at = 1; at < group.length; at += 1) {
      const above = group[at - 1];
      const label = group[at];
      if (above === undefined || label === undefined) continue;
      const least = above.center + (above.size.height + label.size.height) / 2;
      if (label.center < least) label.center = least;
    }
  }
  return placed.map(({ angle, center, side, size }): OutsideLabel => {
    const reached = polarPoint(angle, radius * (1 + reach));
    const elbow = { x: reached.x, y: center };
    const end = { x: elbow.x + (side === "end" ? run : -run), y: center };
    return {
      anchor: polarPoint(angle, radius),
      elbow,
      end,
      side,
      box: {
        left: side === "end" ? end.x : end.x - size.width,
        top: center - size.height / 2,
        width: size.width,
        height: size.height,
      },
    };
  });
}

/** The gap between the rim and an angle label's nearest edge along its ray, in CSS pixels. */
export const LABEL_GAP = 6;

/** A label center's offset from its rim point, as CSS length expressions along x and y. */
export type RayLabelOffset = { readonly x: string; readonly y: string };

/** A number as a short CSS literal. */
function cssNumber(value: number): string {
  return String(Number(value.toFixed(4)));
}

/**
 * How far a label's center sits from its rim point along the ray, as CSS lengths along x and y: the
 * gap, then the box's half-extent along the ray, its support, `|sin θ| · w/2 + |cos θ| · h/2`, so its
 * nearest edge keeps the gap at any angle and its center stays on the ray.
 * The width and the height read `--_w` and `--_h`, the ink's size, which the client measures, and
 * fall back to the server's width estimate and one cap height.
 *
 * @param angle - The ray's angle in degrees from 12 o'clock.
 * @param width - The label's estimated width in CSS pixels, from the label-width table.
 * @param side - `"outside"` past the rim, or `"inside"` toward the center.
 * @returns The offsets along x and y, each a CSS length expression for `calc()`.
 */
export function rayLabelOffset(angle: number, width: number, side: "outside" | "inside"): RayLabelOffset {
  const radians = (angle * Math.PI) / 180;
  const sin = Math.sin(radians);
  const cos = Math.cos(radians);
  const sign = side === "outside" ? 1 : -1;
  const support = `(${String(LABEL_GAP)}px + ${cssNumber(Math.abs(sin) / 2)} * var(--_w, ${cssNumber(width)}px) + ${cssNumber(Math.abs(cos) / 2)} * var(--_h, 1cap))`;
  return { x: `${cssNumber(sign * sin)} * ${support}`, y: `${cssNumber(-sign * cos)} * ${support}` };
}

/**
 * The gutters beside a polar dial that its outside labels may ask for, in rem. The stylesheet keys
 * one rule on each, which the frame reads from a layer's `data-room`, and caps the gutter at
 * {@link POLAR_ROOM_CAP} of the figure so the dial keeps its floor.
 */
export const LABEL_ROOMS = [2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 7, 8, 10, 12, 16, 24] as const;

/** One of {@link LABEL_ROOMS}. */
export type LabelRoom = (typeof LABEL_ROOMS)[number];

/** The gutter beside a pie's, a radar's or a clock's dial while outside labels show, in rem. */
export const OUTSIDE_LABEL_ROOM = 4.5;

/** The gutter above and below a dial, less the pop, while outside labels show, in rem. */
export const OUTSIDE_LABEL_ROOM_Y = 1.375;

/**
 * The most of the figure's width the gutter on each side of a dial takes, as `chart.css` caps
 * `--_room-x` at 28cqi of the figure.
 */
export const POLAR_ROOM_CAP = 0.28;

/**
 * The most lines a layer's labels grow the gutter above and below its dial by. The stylesheet keys
 * one rule on each count, which the frame reads from a layer's `data-room-y`.
 */
export const MAX_LABEL_LINES = 4;

/**
 * The lines a layer's labels grow the gutter above and below its dial by, one for each line or part
 * of one they reach past it, past half a pixel, up to 4.
 *
 * @param over - How far the furthest label reaches past the gutter, in CSS pixels.
 * @param line - A label's line in CSS pixels.
 * @returns The lines, or undefined while the gutter holds every label.
 */
export function labelLines(over: number, line: number): number | undefined {
  if (!(over > 0.5) || !(line > 0)) return undefined;
  return Math.min(MAX_LABEL_LINES, Math.ceil(over / line));
}

/**
 * The gutter a layer asks for: the narrowest of {@link LABEL_ROOMS} that holds its widest label's
 * reach past the rim, or the widest of them for a reach past all of them.
 *
 * @param reach - How far the widest label reaches past the rim, in rem.
 * @param base - The gutter the frame keeps without asking, in rem.
 * @returns The room, or undefined when the base gutter holds the label.
 */
export function labelRoom(reach: number, base: number): LabelRoom | undefined {
  if (!(reach > base)) return undefined;
  return LABEL_ROOMS.find((room) => room >= reach) ?? LABEL_ROOMS[LABEL_ROOMS.length - 1];
}

/** A ray label's box height in CSS pixels, its cap height and the font's descent at 12 px. */
const RAY_LINE = 12;

/** A dial's nominal radius in CSS pixels, half of `--chart-polar-size`'s 12.5rem default. */
const NOMINAL_RIM = 100;

/**
 * How far a label on its ray reaches past the rim beside the dial, in CSS pixels, on a dial of the
 * nominal radius: its gap and the half of its box along the ray, then the half of its width across.
 *
 * @param angle - The ray's angle in degrees from 12 o'clock.
 * @param width - The label's width in CSS pixels.
 * @returns The reach along x past the rim, negative where the label stays beside the dial.
 */
export function rayLabelReach(angle: number, width: number): number {
  const radians = (angle * Math.PI) / 180;
  const sin = Math.abs(Math.sin(radians));
  const cos = Math.abs(Math.cos(radians));
  return sin * (NOMINAL_RIM + LABEL_GAP + (sin * width) / 2 + (cos * RAY_LINE) / 2) + width / 2 - NOMINAL_RIM;
}

/**
 * The gutter a dial's labels on their rays ask for, from the one that reaches furthest past the
 * rim on a dial of the nominal radius, at a 16 px root. Only a label that shows on a dial of the
 * nominal size counts, so a label the axis thins away there never shrinks the dial.
 *
 * @param labels - Each label's ray angle in degrees, its width in CSS pixels and the narrowest
 *   dial width in CSS pixels it shows at.
 * @returns The room, or undefined when the outside-label gutter holds every label.
 */
export function rayLabelsRoom(
  labels: readonly {
    readonly angle: number;
    readonly width: number;
    readonly shownAt: number | "always" | "none";
  }[]
): LabelRoom | undefined {
  const shown = labels.filter(
    ({ shownAt }) => shownAt === "always" || (shownAt !== "none" && shownAt <= 2 * NOMINAL_RIM)
  );
  const reach = Math.max(0, ...shown.map(({ angle, width }) => rayLabelReach(angle, width)));
  return labelRoom(reach / 16, OUTSIDE_LABEL_ROOM);
}

/**
 * The gutter a radar's spoke labels ask for, each on its spoke's ray, its width from the label
 * width table; see {@link rayLabelsRoom}.
 *
 * @param labels - Each spoke's label, in spoke order.
 * @param shown - Each spoke label's narrowest dial width in CSS pixels it shows at, as the axis
 *   thins them.
 * @returns The room, or undefined when the outside-label gutter holds every label.
 */
export function spokeLabelsRoom(
  labels: readonly { readonly text: string }[],
  shown: readonly (number | "always" | "none")[]
): LabelRoom | undefined {
  return rayLabelsRoom(
    labels.map(({ text }, index) => ({
      angle: spokeAngle(index, labels.length),
      width: labelWidth(text),
      shownAt: shown[index] ?? "none",
    }))
  );
}

/**
 * The widest a label on its ray may wrap to and stay within the frame's gutters, as a CSS length in
 * its layer. The layer is as wide as the dial, so 50% is the radius r. Let s and c be the absolute
 * sine and cosine of the ray, and w and h the label's width and height. The label's center sits
 * `r + gap + s · w/2 + c · h/2` from the dial's center along the ray. Its box then reaches
 * `s · (r + gap + s · w/2 + c · h/2) + w/2` from the center across x, which must stay within
 * `r + --_room-x`. It reaches `c · (r + gap + s · w/2 + c · h/2) + h/2` across y, which must stay
 * within `r + --_room-y-base`, the gutter before the labels' lines grow it. The bound across x
 * solves for w with h as the label's box and a second 1rem line, so a label that wraps once still
 * fits. The bound across y solves with h as the box alone, since each further line grows that
 * gutter. The result is the smaller of the two.
 *
 * @param angle - The ray's angle in degrees from 12 o'clock.
 * @returns The `max-width`, a CSS length expression.
 */
export function rayLabelMaxWidth(angle: number): string {
  const radians = (angle * Math.PI) / 180;
  const sin = Math.abs(Math.sin(radians));
  const cos = Math.abs(Math.cos(radians));
  const gap = `${cssNumber(sin * (LABEL_GAP + (cos * RAY_LINE) / 2))}px`;
  // A ray along an axis spends none of the label's width across y, nor its lines across x.
  if (sin * cos < 1e-6) {
    return `calc((${cssNumber(1 - sin)} * 50% + var(--_room-x) - ${gap}) * ${cssNumber(2 / (1 + sin * sin))})`;
  }
  // The label's second line, 1rem, reaches s · c · 1rem/2 further across x.
  const across = `calc((${cssNumber(1 - sin)} * 50% + var(--_room-x) - ${gap} - ${cssNumber((sin * cos) / 2)} * 1rem) * ${cssNumber(2 / (1 + sin * sin))})`;
  const down = `calc((${cssNumber(1 - cos)} * 50% + var(--_room-y-base) - ${cssNumber(cos * LABEL_GAP + ((1 + cos * cos) * RAY_LINE) / 2)}px) * ${cssNumber(2 / (sin * cos))})`;
  return `min(${across}, ${down})`;
}

/**
 * Where an angle label sits and how it aligns: the share of its box that lies before its point on
 * each axis.
 */
export type AngleLabel = {
  readonly point: PolarPoint;
  /** 0 aligns the box's left edge on the point, 0.5 its center and 1 its right edge. */
  readonly alignX: 0 | 0.5 | 1;
  /** 0 aligns the box's top edge on the point, 0.5 its center and 1 its bottom edge. */
  readonly alignY: 0 | 0.5 | 1;
};

/**
 * An angle label past the rim, such as a radar spoke's category or a dial's hour. It aligns away
 * from the center, so it never covers the rim: centered near 12 and 6 o'clock along x, and near 3
 * and 9 o'clock along y.
 *
 * @param angle - The label's angle in degrees.
 * @param radius - The radius its point sits at.
 * @returns The point and the alignment.
 */
export function angleLabel(angle: number, radius: number): AngleLabel {
  const point = polarPoint(angle, radius);
  const sin = point.x / (radius || 1);
  const cos = -point.y / (radius || 1);
  return {
    point,
    alignX: Math.abs(sin) < 0.2 ? 0.5 : sin > 0 ? 0 : 1,
    alignY: Math.abs(cos) < 0.2 ? 0.5 : cos > 0 ? 1 : 0,
  };
}
