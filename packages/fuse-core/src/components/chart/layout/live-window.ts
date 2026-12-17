/**
 * The geometry of a live line chart: readings on a continuous time axis that scrolls, a window of
 * fixed duration that ends at the chart's clock, and the value domain that fits what the window
 * shows. Every function is pure and reads no clock of its own, so the frame loop in
 * `live-clock.ts` and the server read the same answers for the same inputs.
 *
 * x runs from the window's start at the plot's left edge to its end, the chart's clock, at the right
 * edge, and y runs bottom to top. Positions stay unsnapped. The window moves a fraction of a pixel
 * each frame, and snapping would make it judder.
 */
import { bisector, tickIncrement } from "d3-array";
import { area, line } from "d3-shape";

import type { ChartInstant } from "../chart-types";
import { curveAlongX } from "./curve-along-x";
import { dataMessage, issueMessage } from "./errors";
import type { RowSubjectIssue } from "./errors";
import { pathNumber } from "./rounding";
import { heightY } from "./scatter-frame";
import { domainShare } from "./tick-fit";
import { NARROW, isBoundedValue } from "./value-domain";
import { instantOf } from "./x-domain";

/** One reading: its instant in epoch milliseconds and its value. */
export type LivePoint = { readonly time: number; readonly value: number };

/** A reading as the consumer passes it. */
export type LiveRow = { readonly time: ChartInstant; readonly value: number };

/** The readings in time order, with the rows that were skipped and why. */
export type LiveSeries = {
  readonly points: readonly LivePoint[];
  readonly issues: readonly RowSubjectIssue[];
};

/** The data rules only a live line chart reports. */
export type LiveDataRule = "non-finite-live-value";

/**
 * What each live data rule says after the part, ending with the production fallback. The messages
 * live beside the rules rather than in `DATA_MESSAGES`, so a cartesian route ships none of them.
 */
const LIVE_DATA_MESSAGES = {
  "non-finite-live-value":
    "received a value that is not a finite number within ±1e15. Pass a number, or leave it out to show the latest reading's. Production shows the latest reading's value.",
} as const satisfies { readonly [R in LiveDataRule]: string };

/** A data issue about a prop rather than a row, such as a live chart's `value`. */
export type LivePropIssue = {
  readonly kind: "prop";
  readonly rule: LiveDataRule;
  /** The prop the rule is about. */
  readonly subject: string;
};

/** The latest value, with the issue Root's `value` raised, if any. */
export type LiveLatest = {
  /** Root's `value` when it parses, otherwise the latest reading's, or null with no reading. */
  readonly latest: number | null;
  readonly issues: readonly LivePropIssue[];
};

/** A live issue names its own row, so no slot maps to one. */
const NO_SLOT_ROWS: readonly number[] = [];

/**
 * What a live line issue says after the part: a skipped reading's message from `DATA_MESSAGES`,
 * or a prop's from `LIVE_DATA_MESSAGES`.
 *
 * @param issue - The first issue of its rule and subject.
 * @param count - How many issues share the rule and subject.
 * @returns The text.
 */
export function liveMessage(issue: RowSubjectIssue | LivePropIssue, count?: number): string {
  return "kind" in issue
    ? issueMessage(LIVE_DATA_MESSAGES[issue.rule], issue, NO_SLOT_ROWS, count)
    : dataMessage(issue, NO_SLOT_ROWS, count);
}

/** A time window in epoch milliseconds, `start` before `end`. */
export type LiveWindow = { readonly start: number; readonly end: number };

/** The readings a window shows, as a half-open index range `[first, end)` of the series. */
export type LiveSpan = { readonly first: number; readonly end: number };

/**
 * Parses the consumer's readings, each a `Date` or epoch-millisecond time and a finite value within
 * ±1e15. The parser skips and reports a row that breaks either rule. The rest sort by time, and a
 * feed already in order, as a live feed is, skips the sort. One instant holds one reading. Of rows
 * that share a time, the last in row order wins, as a feed that corrects its latest reading sends it
 * again, so a reading's time is its identity everywhere downstream.
 *
 * @param rows - The consumer's readings.
 * @returns The parsed series.
 */
export function parseLiveSeries(rows: readonly LiveRow[]): LiveSeries {
  const points: LivePoint[] = [];
  const issues: RowSubjectIssue[] = [];
  let sorted = true;
  for (const [index, row] of rows.entries()) {
    const time = instantOf(row.time);
    if (!Number.isFinite(time)) {
      issues.push({ rule: "invalid-x", row: index, subject: "time" });
      continue;
    }
    if (!isBoundedValue(row.value)) {
      issues.push({ rule: "non-finite-value", row: index, subject: "value" });
      continue;
    }
    const last = points.at(-1);
    if (last !== undefined && time < last.time) sorted = false;
    points.push({ time, value: row.value });
  }
  // Array#sort is stable, so equal times keep their row order and the last of them wins below.
  if (!sorted) points.sort((a, b) => a.time - b.time);
  const unique: LivePoint[] = [];
  for (const point of points) {
    if (unique.at(-1)?.time === point.time) unique[unique.length - 1] = point;
    else unique.push(point);
  }
  return { points: unique, issues };
}

/**
 * Parses Root's `value` against the parsed readings. It keeps the readings' bound. The parser
 * reports a value that breaks it and uses the latest reading's value instead, so the domain stays
 * finite. A value with no reading has no instant to sit at, so the latest value waits for the first reading.
 *
 * @param points - The parsed readings in time order.
 * @param value - Root's `value`, or undefined.
 * @returns The latest value and the issue the value raised.
 */
export function parseLiveLatest(points: readonly LivePoint[], value: number | undefined): LiveLatest {
  const reading = points.at(-1)?.value ?? null;
  if (value === undefined) return { latest: reading, issues: [] };
  if (!isBoundedValue(value)) {
    return { latest: reading, issues: [{ kind: "prop", rule: "non-finite-live-value", subject: "value" }] };
  }
  return { latest: reading === null ? null : value, issues: [] };
}

/**
 * The window of a duration that ends at an instant.
 *
 * @param end - The window's end, the chart's clock.
 * @param duration - The window's length in milliseconds, above 0.
 * @returns The window.
 */
export function windowEndingAt(end: number, duration: number): LiveWindow {
  return { start: end - duration, end };
}

/**
 * Where an instant lands across a window, 0 at its start and 1 at its end, unclamped.
 *
 * @param window - The window.
 * @param time - The instant.
 * @returns The share.
 */
export function timeShare(window: LiveWindow, time: number): number {
  return (time - window.start) / (window.end - window.start);
}

/**
 * The readings' places by time. `left` finds the first index whose reading is at or after an
 * instant, and `right` the first after it, each the length past the last.
 */
const byTime = bisector((point: LivePoint) => point.time);

function lowerBound(points: readonly LivePoint[], time: number): number {
  return byTime.left(points, time);
}

function upperBound(points: readonly LivePoint[], time: number): number {
  return byTime.right(points, time);
}

/**
 * The readings inside a window, both ends included.
 *
 * @param points - The readings in time order.
 * @param window - The window.
 * @returns The index range.
 */
export function visibleSpan(points: readonly LivePoint[], window: LiveWindow): LiveSpan {
  return { first: lowerBound(points, window.start), end: upperBound(points, window.end) };
}

/**
 * The index of an exact instant's reading, the last of equal ones, or -1 when no reading has it.
 *
 * @param points - The readings in time order.
 * @param time - The instant.
 * @returns The index, or -1.
 */
export function indexAt(points: readonly LivePoint[], time: number): number {
  const index = upperBound(points, time) - 1;
  return points[index]?.time === time ? index : -1;
}

/**
 * The reading nearest an instant among a span's, the earlier one on a tie.
 *
 * @param points - The readings in time order.
 * @param span - The readings to pick from.
 * @param time - The instant.
 * @returns The index, or -1 for an empty span.
 */
export function nearestIndex(points: readonly LivePoint[], span: LiveSpan, time: number): number {
  if (span.end <= span.first) return -1;
  const after = Math.min(span.end - 1, Math.max(span.first, lowerBound(points, time)));
  const before = Math.max(span.first, after - 1);
  const gapAfter = Math.abs((points[after]?.time ?? 0) - time);
  const gapBefore = Math.abs((points[before]?.time ?? 0) - time);
  return gapBefore <= gapAfter ? before : after;
}

/**
 * The readings a key walk reaches, from the window's oldest reading to the latest, or every reading
 * when the window shows none.
 *
 * @param points - The readings in time order.
 * @param span - The readings the window shows.
 * @returns The index range, empty with no reading.
 */
export function walkRange(points: readonly LivePoint[], span: LiveSpan): LiveSpan {
  return { first: span.first < span.end ? span.first : 0, end: points.length };
}

/** The keys' steps through the readings: one either way, or to either end. */
export type LiveStep = "previous" | "next" | "first" | "last";

/**
 * The reading a key step lands on, within `walkRange`. It starts from the reading nearest the active
 * one, so an active reading the window scrolled out steps from where it was, and it stops at
 * either end.
 *
 * @param points - The readings in time order.
 * @param span - The readings the window shows.
 * @param active - The active reading's instant, or null to step from the latest reading.
 * @param to - The step.
 * @returns The index, or -1 with no reading.
 */
export function stepIndex(
  points: readonly LivePoint[],
  span: LiveSpan,
  active: number | null,
  to: LiveStep
): number {
  const { first, end } = walkRange(points, span);
  const last = end - 1;
  if (last < 0) return -1;
  switch (to) {
    case "first":
      return first;
    case "last":
      return last;
    case "previous":
    case "next": {
      const at = active === null ? last : nearestIndex(points, { first: 0, end: points.length }, active);
      return Math.max(first, Math.min(last, at + (to === "next" ? 1 : -1)));
    }
  }
}

/**
 * The lowest and highest of a starting range and the values of a run of readings.
 *
 * @param points - The readings.
 * @param from - The run's first index.
 * @param end - The index past the run's last.
 * @param range - The lowest and highest value to start from, which may be empty, low above high.
 * @returns The range widened to the run's values, the same object when none lies outside it.
 */
export function valueRange(
  points: readonly LivePoint[],
  from: number,
  end: number,
  range: readonly [number, number]
): readonly [number, number] {
  let [low, high] = range;
  for (let index = from; index < end; index += 1) {
    const value = points[index]?.value ?? low;
    if (value < low) low = value;
    if (value > high) high = value;
  }
  return low === range[0] && high === range[1] ? range : [low, high];
}

/**
 * The lowest and highest of the values the line draws through in a window: the span's readings,
 * the reading before the span, whose segment enters at the left edge, and the line's live tip. The
 * entering segment counts by its outer reading's value, not by where it crosses the edge. The curves
 * a live line draws, monotone, linear, the steps, bump and basis, never leave the range of the
 * readings around them. So the outer reading bounds the segment under every one of them without
 * sampling the curve, at the cost of some headroom while the segment leaves the window.
 *
 * @param points - The readings in time order.
 * @param span - The readings the window shows.
 * @param tip - The live tip, which the extent holds too.
 * @returns The extent.
 */
export function liveExtent(
  points: readonly LivePoint[],
  span: LiveSpan,
  tip: number
): readonly [number, number] {
  return valueRange(points, Math.max(0, span.first - 1), span.end, [tip, tip]);
}

/**
 * The share of the extent the domain leaves free above its highest value and below its lowest,
 * after Liveline's range margin, so a line at rest keeps clear of the plot's top and bottom edges.
 * A value still on its glide can reach an edge, since the clock widens the domain exactly to every
 * value it draws, and the line layer's half-stroke of padding keeps such a line whole there.
 */
const LIVE_DOMAIN_PAD = 0.12;

/**
 * The value domain that fits an extent, the extent widened by `LIVE_DOMAIN_PAD` of its span at each
 * end. A flat extent, or one too narrow to widen in floating point, widens by a tenth of its larger
 * magnitude either way, or by 1 at 0, as a Sparkline's flat line does, so a flat line sits mid-plot.
 * A live domain is never niced. Nice ends would jump a whole tick step as a reading crosses one,
 * where this domain eases with the data.
 *
 * Two printable steps on either side of the middle leave the neighboring ticks clear of the
 * 16 px fades even on a plot just 64 px tall.
 *
 * @param extent - The lowest and highest value, or null before the first reading.
 * @param finestStep - The smallest step the value format prints.
 * @returns The domain.
 */
export function liveDomain(
  extent: readonly [number, number] | null,
  finestStep = 0
): readonly [number, number] {
  if (extent === null && finestStep < 1) return [0, 1];
  const [low, high] = extent ?? [0, 0];
  const span = high - low;
  const pad = span * LIVE_DOMAIN_PAD;
  // Even when the padding moves both ends, the tick indices can exceed safe integer precision.
  const magnitude = Math.max(Math.abs(low), Math.abs(high));
  const spread = span <= magnitude * NARROW ? magnitude / 10 : pad;
  // At 0, or so near it that a tenth underflows, the domain reaches 1 past either end.
  const margin = Math.max(spread === 0 ? 1 : spread, 2 * finestStep - span / 2);
  return [low - margin, high + margin];
}

/** The window's readings and tip, a domain held through a gap, or no reading yet. */
export type LiveFit = {
  readonly kind: "readings" | "gap";
  readonly range: readonly [number, number];
} | null;

/** A retained domain already has padding. Widen it only if the new precision needs more room. */
function retainedDomain(range: readonly [number, number], finestStep: number): readonly [number, number] {
  const [low, high] = range;
  if (high - low >= 4 * finestStep) return range;
  const middle = (low + high) / 2;
  return [middle - 2 * finestStep, middle + 2 * finestStep];
}

/** A gliding axis uses the target's step. A paused axis uses the shown domain's step. */
export type LiveTickDomain = {
  readonly shown: readonly [number, number];
  readonly gliding: boolean;
};

type TickVisibility = { readonly fade: number; readonly previous: readonly number[] };

/**
 * Fit the shared domain and choose its printable ticks. Sizers include ticks in the edge fades.
 * An axis override changes the step within the shared domain.
 *
 * @param fit - What the clock fits, frozen while paused.
 * @param finestStep - The smallest step Root prints.
 * @returns The domain and its ticks on demand, so frames without guides compute no ticks.
 */
export function liveValueScale(fit: LiveFit, finestStep = 0) {
  const domain =
    fit?.kind === "gap" ? retainedDomain(fit.range, finestStep) : liveDomain(fit?.range ?? null, finestStep);
  return {
    finestStep,
    // The next change of precision during a gap starts from the domain now on screen.
    fit: fit?.kind === "gap" ? { ...fit, range: domain } : fit,
    domain,
    ticks: (axisStep = finestStep, drawing?: LiveTickDomain | (LiveTickDomain & TickVisibility)) => {
      const shown = drawing?.shown ?? domain;
      const visibility = drawing && "fade" in drawing ? drawing : undefined;
      return liveValueTicks(drawing?.gliding ? domain : shown, shown, 5, axisStep, visibility);
    },
  };
}

/**
 * The value ticks a frame draws. They are the multiples, inside the shown domain, of the step d3
 * picks for the resting domain, the one its glide comes to rest at. A domain's step changes as it
 * glides across one of d3's thresholds, which would swap every tick mid-glide, while the resting
 * domain's changes only when the glide retargets. Where the resting step would crowd the shown
 * domain with more than twice the ticks it aims for, as while a spike's domain eases back in, the
 * shown domain's own step holds instead.
 *
 * @param rest - The domain the glide rests at.
 * @param shown - The domain the frame shows.
 * @param count - How many ticks a domain aims for.
 * @param finestStep - The smallest step the value format prints.
 * @param visibility - The edge fade as a share of plot height and the previous ticks. Omit for sizing.
 * @returns The tick values in rising order, on the decimals d3 writes them at.
 */
export function liveValueTicks(
  rest: readonly [number, number],
  shown: readonly [number, number],
  count: number,
  finestStep = 0,
  visibility?: TickVisibility
): number[] {
  const [low, high] = shown;
  const resting = tickIncrement(rest[0], rest[1], count);
  const crowded = (high - low) / Math.abs(resting < 0 ? 1 / resting : resting) > 2 * count;
  // d3's increment: a positive step, or for a step under 1 its reciprocal negated, so a tick is
  // an integer times or over it and lands on its decimal exactly.
  let increment = crowded ? tickIncrement(low, high, count) : resting;
  if ((increment < 0 ? -1 / increment : increment) < finestStep) {
    increment = finestStep < 1 ? -Math.round(1 / finestStep) : finestStep;
  }
  if (!Number.isFinite(increment) || increment === 0) return [];
  const ticks: number[] = [];
  const first = Math.ceil(increment > 0 ? low / increment : low * -increment);
  // The crowding check allows at most twice the target count of intervals. Count offsets
  // because incrementing a large absolute index can leave it unchanged during a glide.
  for (let offset = 0; offset <= 2 * count; offset += 1) {
    const index = first + offset;
    const value = increment > 0 ? index * increment : index / -increment;
    if (value > high) break;
    if (value >= low && value !== ticks.at(-1)) ticks.push(value);
  }
  if (visibility === undefined) return ticks;
  const { fade, previous } = visibility;
  // A resting label needs full opacity for contrast. A tick leaving the resting domain can
  // fade out, but it can only join the list while opaque.
  return ticks.filter((value) =>
    value < rest[0] || value > rest[1]
      ? previous.includes(value) || edgeFade(domainShare(shown, value), fade) === 1
      : edgeFade(domainShare(rest, value), fade) === 1
  );
}

/** The coarsest tick step, a day, which a window too long for any finer step takes. */
const COARSEST_TICK_STEP = 86_400_000;

/**
 * The tick steps a time axis picks from, in milliseconds, each a whole number of the wall clock's
 * seconds, minutes or hours, so every tick lands on a round time.
 */
const LIVE_TICK_STEPS = [
  1_000,
  2_000,
  5_000,
  10_000,
  15_000,
  30_000,
  60_000,
  120_000,
  300_000,
  600_000,
  900_000,
  1_800_000,
  3_600_000,
  7_200_000,
  10_800_000,
  21_600_000,
  43_200_000,
  COARSEST_TICK_STEP,
] as const;

/**
 * The finest tick step that puts no more than `room` ticks in a window, or the coarsest step when
 * none does.
 *
 * @param duration - The window's length in milliseconds.
 * @param room - The most ticks the axis holds, at least 1.
 * @returns The step in milliseconds.
 */
export function tickStep(duration: number, room: number): number {
  const most = Math.max(1, room);
  return LIVE_TICK_STEPS.find((step) => duration / step <= most) ?? COARSEST_TICK_STEP;
}

/**
 * The round tick steps finer than a step, coarsest first.
 *
 * @param step - The step in milliseconds.
 * @returns The finer steps in milliseconds.
 */
export function finerTickSteps(step: number): number[] {
  return LIVE_TICK_STEPS.filter((finer) => finer < step).reverse();
}

/**
 * The tick instants inside a window, both ends included. They are the instants whose wall clock,
 * the instant plus the zone's offset there, is a whole multiple of the step. The function reads one
 * offset, where the window ends, and uses it across the window, so a window that spans a
 * daylight-saving change aligns its ticks to the zone's new offset.
 *
 * @param window - The window.
 * @param step - The step in milliseconds.
 * @param offset - The zone's offset from UTC in milliseconds, such as 3 600 000 for CET.
 * @returns The instants in time order.
 */
export function timeTicks(window: LiveWindow, step: number, offset: number): number[] {
  const ticks: number[] = [];
  for (
    let wall = Math.ceil((window.start + offset) / step) * step;
    wall - offset <= window.end;
    wall += step
  ) {
    ticks.push(wall - offset);
  }
  return ticks;
}

/** How far short of 1 an edge fade's opacity may fall and still count as opaque. */
const OPAQUE_TOLERANCE = 1e-9;

/**
 * How opaque a tick is at its place. It is opaque inside, fades over the last `fade` share of the
 * axis at either edge, and is gone at the edge itself, so a tick enters at the right as the window reaches it
 * and leaves at the left without a pop, after Liveline's time axis.
 *
 * @param share - The tick's place across the axis.
 * @param fade - The share of the axis each fade spans, above 0.
 * @returns The opacity, 0 to 1.
 */
export function edgeFade(share: number, fade: number): number {
  const opacity = Math.max(0, Math.min(1, share / fade, (1 - share) / fade));
  // A tick on the fade's inner edge lands a rounding error short of 1, and the axes leave out a
  // tick that rests short of 1, so a tick there would come and go from one reading to the next.
  return opacity > 1 - OPAQUE_TOLERANCE ? 1 : opacity;
}

/**
 * The curves a live line chart's `Line` and `Area` take. Each of them stays within the values of
 * the two readings around every segment, so the readings the window draws bound the line, and the
 * domain that holds them holds the whole curve. A natural spline overshoots its readings, as
 * through 0, 100, 100 and 0, where it peaks near 115, so it would leave a domain fitted to the
 * readings, and it is not among them. A curve joins this list only once it is shown to stay bounded.
 *
 * @public
 */
export type LiveLineChartCurve =
  | "monotone"
  | "linear"
  | "step"
  | "step-before"
  | "step-after"
  | "bump"
  | "basis";

/**
 * The value a reading draws at in a frame. The latest reading on the clock's own instant is the
 * line's end, which the live dot marks, so it draws at the tip's shown value, as a paused chart's
 * first frame, which ends at the latest reading, shows it. Any other reading the clock holds draws
 * at the value it shows on its way, and the rest at their own.
 *
 * @param points - The readings in time order.
 * @param index - The reading's index.
 * @param now - The clock, the window's end.
 * @param tip - The tip's shown value, or null with no reading.
 * @param held - The value each gliding reading shows now, by its time.
 * @returns The value, or NaN for an index with no reading.
 */
export function liveValueAt(
  points: readonly LivePoint[],
  index: number,
  now: number,
  tip: number | null,
  held: ReadonlyMap<number, number>
): number {
  const point = points[index];
  if (point === undefined) return Number.NaN;
  if (tip !== null && index === points.length - 1 && point.time >= now) return tip;
  return held.get(point.time) ?? point.value;
}

/**
 * The vertices a frame's line runs through. They are the window's readings, led by the last reading
 * before the window so the line enters at the left edge, then the tip at the clock, so the line runs on to
 * the right edge at the latest value. Each reading draws at `liveValueAt`'s value, so a new
 * reading grows out of the last one, a reading that a newer one overtook mid-glide settles from
 * where it showed, and the line always ends on the live dot. A latest reading on the clock's
 * instant is that end itself, so no second vertex lands on its x.
 *
 * @param points - The readings in time order.
 * @param span - The readings the window shows.
 * @param now - The clock, the window's end.
 * @param tip - The tip's shown value, or null with no reading.
 * @param held - The value each gliding reading shows now, by its time.
 * @returns The vertices in time order.
 */
export function liveVertices(
  points: readonly LivePoint[],
  span: LiveSpan,
  now: number,
  tip: number | null,
  held: ReadonlyMap<number, number>
): LivePoint[] {
  const vertices: LivePoint[] = [];
  for (let index = Math.max(0, span.first - 1); index < span.end; index += 1) {
    const point = points[index];
    if (point !== undefined)
      vertices.push({ time: point.time, value: liveValueAt(points, index, now, tip, held) });
  }
  const last = vertices.at(-1);
  if (tip === null || last === undefined || span.end !== points.length) return vertices;
  if (now > last.time) vertices.push({ time: now, value: tip });
  return vertices;
}

/**
 * The value the line passes through at an instant, linear between the two vertices around it, so a
 * ring at that instant sits on a linear line and within a stroke of the curves that bend between
 * their vertices.
 *
 * @param vertices - The vertices in time order.
 * @param time - The instant.
 * @returns The value, or null where the line draws nothing: before its first vertex or after its last.
 */
export function lineValueAt(vertices: readonly LivePoint[], time: number): number | null {
  const after = byTime.left(vertices, time);
  const next = vertices[after];
  if (next?.time === time) return next.value;
  const previous = vertices[after - 1];
  if (previous === undefined || next === undefined) return null;
  const share = (time - previous.time) / (next.time - previous.time);
  return previous.value + (next.value - previous.value) * share;
}

/** The plot a frame draws in: its box in CSS pixels, its window and its value domain. */
export type LiveGeometry = {
  readonly width: number;
  readonly height: number;
  readonly window: LiveWindow;
  readonly domain: readonly [number, number];
};

/**
 * Where an instant lands, in CSS pixels from the plot's left edge.
 *
 * @param geometry - The plot.
 * @param time - The instant.
 * @returns The coordinate.
 */
export function liveX(geometry: LiveGeometry, time: number): number {
  return timeShare(geometry.window, time) * geometry.width;
}

/**
 * Where a value lands, in CSS pixels from the plot's top edge.
 *
 * @param geometry - The plot.
 * @param value - The value.
 * @returns The coordinate.
 */
export function liveY(geometry: LiveGeometry, value: number): number {
  return heightY(geometry.domain, geometry.height, value);
}

/** The digits a live path keeps, a hundredth of a pixel, so a slow scroll still moves the path. */
const LIVE_DIGITS = 2;

/**
 * A coordinate as a live mark writes it, to the hundredth of a pixel its paths keep.
 *
 * @param value - The coordinate in CSS pixels.
 * @returns The rounded coordinate.
 */
export function livePixel(value: number): string {
  return pathNumber(value, LIVE_DIGITS);
}

/** A live mark's path generator, for the line itself or the area under it to the plot's bottom edge. */
function livePath(
  geometry: LiveGeometry,
  vertices: readonly LivePoint[],
  curve: LiveLineChartCurve,
  mark: "line" | "area"
): string {
  if (vertices.length < 2) return "";
  const x = (vertex: LivePoint) => liveX(geometry, vertex.time);
  const y = (vertex: LivePoint) => liveY(geometry, vertex.value);
  const generator =
    mark === "line" ? line<LivePoint>().x(x).y(y) : area<LivePoint>().x(x).y0(geometry.height).y1(y);
  return generator.curve(curveAlongX(curve)).digits(LIVE_DIGITS)(vertices) ?? "";
}

/**
 * The line through a frame's vertices, along a d3-shape curve.
 *
 * @param geometry - The plot.
 * @param vertices - The vertices in time order.
 * @param curve - The curve.
 * @returns The path data, empty for fewer than two vertices.
 */
export function liveLinePath(
  geometry: LiveGeometry,
  vertices: readonly LivePoint[],
  curve: LiveLineChartCurve
): string {
  return livePath(geometry, vertices, curve, "line");
}

/**
 * The area under the line through a frame's vertices, closed along the plot's bottom edge.
 *
 * @param geometry - The plot.
 * @param vertices - The vertices in time order.
 * @param curve - The curve.
 * @returns The path data, empty for fewer than two vertices.
 */
export function liveAreaPath(
  geometry: LiveGeometry,
  vertices: readonly LivePoint[],
  curve: LiveLineChartCurve
): string {
  return livePath(geometry, vertices, curve, "area");
}
