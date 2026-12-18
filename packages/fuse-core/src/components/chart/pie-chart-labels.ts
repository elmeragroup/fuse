/**
 * Where a pie's labels sit. An inside label sits at d3's centroid when its slice's role has an
 * on-color role and its box fits the slice, and every other label sits outside with a leader from
 * the rim, its elbow 8 % past it and a run sideways. Outside labels on one side move apart by their
 * own heights within the plot's height. When labels do not fit, those of the smallest slices hide
 * first, by the value each slice draws, and of equal values the taller label, then the later. A
 * label taller than the room beside the dial hides, as does one that cannot stay within the chart's
 * width. The gutter beside the dial follows the labels on a dial of the cell's nominal size: the
 * server sizes each box there from the label width table, and the client from its measured box.
 */
import type { PieDrawing } from "./chart-polar-model";
import { arcCentroid } from "./layout/arc-path";
import { labelWidth } from "./layout/label-width";
import type { SliceAngles } from "./layout/pie";
import type { SweepBox } from "./layout/polar-angle";
import {
  OUTSIDE_LABEL_ROOM,
  OUTSIDE_LABEL_ROOM_Y,
  insideLabel,
  labelRoom,
  outsideLabels,
} from "./layout/polar-labels";
import type { LabelRoom, LabelSize } from "./layout/polar-labels";

/** A label's line, 12 px on a 16 px line at both densities. */
const PIE_LABEL_LINE = 16;

/** The leader's run sideways from its elbow, in CSS pixels. */
const RUN = 8;

/** How far past the rim the leader's elbow sits, as a share of the radius. */
const REACH = 0.08;

/**
 * The leader's stroke in CSS pixels, as `chart.css` draws it, and the least gap between a leader and
 * another label's box.
 */
const LEADER_STROKE = 1;

/** The slices' pop before the client reads `--chart-slice-pop`, in CSS pixels. */
const PIE_POP = 8;

/** The cell's nominal width before the client measures it: `--chart-polar-size` less the pop's room. */
const PIE_NOMINAL_CELL = 184;

/** The gutter above and below the dial while outside labels show, at a 16 px root, in CSS pixels. */
const PIE_NOMINAL_GUTTER = PIE_POP + OUTSIDE_LABEL_ROOM_Y * 16;

/** The most times a placement runs again from its labels' wrapped heights. */
export const PIE_WRAP_PASSES = 6;

/** The color roles with an on-color role, which an inside label reads its text color from. */
const ON_COLOR = /^chart-(?:[1-8]|other)$/u;

/** Where the labels ask to sit. */
export type PieLabelPosition = "inside" | "outside";

/**
 * Where a slice's label sits: inside its slice or outside it, or null for a slice that draws no
 * arc at rest, whose label sits outside while a tween draws the slice.
 */
export type PieLabelSide = "inside" | "outside" | null;

/** Where one slice's label sits, in units of the outer radius from the center. */
export type PlacedLabel =
  | { readonly placement: "inside"; readonly x: number; readonly y: number }
  | {
      readonly placement: "outside";
      readonly side: "start" | "end";
      readonly x: number;
      readonly y: number;
      /** The elbow's distance from the center along x. */
      readonly elbowX: number;
      /** The leader's points, empty while the label hides. */
      readonly leader: string;
      /** Whether the label hides, as its side has no room for it. */
      readonly hidden: boolean;
    }
  | null;

/**
 * The span a pie's outside labels stack in, in units of the outer radius from the center, and the
 * span across that their leaders may reach, unbounded where absent.
 */
export type PieLabelBounds = {
  readonly top: number;
  readonly bottom: number;
  readonly left?: number | undefined;
  readonly right?: number | undefined;
};

/** The gutters around a pie's layer, in CSS pixels; with no `left` or `right`, its width is unbounded. */
export type PieLabelGutters = {
  readonly top: number;
  readonly bottom: number;
  readonly left?: number | undefined;
  readonly right?: number | undefined;
};

/**
 * The span a pie's outside labels stack in: the layer's box and the gutters around it.
 *
 * @param box - The layer's box, in units of the outer radius.
 * @param scale - CSS pixels per unit of the outer radius.
 * @param gutter - The gutters around the box, in CSS pixels.
 * @returns The span's edges.
 */
export function pieLabelBounds(box: SweepBox, scale: number, gutter: PieLabelGutters): PieLabelBounds {
  return {
    top: box.top - gutter.top / scale,
    bottom: box.bottom + gutter.bottom / scale,
    left: gutter.left === undefined ? undefined : box.left - gutter.left / scale,
    right: gutter.right === undefined ? undefined : box.right + gutter.right / scale,
  };
}

/**
 * Whether each slice's label sits inside or outside it at rest: inside only where the labels ask
 * to sit inside, the slice's role has an on-color role and the label's box fits the slice.
 *
 * @param pie - The drawing.
 * @param sizes - Each label's box in CSS pixels.
 * @param scale - CSS pixels per unit of the outer radius.
 * @param position - Where the labels ask to sit.
 * @returns Each slice's side.
 */
export function pieLabelSides(
  pie: PieDrawing,
  sizes: readonly LabelSize[],
  scale: number,
  position: PieLabelPosition
): readonly PieLabelSide[] {
  return pie.slices.map((slice, index) => {
    const angles = slice.angles;
    if (angles === null) return null;
    if (position === "outside") return "outside";
    const size = sizes[index] ?? { width: 0, height: 0 };
    return insideLabel(
      {
        innerRadius: pie.innerRadius,
        outerRadius: 1,
        startAngle: angles.start,
        endAngle: angles.end,
        padAngle: angles.pad,
      },
      { width: size.width / scale, height: size.height / scale },
      ON_COLOR.test(slice.role)
    ).placement;
  });
}

/** What a pie places its labels by besides their boxes and sides. */
export type PieLabelOptions = {
  /** The span the outside labels stack in. */
  readonly bounds: PieLabelBounds;
  /**
   * Each slice's angles as the frame draws them, at rest or in a tween's frame, where they differ
   * from its angles at rest. A label sits where its slice draws.
   */
  readonly drawn?: readonly (SliceAngles | null)[];
  /**
   * The labels that hide at rest, which a tween passes so that it hides those and no others.
   * Without it, each side hides the labels of its smallest slices until the remaining labels fit.
   */
  readonly hidden?: readonly boolean[];
  /** The root font size in CSS pixels, whose quarter a label stands off its leader by, 16 by default. */
  readonly rem?: number;
};

/**
 * Places every label on the side it takes at rest, inside at its slice's centroid and outside with
 * a leader. An outside label keeps room inside the span across for its widest part that cannot
 * wrap, its size's `min`, or a rem when its size has none.
 *
 * @param pie - The drawing.
 * @param sizes - Each label's box in CSS pixels.
 * @param scale - CSS pixels per unit of the outer radius.
 * @param sides - Each slice's side, from {@link pieLabelSides}.
 * @param options - The span the outside labels stack in, the slices' drawn angles and the labels
 *   that hide.
 * @returns Each slice's placement, null for one that draws no arc.
 */
export function placePieLabels(
  pie: PieDrawing,
  sizes: readonly LabelSize[],
  scale: number,
  sides: readonly PieLabelSide[],
  options: PieLabelOptions
): readonly PlacedLabel[] {
  const drawn = options.drawn ?? pie.slices.map(({ angles }) => angles);
  const rem = options.rem ?? 16;
  const { bounds, hidden } = options;
  const outside = pie.slices.flatMap((_, index) => {
    const angles = drawn[index] ?? null;
    if (angles === null || sides[index] === "inside") return [];
    return [{ index, bisector: (angles.start + angles.end) / 2 }];
  });
  // The value a slice draws decides which labels hide first, so neither a tween, the frame's floor
  // on thin slices nor a pad reorders them, and equal values tie exactly.
  const weights = outside.map(({ index }) => pie.slices[index]?.value ?? 0);
  const leaders = outsideLabels(
    outside.map(({ bisector }) => bisector),
    outside.map(({ index }) => {
      const size = sizes[index] ?? { width: 0, height: 0 };
      return { width: size.width / scale, height: size.height / scale, min: (size.min ?? rem) / scale };
    }),
    {
      radius: 1,
      reach: REACH,
      run: RUN / scale,
      standoff: rem / 4 / scale,
      clearance: LEADER_STROKE / scale,
    },
    {
      top: bounds.top,
      bottom: bounds.bottom,
      left: bounds.left,
      right: bounds.right,
      weights,
      hidden: hidden === undefined ? undefined : outside.map(({ index }) => hidden[index] === true),
      fit: hidden === undefined,
    }
  );
  const placed: PlacedLabel[] = pie.slices.map((_, index) => {
    const angles = drawn[index] ?? null;
    if (sides[index] !== "inside" || angles === null) return null;
    const [x, y] = arcCentroid({
      innerRadius: pie.innerRadius,
      outerRadius: 1,
      startAngle: angles.start,
      endAngle: angles.end,
      padAngle: angles.pad,
    });
    return { placement: "inside", x, y };
  });
  outside.forEach(({ index }, place) => {
    const leader = leaders[place];
    if (leader === undefined) return;
    const { elbow, end } = leader;
    placed[index] = {
      placement: "outside",
      side: leader.side,
      x: end.x,
      y: end.y,
      elbowX: Math.abs(elbow.x),
      leader: leader.leader.map(({ x, y }) => `${x.toFixed(4)},${y.toFixed(4)}`).join(" "),
      hidden: leader.hidden,
    };
  });
  return placed;
}

/**
 * Whether a label hides because its side has no room for it, which `data-crowded` marks.
 *
 * @param at - The label's placement.
 * @returns Whether it hides.
 */
export function pieLabelCrowded(at: PlacedLabel | undefined): boolean {
  return at?.placement === "outside" && at.hidden;
}

/**
 * A label's leader, empty for an inside label and an outside one that hides.
 *
 * @param at - The label's placement.
 * @returns The leader's points.
 */
export function pieLeaderPoints(at: PlacedLabel | undefined): string {
  return at?.placement === "outside" ? at.leader : "";
}

/**
 * The text a default label prints, which the server sizes its box from.
 *
 * @param pie - The drawing.
 * @param index - The slice.
 * @returns The slice's label and its whole share.
 */
function nominalPieLabel(pie: PieDrawing, index: number): string {
  const slice = pie.slices[index];
  const share = pie.share(index, 0);
  return `${slice?.label.text ?? ""} ${share === null ? "" : `${String(share)} %`}`;
}

/**
 * The gutter a pie's outside labels ask for, from the one that reaches furthest past the rim: its
 * elbow, the leader's run, the 0.25rem the label stands off its end, and its unwrapped width. The
 * frame's gutter holds the pop and then the labels' room, so a label may reach into the pop's
 * share of it.
 *
 * @param labels - Each outside label's elbow, its distance from the center along x in units of the
 *   outer radius, and its unwrapped width in CSS pixels.
 * @param radius - The dial's outer radius in CSS pixels.
 * @param rem - The root font size in CSS pixels.
 * @param pop - The slices' pop in CSS pixels.
 * @returns The room, or undefined when the outside-label gutter holds every label.
 */
export function pieLabelRoom(
  labels: readonly { readonly elbowX: number; readonly width: number }[],
  radius: number,
  rem: number,
  pop: number
): LabelRoom | undefined {
  const reach = Math.max(
    0,
    ...labels.map(({ elbowX, width }) => elbowX * radius + RUN + rem / 4 + width - radius)
  );
  return labelRoom((reach - pop) / rem, OUTSIDE_LABEL_ROOM);
}

/** What the gutter beside a pie's dial depends on besides its labels. */
export type PieNominalFit = {
  /** The gutter above and below the dial in CSS pixels. */
  readonly gutter: { readonly top: number; readonly bottom: number };
  /** The root font size in CSS pixels. */
  readonly rem: number;
  /** The slices' pop in CSS pixels. */
  readonly pop: number;
};

/** A pie's labels on the nominal dial and the gutter beside the dial they ask for. */
export type PieLabelsAtRest = {
  readonly placed: readonly PlacedLabel[];
  readonly room: LabelRoom | undefined;
};

/**
 * Places a pie's labels on a dial of the cell's nominal size, `--chart-polar-size` less the pop's
 * room at the root's size, within the gutter above and below it, and asks for the gutter beside the
 * dial that each shown outside label of a slice that draws an arc at rest needs. A label that hides
 * there takes no gutter.
 *
 * @param pie - The drawing.
 * @param box - The layer's box, in units of the outer radius.
 * @param sizes - Each label's unwrapped box in CSS pixels.
 * @param sides - Each slice's side, from {@link pieLabelSides}.
 * @param fit - The gutter above and below the dial, the root and the pop.
 * @returns Each slice's placement on that dial and the room.
 */
function atNominal(
  pie: PieDrawing,
  box: SweepBox,
  sizes: readonly LabelSize[],
  sides: readonly PieLabelSide[],
  fit: PieNominalFit
): PieLabelsAtRest {
  const scale = (PIE_NOMINAL_CELL * fit.rem) / 16 / (box.right - box.left);
  const placed = placePieLabels(pie, sizes, scale, sides, {
    bounds: pieLabelBounds(box, scale, fit.gutter),
    rem: fit.rem,
  });
  const outside = placed.flatMap((at, index) => {
    if (at?.placement !== "outside" || at.hidden || (pie.slices[index]?.angles ?? null) === null) return [];
    return [{ elbowX: at.elbowX, width: sizes[index]?.width ?? 0 }];
  });
  return { placed, room: pieLabelRoom(outside, scale, fit.rem, fit.pop) };
}

/**
 * The gutter beside a pie's dial, from its labels on a dial of the cell's nominal size. That dial
 * does not move with the gutter, so a second pass asks for the same gutter. A label that hides there
 * takes no gutter; one that hides only on the measured dial, or only once it wraps, still does.
 *
 * @param pie - The drawing.
 * @param box - The layer's box, in units of the outer radius.
 * @param sizes - Each label's unwrapped box in CSS pixels.
 * @param sides - Each slice's side, from {@link pieLabelSides}.
 * @param fit - The gutter above and below the dial, the root and the pop.
 * @returns The room, or undefined when the outside-label gutter holds every label.
 */
export function pieLabelGutter(
  pie: PieDrawing,
  box: SweepBox,
  sizes: readonly LabelSize[],
  sides: readonly PieLabelSide[],
  fit: PieNominalFit
): LabelRoom | undefined {
  return atNominal(pie, box, sizes, sides, fit).room;
}

/**
 * The server's labels: each sized from the label width table at a 16 px root, placed on the cell's
 * nominal size within the room above and below it, and the gutter beside the dial they ask for.
 *
 * @param pie - The drawing.
 * @param box - The layer's box, in units of the outer radius.
 * @param position - Where the labels ask to sit.
 * @returns Each slice's placement and the room.
 */
export function nominalPieLabels(
  pie: PieDrawing,
  box: SweepBox,
  position: PieLabelPosition
): PieLabelsAtRest {
  const sizes = pie.slices.map((_, index) => ({
    width: labelWidth(nominalPieLabel(pie, index)),
    height: PIE_LABEL_LINE,
  }));
  const sides = pieLabelSides(pie, sizes, PIE_NOMINAL_CELL / (box.right - box.left), position);
  return atNominal(pie, box, sizes, sides, {
    gutter: { top: PIE_NOMINAL_GUTTER, bottom: PIE_NOMINAL_GUTTER },
    rem: 16,
    pop: PIE_POP,
  });
}
