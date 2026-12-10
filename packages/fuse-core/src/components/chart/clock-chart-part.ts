/**
 * What the clock's marks draw in both renderers: the slots a datum selects, the route a change of
 * slot count tweens along, each series' paths, wedges and dots in a frame, and the cover the
 * RadiusAxis keeps its values clear of.
 */
import { seriesPaintOf } from "./chart-paint";
import type { ClockDrawing, ClockSeries } from "./chart-polar-model";
import type { ChartCurve, ChartDatum, ChartX } from "./chart-types";
import { columnAxis, columnFloorSpan, columnSpan, wedgePad } from "./layout/clock";
import {
  clockArea,
  clockDots,
  clockLine,
  clockWedges,
  ownerSlot,
  slotAt,
  slotVertex,
} from "./layout/clock-path";
import type { ClockSlots, EntranceFrame } from "./layout/clock-path";
import { keywordSlots, listedSlots } from "./layout/datum";
import { DECIMATE_ABOVE, bucketEdges, m4Indexes } from "./layout/decimate";
import { ChartCompositionError } from "./layout/errors";
import { turnOf } from "./layout/polar-angle";
import type { MarkCover } from "./layout/ring-labels";

/** The dial's nominal radius in CSS pixels, half of the 12.5rem cell, which a value glow's blur reads. */
export const NOMINAL_RADIUS = 100;

/** The glow region of a dial: its whole box past the rim, in the dial's units. */
export const DIAL_REGION = { x: -1.5, y: -1.5, width: 3, height: 3, unit: NOMINAL_RADIUS } as const;

/** The constant gap between two wedges, in CSS pixels. */
export const WEDGE_GAP = 2;

/** The measured dial: CSS pixels per unit of the outer radius and the device pixel ratio. */
export type DialMeasure = { readonly scale: number; readonly dpr: number };

/**
 * Throws `baseline-required` for a part that encodes its value as the length from 0, as a Column's
 * wedge and an Area's band do, under a Root whose `yBaseline="none"` domain cuts that length off at
 * the hole, as the cartesian Bar and Area rule says.
 *
 * @param clock - The dial.
 * @param part - The part's display name.
 * @param mark - What the part draws from 0, for the message.
 * @throws {ChartCompositionError} `baseline-required` under `yBaseline="none"`.
 */
export function assertClockBaseline(clock: ClockDrawing, part: string, mark: string): void {
  if (clock.baseline !== "none") return;
  throw new ChartCompositionError(
    part,
    "baseline-required",
    `draws in a dial with yBaseline="none", but ${mark} encodes its value as the length from 0. Keep the zero baseline, or draw a ClockChart.Line.`
  );
}

/**
 * The slots a datum selects on a clock: a keyword over a series' drawn values, or the slots holding
 * explicit instants, each resolved to the slot that owns its reading.
 *
 * @param clock - The clock's drawing.
 * @param part - The selecting part's display name, which an x of the wrong type names.
 * @param series - The series.
 * @param datum - A keyword or explicit x values.
 * @returns The selected slots, ascending.
 * @throws {ChartCompositionError} `x-type-mismatch` for an x string, since a dial reads instants.
 */
export function clockDatumSlots(
  clock: ClockDrawing,
  part: string,
  series: ClockSeries,
  datum: ChartDatum
): number[] {
  const window = clock.text.model.window;
  if (window === null) return [];
  // A slot a coarse reading covers selects the slot that owns the reading, where its wedge, its
  // vertex and its value sit, and a reading two selected slots share is selected once.
  const owned = (picked: readonly number[]): number[] =>
    [...new Set(picked.map((slot) => ownerSlot(series.slots.states, slot)))].toSorted((a, b) => a - b);
  if (datum === "first" || datum === "last" || datum === "min" || datum === "max" || datum === "now") {
    return owned(keywordSlots(datum, { values: series.values, window, nowSlot: clock.now?.slot ?? -1 }));
  }
  const xs: readonly ChartX[] = Array.isArray(datum.x) ? datum.x : [datum.x];
  return owned(
    listedSlots(
      xs.map((x) => {
        // oxlint-disable-next-line anti-slop/no-runtime-typeof -- consumer-owned union: an x is a string, a number or a Date
        if (typeof x === "string") {
          throw new ChartCompositionError(
            part,
            "x-type-mismatch",
            "received a string x on a clock dial. Pass a Date or epoch milliseconds, because a date-only string parses as UTC midnight and lands on the wrong day."
          );
        }
        return clock.slotOf(x);
      }),
      window
    )
  );
}

/**
 * The numbers a series' old slots draw in, paired with the new slots by their wall clock offsets
 * from the cycle's start, so a change of slot count tweens each slot from where it stood and the
 * dial turns. A slot with no old twin, as the repeated hour of a 25-hour day, opens from zero width
 * at the end of the slot before it, at that slot's base and tip.
 *
 * @param previous - The old slots' pairs and the numbers the mark drew in them.
 * @param pairs - The new slots' pairs.
 * @returns The old numbers on the new slots.
 */
export function pairedFrom(
  previous: { readonly pairs: readonly string[]; readonly values: readonly number[] },
  pairs: readonly string[]
): number[] {
  const at = new Map(previous.pairs.map((pair, slot) => [pair, slot]));
  const from: number[] = [previous.values[0] ?? 1];
  // The slot before, whose end angle, base and tip an unpaired slot opens from: at first the first
  // old slot's base and tip at angle 0.
  const [, , firstBase, firstTip] = slotAt(previous.values, 0);
  let before: readonly [number, number, number] = [0, firstBase, firstTip];
  pairs.forEach((pair) => {
    const old = at.get(pair);
    if (old !== undefined) {
      const numbers = slotAt(previous.values, old);
      from.push(...numbers);
      before = [numbers[1], numbers[2], numbers[3]];
      return;
    }
    const [end, base, tip] = before;
    from.push(end, end, base, tip);
  });
  return from;
}

/**
 * The series paint of a drawing's series, its config color over its model.
 *
 * @param clock - The dial.
 * @param series - The series.
 * @returns The paint.
 */
export function paintOf(clock: ClockDrawing, series: ClockSeries) {
  const model = clock.text.model.series.find(({ key }) => key === series.key);
  return seriesPaintOf(series.key, clock.text.config[series.key]?.color ?? "chart-1", model);
}

/**
 * The group a wedge or a dot paints in: its step, and past or now under `data-fade="past"`.
 *
 * @param series - The series.
 * @param clock - The dial.
 * @param slot - The slot.
 * @returns The group's name.
 */
export function groupOf(series: ClockSeries, clock: ClockDrawing, slot: number): string {
  const past = clock.now !== null && slot < clock.now.slot ? "-past" : "";
  return `step-${String(series.stepAt[slot] ?? 0)}${past}`;
}

/**
 * A Line's paths in a frame's risen numbers, by part.
 *
 * @param values - The frame's numbers, risen as far as the entrance has.
 * @param slots - The series' slots.
 * @param curve - The curve through the readings.
 * @returns The solid, marked and lone paths.
 */
export function linePaths(
  values: readonly number[],
  slots: ClockSlots,
  curve: ChartCurve
): ReadonlyMap<string, string> {
  const { solid, marked, lone } = clockLine(values, slots, curve);
  return new Map([
    ["solid", solid],
    ["marked", marked],
    ["lone", lone],
  ]);
}

/**
 * An Area's paths in a frame's risen numbers, by part.
 *
 * @param values - The frame's numbers, risen as far as the entrance has.
 * @param slots - The series' slots.
 * @param curve - The curve along the area's edge.
 * @param columns - The device pixels round the rim, below which the hatch groups slots by column.
 * @returns The solid and marked paths.
 */
export function areaPaths(
  values: readonly number[],
  slots: ClockSlots,
  curve: ChartCurve,
  columns?: number
): ReadonlyMap<string, string> {
  const { solid, marked } = clockArea(values, slots, curve, columns);
  return new Map([
    ["solid", solid],
    ["marked", marked],
  ]);
}

/**
 * The rim's length in device pixels on a measured dial, which an Area's hatch groups its slots by,
 * or undefined before the dial is measured.
 *
 * @param measure - The dial's CSS pixels per unit and its device pixel ratio.
 * @returns The count, or undefined.
 */
export function rimColumns(measure: DialMeasure): number | undefined {
  return measure.scale > 0 ? Math.round(2 * Math.PI * measure.scale * measure.dpr) : undefined;
}

/** Each series' decimated slots for the last dial width it drew at. */
const decimations = new WeakMap<
  ClockSeries,
  { readonly columns: number; readonly shown: readonly number[] }
>();

/**
 * The slots a series' columns draw at a radius. Up to 2,000 slots, every slot draws. Past that, M4
 * decimation splits the slots into about one bucket per CSS pixel of the dial's circumference and
 * keeps the first, last, lowest and highest reading in each bucket. Slots with a missing reading
 * count toward the 2,000.
 *
 * @param series - The series.
 * @param radius - The dial's radius in CSS pixels.
 * @returns The slots to draw.
 */
export function shownAt(series: ClockSeries, radius: number): readonly number[] {
  if (series.values.length <= DECIMATE_ABOVE) return series.shown;
  const known = decimations.get(series);
  const columns = Math.round(2 * Math.PI * radius);
  if (known?.columns === columns) return known.shown;
  const shown = m4Indexes(series.values, bucketEdges(series.values.length, Math.max(1, columns)));
  decimations.set(series, { columns, shown });
  return shown;
}

/**
 * A series' wedges in a frame, by group, at a measured dial: each wedge's pad and its floor along its
 * radius, unless `keeps` says its stack's floor lies on another segment.
 *
 * @param series - The series.
 * @param clock - The dial.
 * @param values - The frame's numbers, risen as far as the entrance has.
 * @param measure - The measured dial.
 * @param emphasized - The emphasized slots.
 * @param keeps - Whether each slot's wedge keeps its floor, by its floor span's start, or null for a loose series.
 * @returns Each group's path, the emphasis group's among them.
 */
export function wedgeGroups(
  series: ClockSeries,
  clock: ClockDrawing,
  values: readonly number[],
  measure: DialMeasure,
  emphasized: ReadonlySet<number>,
  keeps: ReadonlyMap<number, boolean> | null
): Map<string, string> {
  const radius = measure.scale > 0 ? measure.scale : NOMINAL_RADIUS;
  const { dpr } = measure;
  const axis = columnAxis(radius, dpr);
  const pad = wedgePad(clock.count, radius, WEDGE_GAP, dpr);
  const padded = { padAngle: pad.padAngle, padRadius: pad.padRadius / radius, devicePixels: radius * dpr };
  const span = (slot: number, base: number, tip: number): readonly [number, number] => {
    if (keeps === null || keeps.get(slot) === true) {
      const [from, to] = columnSpan(axis, base * radius, tip * radius);
      return [from / radius, to / radius];
    }
    const snap = (edge: number): number => Math.round(edge * radius * dpr) / dpr / radius;
    return [snap(Math.min(base, tip)), snap(Math.max(base, tip))];
  };
  const shown = shownAt(series, radius);
  // A wedge's group composes its step, its time and its quality, so a marked wedge keeps its paint.
  const groups = clockWedges(
    values,
    series.slots,
    shown,
    padded,
    span,
    (slot) => `${groupOf(series, clock, slot)}${series.slots.marked[slot] === true ? "-marked" : ""}`
  );
  const emphasis = clockWedges(
    values,
    series.slots,
    shown.filter((slot) => emphasized.has(slot)),
    padded,
    span,
    () => "emphasis"
  );
  const all = new Map(groups);
  all.set("emphasis", emphasis.get("emphasis") ?? "");
  return all;
}

/**
 * A stacked series' floor spans in a frame, one per drawn reading, which its stack's floors settle.
 *
 * @param series - The series.
 * @param values - The frame's numbers, risen as far as the entrance has.
 * @param measure - The measured dial.
 * @returns The column axis the floors read and the spans.
 */
export function wedgeFloorSpans(series: ClockSeries, values: readonly number[], measure: DialMeasure) {
  const radius = measure.scale > 0 ? measure.scale : NOMINAL_RADIUS;
  const axis = columnAxis(radius, measure.dpr);
  const spans = shownAt(series, radius).flatMap((slot) => {
    if (series.slots.states[slot] !== "reading") return [];
    const [, , base, tip] = slotAt(values, slot);
    return [columnFloorSpan(axis, slot, series.key, base * radius, tip * radius)];
  });
  return { axis, spans };
}

/**
 * A series' dots in a frame, in their step groups: every reading, or the slots a Marker names.
 *
 * @param series - The series.
 * @param clock - The dial.
 * @param only - The slots a Marker names, or null for every reading.
 * @param values - The frame's numbers, risen as far as the entrance has.
 * @returns Each step group's path.
 */
export function dotGroups(
  series: ClockSeries,
  clock: ClockDrawing,
  only: ReadonlySet<number> | null,
  values: readonly number[]
): Map<string, string> {
  const slots =
    only === null
      ? series.slots
      : {
          ...series.slots,
          states: series.slots.states.map((state, slot) => (only.has(slot) ? state : ("pending" as const))),
        };
  return clockDots(values, slots, (slot) => groupOf(series, clock, slot).replace("-past", ""));
}

/**
 * Whether a Marker's dots sit anywhere but at rest in a frame: the entrance still opens, or a marked
 * slot's vertex has not reached its rest. Its ValueLabels' pills sit at rest, so they hide meanwhile.
 *
 * @param series - The series.
 * @param only - The slots the Marker names, or null for Dots, which never hide labels.
 * @param frame - The frame.
 * @returns Whether the dots move.
 */
export function markerMoving(
  series: ClockSeries,
  only: ReadonlySet<number> | null,
  frame: EntranceFrame
): boolean {
  if (only === null) return false;
  if (frame.reveal < 360) return true;
  const { rest } = series;
  if (frame.values.length !== rest.length) return true;
  for (const slot of only) {
    const drawn = slotVertex(frame.values, slot);
    const resting = slotVertex(rest, slot);
    if (Math.abs(drawn.angle - resting.angle) > 1e-6 || Math.abs(drawn.radius - resting.radius) > 1e-6)
      return true;
  }
  return false;
}

/**
 * Whether a clock's marks at rest cover a point: a slot's band between its base and its tip, at the
 * slot's angles, in any series, as its Column, Area or Line would draw it. A Line draws only its tip,
 * so the band is the most a series' mark can cover. The point's angle names its slot, as the pick
 * finds it, and the cover reads only the records that can hold that angle: the slot's and its two
 * neighbors', which share its edges, each with every slot its coarse slot spans.
 *
 * @param clock - The dial.
 * @returns The cover.
 */
export function clockCover(clock: ClockDrawing): MarkCover {
  const { count } = clock;
  return (x, y, radius) => {
    if (count === 0) return false;
    const share = Math.hypot(x, y) / radius;
    const angle = turnOf((Math.atan2(x, -y) * 180) / Math.PI);
    const slot = Math.min(count - 1, Math.floor((angle / 360) * count));
    const near = [(slot + count - 1) % count, slot, (slot + 1) % count];
    return clock.series.some(({ rest, slots }) =>
      near.some((candidate) => {
        const owner = ownerSlot(slots.states, candidate);
        for (let at = owner; at < count && (at === owner || slots.states[at] === "covered"); at += 1) {
          const [start, end, base, tip] = slotAt(rest, at);
          if (angle >= start && angle <= end && share >= Math.min(base, tip) && share <= Math.max(base, tip))
            return true;
        }
        return false;
      })
    );
  };
}
