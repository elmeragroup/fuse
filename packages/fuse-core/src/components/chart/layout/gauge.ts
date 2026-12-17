/**
 * A gauge's geometry: where a reading sits on the dial, how many notches it lights, where the
 * notches and the ruler's ticks fall, and the radii every layer draws at. Every angle here is an
 * offset in degrees from the sweep's start, along the sweep's direction, so a clockwise and a
 * counter-clockwise sweep need no special case. Every radius is a share of the radius the layer
 * draws at. The stylesheet scales the track's layers in by the room a Zone band or an outside Ruler
 * takes at the rim, so the radii here never depend on which parts a chart renders.
 */
import { tickIncrement } from "d3-array";

import { arcPath } from "./arc-path";
import { labelBound } from "./label-bound";
import { isFullTurn, sweepBox, toDegrees, toRadians } from "./polar-angle";
import type { Sweep } from "./polar-angle";
import { LABEL_ROOMS, POLAR_ROOM_CAP } from "./polar-labels";
import type { LabelRoom } from "./polar-labels";
import { leastArc } from "./rings";

/**
 * A gauge's sweep when Root and Skeleton name no angles: from −135° to 135°, 270° open at the
 * bottom.
 */
export const GAUGE_SWEEP = { startAngle: -135, endAngle: 135 } as const;

/**
 * The radii a gauge's layers draw at, as shares of their layer's radius. The track's layers, the
 * inside ruler, the needle, the sector and the dots scale together by `--_gauge-track`, the Zone
 * band by `--_gauge-zone`, the ProgressRing by `--_gauge-ring`, and the outside ruler draws at the
 * rim.
 */
export const GAUGE_RADII = {
  /** A notch runs from this radius to the rim. */
  notchInner: 0.84,
  /** A solid track's band runs from this radius to the rim. */
  solidInner: 0.9,
  /** The inside ruler's ticks hang in from this radius. */
  rulerInside: 0.8,
  /** A major tick's length, and a minor tick's. */
  majorTick: 0.07,
  minorTick: 0.035,
  /** Where the needle's tip and its base sit. */
  needleTip: 0.8,
  needleBase: 0.58,
  /** The half width of a triangle needle's base. */
  needleHalfWidth: 0.035,
  /** A Zone band runs from this radius to its layer's rim. */
  zoneInner: 0.955,
  /** A ProgressRing's band runs from this radius to its layer's rim. */
  ringInner: 0.975,
  /** A Sector reaches this radius, inside the notches and a gap. */
  sector: 0.8,
  /** A Sector starts at this radius, outside the center's text, which it never runs under. */
  sectorInner: 0.6,
  /** The outermost ring of Dots, the step between rings and between dots, and a dot's radius. */
  dotsOuter: 0.76,
  dotStep: 0.07,
  dotRadius: 0.018,
} as const;

/** The gap between two notches in CSS pixels, before it rounds to whole device pixels. */
export const NOTCH_GAP_PX = 2;

/** A notch's corner radius in CSS pixels, which d3 clamps on a notch too small for it. */
export const NOTCH_CORNER_PX = 1.5;

/**
 * The CSS pixels per unit of the outer radius the server assumes, so its notches are the ones a
 * 15rem dial draws at one device pixel per CSS pixel. The browser measures and paints them again.
 */
export const NOMINAL_SCALE = 120;

/** The dial the server lays out, and the browser before it measures, at one device pixel per CSS pixel. */
export const NOMINAL_PIXELS: DialPixels = { scale: NOMINAL_SCALE, dpr: 1 };

/** A gauge's domain: the value at the sweep's start and the value at its end. */
export type GaugeDomain = { readonly min: number; readonly max: number };

/** Where a reading lies against the domain: below `min`, inside it, or above `max`. */
export type GaugePlace = "under" | "within" | "over";

/**
 * Where a value lies against the domain.
 *
 * @param domain - The domain.
 * @param value - The reading.
 * @returns Its place.
 */
export function gaugePlace(domain: GaugeDomain, value: number): GaugePlace {
  if (value < domain.min) return "under";
  if (value > domain.max) return "over";
  return "within";
}

/**
 * How far along the sweep a value sits, clamped to the sweep: `min` at 0 and `max` at the sweep's
 * width.
 *
 * @param domain - The domain, `max` above `min`.
 * @param sweep - The sweep.
 * @param value - The reading.
 * @returns The offset in degrees, 0 to the sweep's width.
 */
export function gaugeOffset(domain: GaugeDomain, sweep: Sweep, value: number): number {
  return gaugeShare(domain, value) * sweep.width;
}

/**
 * A value's share of the domain, clamped: 0 at `min` and below, 1 at `max` and above. A gauge's loop
 * moves the share, which every mark turns into an angle on the sweep it draws now.
 *
 * @param domain - The domain, `max` above `min`.
 * @param value - The reading.
 * @returns The share, 0 to 1.
 */
export function gaugeShare(domain: GaugeDomain, value: number): number {
  return Math.min(1, Math.max(0, (value - domain.min) / (domain.max - domain.min)));
}

/**
 * The angle of an offset, in the polar convention's degrees from 12 o'clock, clockwise.
 *
 * @param sweep - The sweep.
 * @param offset - Degrees from the sweep's start, along its direction.
 * @returns The angle.
 */
export function gaugeAngle(sweep: Sweep, offset: number): number {
  return sweep.start + offset * sweep.direction;
}

/** How a gauge's notches lie along the sweep, every notch alike. */
export type NotchLayout = {
  /** One notch's angular width in degrees. */
  readonly width: number;
  /** The angle from one notch's center to the next one's, a notch and a gap. */
  readonly step: number;
  /** One notch's corner radius, in units of the layer's radius. */
  readonly corner: number;
};

/** What the browser measured a dial at: CSS pixels per unit of its radius and the device pixel ratio. */
export type DialPixels = {
  /** CSS pixels per unit of the layer's radius, the track's scale included. */
  readonly scale: number;
  /** Device pixels per CSS pixel. */
  readonly dpr: number;
};

/**
 * The notches' layout. Every gap is the same whole number of device pixels, 2 CSS pixels rounded and
 * at least one device pixel, measured at the notches' inner edge, where a gap is narrowest, and the
 * notches share what the gaps leave of the sweep, so every notch is as wide as every other. That is
 * the bars rule. A full turn holds a gap after its last notch too, so the gap where the turn closes is
 * as wide as every other.
 *
 * @param sweep - The sweep.
 * @param count - The notch count, 1 or more.
 * @param pixels - The measured dial.
 * @returns The layout.
 */
export function notchLayout(sweep: Sweep, count: number, pixels: DialPixels): NotchLayout {
  const inner = GAUGE_RADII.notchInner * pixels.scale;
  const dpr = pixels.dpr > 0 ? pixels.dpr : 1;
  const gapPixels = Math.max(1, Math.round(NOTCH_GAP_PX * dpr)) / dpr;
  const gap = inner > 0 && count > 1 ? toDegrees(gapPixels / inner) : 0;
  // A full turn closes on itself, so its last notch has a gap before the first one too. It holds as
  // many gaps as notches, where an open sweep holds one gap fewer.
  const gaps = isFullTurn(sweep) ? count : count - 1;
  // A dial too small for its gaps keeps a sliver of each notch rather than none.
  const room = Math.max(sweep.width - gap * gaps, sweep.width * 0.25);
  const width = room / count;
  const step = gaps > 0 ? (sweep.width - (isFullTurn(sweep) ? 0 : width)) / gaps : 0;
  return { width, step, corner: pixels.scale > 0 ? NOTCH_CORNER_PX / pixels.scale : 0 };
}

/**
 * The offset of notch `index`'s center from the sweep's start.
 *
 * @param layout - The notches' layout.
 * @param index - The notch, 0 at the start.
 * @returns Degrees from the sweep's start.
 */
export function notchCenter(layout: NotchLayout, index: number): number {
  return layout.width / 2 + index * layout.step;
}

/** One tick of a ruler. */
export type RulerTick = {
  /** The value the tick marks. */
  readonly value: number;
  /** Its offset from the sweep's start in degrees. */
  readonly offset: number;
  /** Whether it is a major tick, which a label marks. */
  readonly major: boolean;
};

/** A ruler's spacing: its intervals over the domain, and how many intervals one major spans. */
export type RulerSpacing = { readonly ticks: number; readonly majorEvery: number };

/** The minor intervals each major holds, by the major step's leading digit: 1, 2 or 5. */
const MINORS = { 1: 5, 2: 4, 5: 5 } as const;

/** The fallback when the domain has no round major step that divides it. */
const FALLBACK: RulerSpacing = { ticks: 20, majorEvery: 5 };

/** The interval counts a ruler tries for its majors, most preferred first. */
const MAJOR_COUNTS = [5, 4, 6, 3, 8, 10, 2] as const;

/**
 * A ruler's spacing for a domain: majors on d3's round step for about five intervals, or the first
 * of four, six, three, eight, ten or two whose round step divides the domain into at most 12
 * majors, each split into minors by the step's leading digit, so 0 to 5 kWh reads 0, 1, 2 … 5 with
 * a tick each 0.2, and 0 to 11 kW reads each kilowatt. A domain no round step divides takes 20
 * intervals and a major each 5.
 *
 * @param domain - The domain.
 * @returns The spacing.
 */
export function rulerSpacing(domain: GaugeDomain): RulerSpacing {
  for (const count of MAJOR_COUNTS) {
    const increment = tickIncrement(domain.min, domain.max, count);
    // d3 writes a step below 1 as its inverse, negated: -5 is 0.2.
    const step = increment < 0 ? -1 / increment : increment;
    const majors = (domain.max - domain.min) / step;
    const whole = Math.round(majors);
    if (!(step > 0) || Math.abs(majors - whole) > 1e-9 || whole < 1 || whole > 12) continue;
    const digit = Number(step.toExponential().charAt(0));
    const minors = digit === 1 || digit === 2 || digit === 5 ? MINORS[digit] : 5;
    return { ticks: whole * minors, majorEvery: minors };
  }
  return FALLBACK;
}

/**
 * A ruler's ticks, from `min` to `max`, evenly spaced, every `majorEvery`th one major. The last
 * tick is major only where the intervals divide into whole majors. A full turn leaves out `max`,
 * which lies on `min`.
 *
 * @param domain - The domain.
 * @param sweep - The sweep.
 * @param spacing - The intervals and the major interval, each a whole number of 1 or more.
 * @returns The ticks, from `min` on.
 */
export function rulerTicks(domain: GaugeDomain, sweep: Sweep, spacing: RulerSpacing): readonly RulerTick[] {
  const ticks = Math.max(1, Math.round(spacing.ticks));
  const every = Math.max(1, Math.round(spacing.majorEvery));
  // A full turn's `max` lies on its `min`, so it draws one tick and one label there, `min`'s.
  return Array.from({ length: isFullTurn(sweep) ? ticks : ticks + 1 }, (_, index): RulerTick => {
    const share = index / ticks;
    return {
      // The value from the share, so the last tick is `max` itself, with no float drift.
      value: index === ticks ? domain.max : domain.min + share * (domain.max - domain.min),
      offset: share * sweep.width,
      major: index % every === 0,
    };
  });
}

/** The gutter beside a gauge's dial while an outside Ruler shows, in rem. */
export const RULER_LABEL_ROOM = 2.25;

/** How far an outside ruler label stands off its anchor on the rim, in CSS pixels. */
const RULER_LABEL_GAP = 4;

/**
 * A gauge's `--chart-polar-size` in `chart.css`, in rem, the widest its dial draws. The ruler's
 * fit reads this size and not a consumer's own `--chart-polar-size`, so a smaller dial on an uneven
 * sweep, such as 0 to 90°, can draw a label nearer the figure's edge than the fit allows for.
 */
export const GAUGE_POLAR_SIZE = 15;

/**
 * The figure widths, in CSS pixels at a 16 px root, from which an outside ruler label may show.
 * `chart.css` holds two `polar-figure` container rules per width. In a narrower figure, one hides a
 * label whose `data-min` names the width. The other drops the gutter of a ruler whose
 * `data-room-from` names the width back to the ruler's own.
 */
export const RULER_FIGURE_WIDTHS = [120, 160, 200, 240, 280, 320, 360, 400, 480, 640, 800, 960] as const;

/** One of {@link RULER_FIGURE_WIDTHS}. */
export type RulerFigureWidth = (typeof RULER_FIGURE_WIDTHS)[number];

/** The gutter an outside Ruler's labels ask for, and the figure each of its labels needs. */
export type RulerLabelFit = {
  /**
   * The widest gutter any label asks for, in rem. It is undefined while no label asks for one. That
   * happens when the ruler's own gutter holds every label, or when no listed gutter holds a label in
   * a narrower figure, and that label then shows from the figure where the ruler's own gutter holds
   * it.
   */
  readonly room: LabelRoom | undefined;
  /**
   * The narrowest figure that keeps `room`, in CSS pixels at a 16 px root. A narrower figure shows
   * no label that asks for a gutter and keeps the ruler's own. Undefined while every figure keeps
   * `room`. One gutter serves every figure from here up, so a figure can keep a gutter for a label
   * it hides. Currency ±1,000,000 on the default sweep asks for 5 rem for −500,000.00, which shows
   * from 320 px. A 280 px figure then draws a 123 px dial, where 4.5 rem would hold its shown labels
   * beside a 136 px dial.
   */
  readonly roomFrom: RulerFigureWidth | undefined;
  /**
   * Each tick's narrowest figure that holds its label beside the dial, in CSS pixels at a 16 px
   * root, by the tick's index. A minor tick, which has no label, maps to undefined. A label that no
   * listed figure holds still shows from the widest, 960 px. A label shows from a listed figure,
   * never from a width between two. On a 0 to 90° sweep, −1,000,000.00 at 0° would fit a 170 px
   * figure with the gutter at its cap of 47.6 px, and it shows from 200 px.
   */
  readonly shownFrom: readonly (RulerFigureWidth | undefined)[];
};

/** How far a label reaches from its anchor toward each side, or how far the dial runs past it. */
type Sides = { readonly start: number; readonly end: number };

/**
 * Where an outside Ruler's labels fit, by each label's bound, the widest any common face draws it.
 * A label reads away from its anchor on the rim, 4 px off, so a label of width w at `x = sin θ`
 * reaches `(1 + x) / 2 · w + 4x` toward the end side and `(1 − x) / 2 · w − 4x` toward the start
 * side. The cell's edge on a side lies `r · e` past the anchor, r the dial's radius and e the
 * sweep's extent past `x` on that side. A label shows in a figure only where it stays inside the
 * figure on both sides. Each label asks for the least gutter that holds it in the listed figure
 * just below the first one where the ruler's own gutter holds it. It then shows at least one listed
 * figure sooner, beside a dial narrowed by that gutter. The gutter grows to the widest of these, up
 * to {@link POLAR_ROOM_CAP} of the figure. Below the narrowest figure that shows a label asking for
 * the gutter, the gutter drops back to the ruler's own. Above it, the one gutter holds even where
 * the label that asked for it hides. A label hides whole rather than lose its sign or its first
 * digits.
 *
 * @param sweep - The sweep.
 * @param marks - The ruler's ticks.
 * @param text - Prints a major tick's label.
 * @returns The gutter, the narrowest figure that keeps it, and each label's narrowest figure.
 */
export function rulerLabelFit(
  sweep: Sweep,
  marks: readonly RulerTick[],
  text: (mark: RulerTick) => string
): RulerLabelFit {
  const box = sweepBox(sweep);
  const across = box.right - box.left;
  // The frame gives each side its gutter and centers a dial up to the polar size between them.
  const holds = (width: number, room: LabelRoom | undefined, label: Label): boolean => {
    const gutter = Math.min(Math.max(RULER_LABEL_ROOM, room ?? 0) * 16, width * POLAR_ROOM_CAP);
    const dial = Math.min(GAUGE_POLAR_SIZE * 16, width - 2 * gutter);
    const side = (width - dial) / 2;
    const radius = dial / across;
    return (
      side + radius * label.past.start >= label.reach.start &&
      side + radius * label.past.end >= label.reach.end
    );
  };
  // The least gutter that holds a label in the listed figure below the first one the ruler's own
  // gutter holds it in. A label that no gutter holds there shows from that first figure. One that
  // no listed figure holds asks for none, because the widest figure's full dial leaves the same
  // space whatever the gutter.
  const roomOf = (label: Label): LabelRoom | undefined => {
    const first = RULER_FIGURE_WIDTHS.findIndex((width) => holds(width, undefined, label));
    const below = first > 0 ? RULER_FIGURE_WIDTHS[first - 1] : undefined;
    return below === undefined
      ? undefined
      : LABEL_ROOMS.find((candidate) => candidate > RULER_LABEL_ROOM && holds(below, candidate, label));
  };
  type Label = { readonly index: number; readonly past: Sides; readonly reach: Sides };
  const majors: Label[] = [];
  marks.forEach((mark, index) => {
    if (!mark.major) return;
    const x = Math.sin(toRadians(gaugeAngle(sweep, mark.offset)));
    const width = labelBound(text(mark));
    majors.push({
      index,
      past: { start: x - box.left, end: box.right - x },
      reach: {
        start: ((1 - x) / 2) * width - RULER_LABEL_GAP * x,
        end: ((1 + x) / 2) * width + RULER_LABEL_GAP * x,
      },
    });
  });
  const rooms = new Map(majors.map((label) => [label.index, roomOf(label)]));
  const asks = (label: Label): boolean => rooms.get(label.index) !== undefined;
  const room = majors.reduce<LabelRoom | undefined>((widest, label) => {
    const own = rooms.get(label.index);
    return own === undefined || (widest !== undefined && widest >= own) ? widest : own;
  }, undefined);
  let roomFrom: RulerFigureWidth | undefined;
  let kept = room;
  let shown = majors;
  const shownFrom = new Map<number, RulerFigureWidth>();
  let wider: RulerFigureWidth | undefined;
  // From the widest figure in, each width shows the labels the next wider one showed that still
  // fit. The widest shows every label, so a label that no listed figure holds still shows there.
  for (const width of [...RULER_FIGURE_WIDTHS].reverse()) {
    let next = wider === undefined ? shown : shown.filter((label) => holds(width, kept, label));
    if (wider !== undefined && kept !== undefined && !next.some(asks)) {
      roomFrom = wider;
      kept = undefined;
      next = next.filter((label) => holds(width, undefined, label));
    }
    for (const label of next) shownFrom.set(label.index, width);
    shown = next;
    wider = width;
  }
  return {
    room,
    roomFrom,
    shownFrom: marks.map((mark, index) => (mark.major ? shownFrom.get(index) : undefined)),
  };
}

/**
 * The offsets a value range covers on the sweep, clamped to the domain.
 *
 * @param domain - The domain.
 * @param sweep - The sweep.
 * @param from - One end of the range.
 * @param to - The other end.
 * @returns The start and end offsets, the start first, or `null` where the range covers no arc.
 */
export function rangeOffsets(
  domain: GaugeDomain,
  sweep: Sweep,
  from: number,
  to: number
): { readonly start: number; readonly end: number } | null {
  const start = gaugeOffset(domain, sweep, Math.min(from, to));
  const end = gaugeOffset(domain, sweep, Math.max(from, to));
  return end > start ? { start, end } : null;
}

/** One ring of Dots: its radius and each dot's offset along the sweep. */
export type DotRing = { readonly radius: number; readonly offsets: readonly number[] };

/** The most rings Dots draws, which keeps the innermost clear of the center's text. */
export const MAX_DOT_RINGS = 6;

/**
 * The rings of Dots, outermost first, each `dotStep` inside the last. Each ring's dots run from the
 * sweep's start to its end, a full turn's stopping a gap short of its start, as many as keep the
 * arc between two dots near `dotStep`, so the dots of every ring sit as far apart as the rings do.
 *
 * @param sweep - The sweep.
 * @param rings - The ring count, 1 to `MAX_DOT_RINGS`.
 * @returns The rings.
 */
export function dotRings(sweep: Sweep, rings: number): readonly DotRing[] {
  const count = Math.min(MAX_DOT_RINGS, Math.max(1, Math.round(rings)));
  const arc = toRadians(sweep.width);
  return Array.from({ length: count }, (_, ring): DotRing => {
    const radius = GAUGE_RADII.dotsOuter - ring * GAUGE_RADII.dotStep;
    const gaps = Math.max(1, Math.round((radius * arc) / GAUGE_RADII.dotStep));
    // A full turn's last dot would sit on its first, so it draws one dot per gap.
    const dots = isFullTurn(sweep) ? gaps : gaps + 1;
    return {
      radius,
      offsets: Array.from({ length: dots }, (_, dot) => (dot / gaps) * sweep.width),
    };
  });
}

/**
 * Whether the reading has reached a mark at an offset, as a ruler's tick and a dot light. A reading
 * above `min` reaches every mark at or behind it, and one at `min` reaches none.
 *
 * @param mark - The mark's offset in degrees.
 * @param offset - The offset the dial shows.
 * @returns Whether the mark is reached.
 */
export function reached(mark: number, offset: number): boolean {
  return offset > 0 && mark <= offset + 1e-9;
}

/** A band along the sweep: its inner and outer radius and the corner its ends round by. */
export type GaugeBand = { readonly inner: number; readonly outer: number; readonly corner: number };

/**
 * A band from an inner radius to the rim, its ends rounded by a quarter of its width.
 *
 * @param inner - The inner radius, a share of the layer's.
 * @returns The band.
 */
export function rimBand(inner: number): GaugeBand {
  return { inner, outer: 1, corner: (1 - inner) / 4 };
}

/**
 * The path of a band from the sweep's start to an offset, clamped to the sweep, and at least one
 * device pixel of arc at the band's rim for any offset above 0, so a value just above `min` still
 * draws. The path is a sector of the annulus whose ends are radial lines on the two angles, their corners
 * rounded inside them, so the band ends on the reading's angle at every radius, as the needle, the
 * notches and the sector do. A round cap would end there on the band's center line only, and short
 * of it at its edges.
 *
 * @param offset - The offset in degrees from the sweep's start.
 * @param band - The band's radii and corner.
 * @param sweep - The sweep.
 * @param pixels - The measured dial, or `null` where nothing measures, as on the server, which keeps
 *   no pixel floor.
 * @returns The path data, empty at an offset of 0.
 */
export function bandPath(offset: number, band: GaugeBand, sweep: Sweep, pixels: DialPixels | null): string {
  if (!(offset > 0)) return "";
  const least = pixels === null ? 0 : leastArc(band.outer * pixels.scale, pixels.dpr);
  const reach = Math.min(sweep.width, Math.max(offset, least));
  return arcPath({
    innerRadius: band.inner,
    outerRadius: band.outer,
    startAngle: sweep.start,
    endAngle: gaugeAngle(sweep, reach),
    cornerRadius: band.corner,
  });
}
