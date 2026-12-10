/**
 * What a polar Root computes beside its family's model, which both renderers' Roots read: how long
 * its entrance runs, where its angle follower turns, and how far a step may carry a mark in a frame.
 */
import type { PolarModel, PolarSlot } from "./chart-polar-model";
import { CHART_SPRINGS } from "./layout/motion";
import { entranceSpan, TRACK_GROW } from "./layout/polar-motion";
import type { EntranceItems, IntroPace } from "./layout/polar-motion";
import { springEasing } from "./layout/spring";

/** The spring settle times a radar's grid entrance takes, sampled once. */
const ENTRANCE_SPRINGS = {
  grow: TRACK_GROW.duration,
  extend: springEasing(CHART_SPRINGS.extend).duration,
};

/** What an entrance's span counts: the slices, the rings, or a radar's series, rings and spokes. */
function entranceItems(model: PolarModel): EntranceItems {
  const { drawing } = model;
  if (drawing.kind !== "radar") return { family: model.family, items: model.count, rings: 0, spokes: 0 };
  return {
    family: "radar",
    items: drawing.radar.series.length,
    rings: drawing.radar.ticks.length,
    spokes: drawing.radar.count,
  };
}

/**
 * How long a polar Root's entrance runs, from its start until its last item rests.
 *
 * @param model - The family's model.
 * @param pace - The figure's `--chart-intro` and `--chart-stagger`.
 * @returns The span in milliseconds.
 */
export function polarEntranceSpan(model: PolarModel, pace: IntroPace): number {
  return entranceSpan(entranceItems(model), ENTRANCE_SPRINGS, pace);
}

/**
 * The angle the follower turns to for the active option.
 *
 * @param model - The family's model.
 * @param active - The active option and series, or null while none is active.
 * @returns The angle in degrees, or null while none is active or nothing draws there.
 */
export function rayAngle(model: PolarModel, active: PolarSlot | null): number | null {
  return active === null ? null : (model.ray(active.slot, active.near)?.angle ?? null);
}

/**
 * The most CSS pixels a mark on the dial may travel in one frame of a step, by the pointer's speed:
 * 8 at 200 px/s or slower, 20 at 800 and 48 at 2,000 or faster, straight between. A key step turns
 * nothing, since it lands at once. Each is read at a tenth above its speed, since the speed the
 * Root reads from the pointer's events runs a few percent over its true speed. A step that reaches
 * far, such as a radar's spoke or a month of a year, glides no faster than the pointer moves it,
 * unless it would take longer than the follower's leap allows.
 */
const FRAME_TRAVEL = [
  [220, 8],
  [880, 20],
  [2200, 48],
] as const;

/** CSS pixels a frame may carry a mark at a pointer speed in CSS pixels per second. */
function frameTravel(speed: number): number {
  const [first, ...rest] = FRAME_TRAVEL;
  if (speed <= first[0]) return first[1];
  let previous: readonly [number, number] = first;
  for (const point of rest) {
    if (speed <= point[0]) {
      return previous[1] + ((point[1] - previous[1]) * (speed - previous[0])) / (point[0] - previous[0]);
    }
    previous = point;
  }
  return previous[1];
}

/**
 * The most degrees the follower turns in a frame: a frame's travel at the outer radius.
 *
 * @param radius - The outer radius in CSS pixels.
 * @param speed - The pointer's speed in CSS pixels per millisecond, 0 when no pointer moved.
 * @returns The turn in degrees, unbounded for a dial with no measured radius.
 */
export function maxTurn(radius: number, speed: number): number {
  if (!(radius > 0)) return Number.POSITIVE_INFINITY;
  return (frameTravel(speed * 1000) / radius) * (180 / Math.PI);
}
