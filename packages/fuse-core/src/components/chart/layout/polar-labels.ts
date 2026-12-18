/**
 * Where polar labels sit. A slice's label sits inside at d3's centroid when its slice's role has an
 * on-color role and its box fits the slice, and outside otherwise, with a leader from the rim to an
 * elbow 8 % past it and then a short run sideways. Outside labels on one side relax apart by their
 * own heights, so no two boxes overlap, and within a given span the lightest hide when the side has
 * no room for them. A label whose leader or box would then cross the dial, or whose box another
 * leader passes through, moves out past the dial. A radar's or a dial's angle label sits past the rim and
 * aligns away from the center. Every label is HTML placed in the cell, so these are plain boxes.
 */
import { arcCentroid } from "./arc-path";
import type { ArcSpec } from "./arc-path";
import { labelWidth } from "./label-width";
import { angleInSweep, pointerAngle, polarPoint, sweepOf, toDegrees, turnOf } from "./polar-angle";
import type { PolarPoint } from "./polar-angle";
import { spokeAngle } from "./radar";

/** A label's box size, in the layout's unit. */
export type LabelSize = {
  readonly width: number;
  readonly height: number;
  /**
   * The widest part of the label that cannot wrap, which an outside label's span across must hold
   * past its near edge, 0 by default.
   */
  readonly min?: number;
};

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

/** One outside label: its leader's points, the side it reads on, its box and whether it shows. */
export type OutsideLabel = {
  /** Where the leader turns sideways. */
  readonly elbow: PolarPoint;
  /** Where the leader ends, its standoff short of the box's near edge. */
  readonly end: PolarPoint;
  /**
   * Every point the leader passes, from where it leaves the rim on the slice's bisector through the
   * elbow to the end, and none while the label hides.
   */
  readonly leader: readonly PolarPoint[];
  /** `"end"` for a label on the right half, which reads away to the right, `"start"` for the left. */
  readonly side: "start" | "end";
  /** The box where the stylesheet draws it, its standoff past the leader's end. */
  readonly box: LabelBox;
  /** Whether the label hides, as its side has no room for it. */
  readonly hidden: boolean;
};

/** How outside labels sit: the rim, the elbow's reach past it and the run sideways. */
export type LeaderGeometry = {
  /** The rim's radius. */
  readonly radius: number;
  /** How far past the rim the elbow sits, as a share of the radius, 0.08 by default. */
  readonly reach: number;
  /** How far the leader runs sideways from the elbow. */
  readonly run: number;
  /** How far the stylesheet moves a label's box past its leader's end, 0 by default. */
  readonly standoff?: number;
  /** How near another label's leader may pass a box, 0 by default. */
  readonly clearance?: number;
};

/** The span each side's labels stack in, and which labels hide when they do not fit it. */
export type LabelColumn = {
  /** The highest a box may reach, in the layout's unit from the center. */
  readonly top: number;
  /** The lowest a box may reach. */
  readonly bottom: number;
  /** The furthest left a leader or a label's part that cannot wrap may reach, unbounded by default. */
  readonly left?: number | undefined;
  /** The furthest right a leader or a label's part that cannot wrap may reach, unbounded by default. */
  readonly right?: number | undefined;
  /**
   * Each label's weight, such as its slice's value. The lightest hides first, and of two equal
   * weights the taller, then the later.
   */
  readonly weights: readonly number[];
  /** Labels that hide whatever room their side has, none by default. */
  readonly hidden?: readonly boolean[] | undefined;
  /**
   * Whether a side hides more labels, the lightest first, while the remaining labels do not fit its
   * span, true by default. A tween passes false, so it shows and hides only the labels its rest does.
   */
  readonly fit?: boolean;
};

/** A label's place while its side relaxes. */
type Stacked = {
  readonly index: number;
  /** Its bisector in degrees, from 0 up to 360. */
  readonly angle: number;
  readonly side: "start" | "end";
  readonly size: LabelSize;
  readonly weight: number;
  center: number;
};

/**
 * The labels of one side that hide: the given ones, then the lightest remaining labels until what
 * stays fits the span, of two equal weights the taller first, then the later.
 *
 * @param group - The side's labels.
 * @param span - The span's height.
 * @param given - The labels that hide whatever room the side has.
 * @returns The indices of the side's labels that hide.
 */
function hideUnfit(group: readonly Stacked[], span: number, given: ReadonlySet<number>): ReadonlySet<number> {
  const hidden = new Set(group.filter(({ index }) => given.has(index)).map(({ index }) => index));
  let total = group.reduce((sum, label) => (hidden.has(label.index) ? sum : sum + label.size.height), 0);
  const lightest = [...group].sort(
    (a, b) => a.weight - b.weight || b.size.height - a.size.height || b.index - a.index
  );
  for (const label of lightest) {
    if (total <= span) break;
    if (hidden.has(label.index)) continue;
    hidden.add(label.index);
    total -= label.size.height;
  }
  return hidden;
}

/**
 * Moves a side's labels apart, sorted top to bottom: each moves down until its box clears the one
 * above it and the span's top, then up until it clears the one below it and the span's bottom.
 *
 * @param group - The side's shown labels, top to bottom.
 * @param top - The span's top.
 * @param bottom - The span's bottom.
 */
function relax(group: readonly Stacked[], top: number, bottom: number): void {
  group.forEach((label, at) => {
    const above = group[at - 1];
    const least =
      above === undefined
        ? top + label.size.height / 2
        : above.center + (above.size.height + label.size.height) / 2;
    if (label.center < least) label.center = least;
  });
  for (let at = group.length - 1; at >= 0; at -= 1) {
    const label = group[at];
    if (label === undefined) continue;
    const below = group[at + 1];
    const most =
      below === undefined
        ? bottom - label.size.height / 2
        : below.center - (below.size.height + label.size.height) / 2;
    if (label.center > most) label.center = most;
  }
}

/**
 * The leader and box of a label at its relaxed center. Its elbow keeps its x, or moves out along
 * x only as far as keeps its box outside the dial, while a straight leader from the rim to it stays
 * outside the dial too. Otherwise, or when another leader runs through its box, its elbow moves out
 * to the column one reach past the rim, where no box enters the dial and no other leader passes.
 * A leader to the column follows the elbow's circle round to the elbow's angle, then runs straight
 * out to the elbow. On the circle it bends only at multiples of a step that divides the half turn
 * and is short enough that no chord enters the dial, and at the elbow's angle, where it leaves the
 * circle. It leaves the rim straight for the first multiple, so leaders that share the circle share
 * their bends on both halves and none crosses another.
 *
 * @param label - The label at its relaxed center.
 * @param geometry - The rim, the elbow's reach and the run.
 * @param column - Whether the label moves out to the column.
 * @param hidden - Whether the label hides.
 * @returns Its leader and box.
 */
function leaderOf(label: Stacked, geometry: LeaderGeometry, column: boolean, hidden: boolean): OutsideLabel {
  const { radius, reach, run, standoff = 0 } = geometry;
  const { angle, center, side, size } = label;
  const sign = side === "end" ? 1 : -1;
  const out = radius * (1 + reach);
  const anchor = polarPoint(angle, radius);
  // The box's nearest point to the center lies on its near edge, at the y of its edge nearest the
  // center, and clears the dial while the edge sits at least this far out along x.
  const near = Math.max(0, Math.abs(center) - size.height / 2);
  const reached = Math.max(
    Math.abs(polarPoint(angle, out).x),
    Math.sqrt(Math.max(0, radius * radius - near * near)) - run - standoff
  );
  // A straight leader from a rim point stays outside the dial while its far point lies past the
  // rim's tangent there, at a dot product of at least the radius squared.
  const routed = column || sign * reached * anchor.x + center * anchor.y < radius * radius;
  const elbow = { x: sign * (routed ? out : reached), y: center };
  const end = { x: elbow.x + sign * run, y: center };
  const bends: PolarPoint[] = [];
  if (routed && !hidden) {
    const target = pointerAngle(sign * out, center);
    // A chord from the rim to a point a degrees round the elbow's circle stays outside the dial
    // while cos a ≥ 1 / (1 + reach), and a chord of the circle spanning 2a degrees does too. The
    // bends sit at multiples of the largest step under that which divides 180°, from 12 o'clock.
    const most = toDegrees(Math.acos(1 / (1 + reach)));
    const step = most > 0 ? 180 / Math.ceil(180 / most) : 0;
    const direction = target >= angle ? 1 : -1;
    if (step > 0) {
      const first = direction > 0 ? Math.floor(angle / step) + 1 : Math.ceil(angle / step) - 1;
      for (let at = first; direction * (at * step - target) < 0; at += direction)
        bends.push(polarPoint(at * step, out));
    }
    const last = polarPoint(target, out);
    if (Math.hypot(last.x - elbow.x, last.y - elbow.y) > 1e-9 * out) bends.push(last);
  }
  return {
    elbow,
    end,
    leader: hidden ? [] : [anchor, ...bends, elbow, end],
    side,
    box: {
      left: side === "end" ? end.x + standoff : end.x - standoff - size.width,
      top: center - size.height / 2,
      width: size.width,
      height: size.height,
    },
    hidden,
  };
}

/**
 * Whether a leader passes within a distance of a box.
 *
 * @param leader - The leader's points.
 * @param box - The box.
 * @param margin - The distance.
 * @returns Whether any of its segments comes nearer the box than the distance.
 */
function passes(leader: readonly PolarPoint[], box: LabelBox, margin: number): boolean {
  const left = box.left - margin;
  const right = box.left + box.width + margin;
  const top = box.top - margin;
  const bottom = box.top + box.height + margin;
  return leader.slice(1).some((to, at) => {
    const from = leader[at] ?? to;
    // The segment clipped to the grown box's slabs along x and y keeps a stretch of positive length.
    let enter = 0;
    let leave = 1;
    for (const [start, delta, low, high] of [
      [from.x, to.x - from.x, left, right],
      [from.y, to.y - from.y, top, bottom],
    ] as const) {
      if (delta === 0) {
        if (start <= low || start >= high) return false;
        continue;
      }
      const a = (low - start) / delta;
      const b = (high - start) / delta;
      enter = Math.max(enter, Math.min(a, b));
      leave = Math.min(leave, Math.max(a, b));
    }
    return leave > enter;
  });
}

/**
 * Whether two leaders cross, a segment of each through the other at a point inside both. Leaders
 * that touch, or run along each other as two leaders to the column do on the circle, do not cross.
 *
 * @param a - One leader's points.
 * @param b - The other's.
 * @returns Whether they cross.
 */
function crosses(a: readonly PolarPoint[], b: readonly PolarPoint[]): boolean {
  const turn = (p: PolarPoint, q: PolarPoint, r: PolarPoint) =>
    (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const apart = (one: number, other: number) =>
    (one > 1e-9 && other < -1e-9) || (one < -1e-9 && other > 1e-9);
  return a.slice(1).some((to, at) => {
    const from = a[at] ?? to;
    return b.slice(1).some((end, place) => {
      const start = b[place] ?? end;
      return (
        apart(turn(from, to, start), turn(from, to, end)) &&
        apart(turn(start, end, from), turn(start, end, to))
      );
    });
  });
}

/**
 * Whether a shown label's leader, or the part of its box that cannot wrap, lies past the span's
 * left or right.
 *
 * @param label - The label.
 * @param min - Its widest part that cannot wrap.
 * @param left - The span's left.
 * @param right - The span's right.
 * @returns Whether it lies past the span.
 */
function pastSpan(label: OutsideLabel, min: number, left: number, right: number): boolean {
  const near = label.side === "end" ? label.box.left : label.box.left + label.box.width;
  const far = label.side === "end" ? near + min : near - min;
  return (
    Math.min(near, far) < left ||
    Math.max(near, far) > right ||
    label.leader.some(({ x }) => x < left || x > right)
  );
}

/**
 * Outside labels with leaders. Each leader leaves the rim on its slice's bisector, turns at an elbow
 * past the rim and runs sideways to its label. The labels on each side sort top to bottom and move
 * down until each box clears the one above it, so no two boxes overlap. When a side's labels are
 * taller than the span, its lightest labels hide until the remaining labels fit, and labels that
 * would pass the span's bottom move up. A label whose leader or box would cross the dial moves its
 * elbow out to the vertical line one reach past the rim on its side, and its leader runs round the
 * circle one reach past the rim, bending only at multiples of the grid step, which divides 180°,
 * and at the elbow's angle, where it leaves the circle for the elbow. A label whose box another
 * shown leader passes within the clearance of, or whose leader another shown leader crosses, moves
 * out there too, until no leader does, so no two leaders cross. When a label's leader, or the part
 * of its box that cannot wrap, then lies past the span's left or right, labels hide: at once each
 * label that would lie past the span even alone at its own place, and otherwise the lightest shown
 * label on that side, the taller of two equal weights, one at a time, each side fitting its labels
 * again after each, until all that stay lie within the span. A label on the right half reads from
 * its leader's end rightward, and one on the left half ends at its leader's end.
 *
 * @param bisectors - Each slice's bisector in degrees, at any turn.
 * @param sizes - Each label's box size.
 * @param geometry - The rim, the elbow's reach and the run.
 * @param column - The span the labels stack in, its edges on all four sides, the labels' weights
 *   and the labels that hide. Unbounded when absent.
 * @returns Each label's leader and box, in the input's order.
 */
export function outsideLabels(
  bisectors: readonly number[],
  sizes: readonly LabelSize[],
  geometry: LeaderGeometry,
  column?: LabelColumn
): readonly OutsideLabel[] {
  const top = column?.top ?? Number.NEGATIVE_INFINITY;
  const bottom = column?.bottom ?? Number.POSITIVE_INFINITY;
  const left = column?.left ?? Number.NEGATIVE_INFINITY;
  const right = column?.right ?? Number.POSITIVE_INFINITY;
  const fit = column?.fit !== false;
  const given = new Set(bisectors.flatMap((_, index) => (column?.hidden?.[index] === true ? [index] : [])));
  const margin = geometry.clearance ?? 0;
  // Each round hides more labels past the span's width and fits the sides again without them, so
  // the rounds end.
  for (;;) {
    const placed = bisectors.map((bisector, index): Stacked => {
      // One angle from 0 up to 360 gives both the side and the leader's route, so a turn more or
      // less draws the same label.
      const angle = turnOf(bisector);
      return {
        index,
        angle,
        side: angle <= 180 ? "end" : "start",
        size: sizes[index] ?? { width: 0, height: 0 },
        weight: column?.weights[index] ?? 0,
        center: polarPoint(angle, geometry.radius * (1 + geometry.reach)).y,
      };
    });
    const hidden = new Set<number>();
    for (const side of ["start", "end"] as const) {
      const group = placed.filter((label) => label.side === side).sort((a, b) => a.center - b.center);
      const sideHidden = fit ? hideUnfit(group, bottom - top, given) : given;
      for (const { index } of group) if (sideHidden.has(index)) hidden.add(index);
      relax(
        group.filter(({ index }) => !hidden.has(index)),
        top,
        bottom
      );
    }
    const outward = new Set<number>();
    const labels = placed.map((label) => leaderOf(label, geometry, false, hidden.has(label.index)));
    // Each pass moves out every shown label whose box another shown leader passes, or whose leader
    // another shown leader crosses, and only a label that has not moved out yet, so the passes end.
    for (;;) {
      const shown = labels.flatMap((label, index) => (label.hidden ? [] : [index]));
      const passed = shown.filter((index) => {
        const label = labels[index];
        if (label === undefined || outward.has(index)) return false;
        return shown.some((at) => {
          const other = labels[at]?.leader ?? [];
          return at !== index && (passes(other, label.box, margin) || crosses(other, label.leader));
        });
      });
      if (passed.length === 0) break;
      for (const index of passed) {
        outward.add(index);
        const label = placed[index];
        if (label !== undefined) labels[index] = leaderOf(label, geometry, true, false);
      }
    }
    if (!fit) return labels;
    const min = (index: number) => sizes[index]?.min ?? 0;
    const wide = labels.flatMap((label, index) =>
      !label.hidden && pastSpan(label, min(index), left, right) ? [index] : []
    );
    if (wide.length === 0) return labels;
    // Alone, a label sits at its bisector's height, moved within the span's top and bottom as the
    // side's relaxing would move it.
    const alone = wide.filter((index) => {
      const label = placed[index];
      if (label === undefined) return false;
      const half = label.size.height / 2;
      const natural = polarPoint(label.angle, geometry.radius * (1 + geometry.reach)).y;
      const own = { ...label, center: Math.min(Math.max(natural, top + half), bottom - half) };
      return pastSpan(leaderOf(own, geometry, false, false), min(index), left, right);
    });
    if (alone.length > 0) {
      for (const index of alone) given.add(index);
      continue;
    }
    // A label may lie past the span only because its neighbors push it there, so the lightest shown
    // label on its side hides instead, one at a time, of two equal weights the taller first, then
    // the later.
    for (const side of new Set(wide.map((index) => labels[index]?.side))) {
      if (side === undefined) continue;
      const lightest = labels
        .flatMap((label, index) => (label.hidden || label.side !== side ? [] : [index]))
        .sort(
          (a, b) =>
            (column?.weights[a] ?? 0) - (column?.weights[b] ?? 0) ||
            (sizes[b]?.height ?? 0) - (sizes[a]?.height ?? 0) ||
            b - a
        )[0];
      if (lightest !== undefined) given.add(lightest);
    }
  }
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
