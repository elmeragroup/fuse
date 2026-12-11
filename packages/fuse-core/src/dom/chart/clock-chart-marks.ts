/**
 * The clock marks' DOM writers in both renderers: the entrance's open wedge, a group's named paths,
 * a value glow's blur, and the ActiveDot's place on its series at the follower's angle.
 */
import type { PATH_GLOW } from "../../components/chart/chart-glow";
import type { ChartCurve } from "../../components/chart/chart-types";
import {
  clockXY,
  curveIndex,
  entranceFrame,
  ownerSlot,
  radiusInCurve,
  revealPath,
  slotVertex,
} from "../../components/chart/layout/clock-path";
import type { ClockSlots, CurveIndex } from "../../components/chart/layout/clock-path";
import { turnOf } from "../../components/chart/layout/polar-angle";
import { pathNumber } from "../../components/chart/layout/rounding";
import { writeAttribute } from "./chart-dom";
import { STRETCH_SPAN } from "./chart-polar-follow";

/**
 * Writes the entrance's open wedge onto a mark's clip path, or none once the dial is whole.
 *
 * @param group - The mark's drawing group.
 * @param reveal - The wedge's angle in degrees.
 */
export function writeReveal(group: SVGElement, reveal: number): void {
  const clip = group.ownerSVGElement?.querySelector('[data-part="reveal"]');
  if (clip !== null && clip !== undefined) writeAttribute(clip, "d", revealPath(reveal));
  writeAttribute(group, "clip-path", reveal >= 360 ? null : (group.getAttribute("data-clip") ?? null));
}

/**
 * Writes each named path of a group from a map of paths by part.
 *
 * @param group - The drawing group.
 * @param paths - The paths by `data-part`.
 */
export function writeParts(group: Element, paths: ReadonlyMap<string, string>): void {
  for (const path of group.querySelectorAll("path[data-part]")) {
    const part = path.getAttribute("data-part");
    if (part === null || part === "reveal") continue;
    writeAttribute(path, "d", paths.get(part) ?? "");
  }
}

/**
 * Writes each grouped path of a group, a wedge's or a dot's, from a map of paths by group.
 *
 * @param group - The drawing group.
 * @param paths - The paths by `data-group`.
 */
export function writeGroups(group: Element, paths: ReadonlyMap<string, string>): void {
  for (const path of group.querySelectorAll("path[data-group]")) {
    writeAttribute(path, "d", paths.get(path.getAttribute("data-group") ?? "") ?? "");
  }
}

/**
 * Tunes a value glow's blur to the dial as it draws: the halo's CSS pixels over the dial's pixels per
 * unit, and the filter's region past the dial by three of them.
 *
 * @param svg - The mark's layer.
 * @param unit - The dial's CSS pixels per unit of the outer radius.
 * @param halo - The glow's halo.
 */
export function retuneGlow(svg: Element, unit: number, halo: typeof PATH_GLOW): void {
  if (!(unit > 0)) return;
  const deviation = halo.deviation / unit;
  const margin = 3 * deviation;
  for (const filter of svg.querySelectorAll("filter")) {
    writeAttribute(filter, "x", -1.5 - margin);
    writeAttribute(filter, "y", -1.5 - margin);
    writeAttribute(filter, "width", 3 + 2 * margin);
    writeAttribute(filter, "height", 3 + 2 * margin);
    const blur = filter.querySelector("feGaussianBlur");
    if (blur !== null) writeAttribute(blur, "stdDeviation", deviation);
  }
}

/** A loop frame's numbers risen as far as the entrance has, and their curve's index, if any. */
export type RisenFrame = {
  readonly raw: readonly number[];
  readonly curve: ChartCurve | null;
  readonly values: readonly number[];
  readonly index: CurveIndex | null;
};

/**
 * The entrance frame of a loop frame's numbers and its curve index, built once per frame and curve.
 *
 * @param known - The frame built last, which the same numbers and curve reuse.
 * @param raw - The loop frame's numbers.
 * @param curve - The curve the series' Line or Area draws, or null for one drawn only as Columns or Dots.
 * @param slots - The series' slots.
 * @returns The risen frame.
 */
export function risenFrame(
  known: RisenFrame | null,
  raw: readonly number[],
  curve: ChartCurve | null,
  slots: ClockSlots
): RisenFrame {
  if (known?.raw === raw && known.curve === curve) return known;
  const { values } = entranceFrame(raw);
  return { raw, curve, values, index: curve === null ? null : curveIndex(values, slots, curve) };
}

/**
 * The radius a series draws at an angle in a risen frame: its Line's or Area's curve, or, for a
 * series drawn only as Columns or Dots, the tip of the reading that owns the slot under the angle.
 *
 * @param slots - The series' slots.
 * @param frame - The risen frame.
 * @param angle - The angle in degrees.
 * @returns The radius, or null where the series draws nothing.
 */
export function clockRadiusAt(slots: ClockSlots, frame: RisenFrame, angle: number): number | null {
  if (frame.index !== null) return radiusInCurve(frame.index, angle);
  const count = slots.states.length;
  if (count === 0) return null;
  const turned = turnOf(angle);
  const own = ownerSlot(slots.states, Math.min(count - 1, Math.floor((turned / 360) * count)));
  return slots.states[own] === "reading" ? slotVertex(frame.values, own).radius : null;
}

/**
 * How far an ActiveDot moves per radian of turn at an angle, in outer radii, along its series' curve:
 * the curve's radius and its slope together, so a steep flank stretches the turn, or the radius
 * alone on a stepped series.
 *
 * @param radiusAt - The radius the series draws at an angle.
 * @param curve - The series' curve, or null for one drawn only as Columns or Dots.
 * @param angle - The angle in degrees.
 * @returns The stretch, or null where the series draws nothing about the angle.
 */
export function clockDotStretch(
  radiusAt: (angle: number) => number | null,
  curve: ChartCurve | null,
  angle: number
): number | null {
  const at = radiusAt(angle);
  // A stepped series, a Column's tips or a step curve, keeps its radius across a slot and jumps at
  // the slot's edge. The dot makes that jump in one frame at any pace, so slowing the hand there
  // gains nothing and makes it stutter. Its stretch is the radius alone.
  if (curve === null || curve === "step" || curve === "step-before" || curve === "step-after") return at;
  const before = radiusAt(angle - STRETCH_SPAN);
  const after = radiusAt(angle + STRETCH_SPAN);
  if (at === null || before === null || after === null) return null;
  return Math.hypot(at, (after - before) / ((2 * STRETCH_SPAN * Math.PI) / 180));
}

/**
 * Places an ActiveDot's paths at a point of the dial, or hides it.
 *
 * @param group - The dot's group.
 * @param angle - The follower's angle, or null.
 * @param radius - The radius its series draws there, or null to hide the dot.
 */
export function writeClockDot(group: Element, angle: number | null, radius: number | null): void {
  writeAttribute(group, "data-value", radius === null ? null : "");
  if (angle === null || radius === null) return;
  const { x, y } = clockXY({ angle, radius });
  for (const path of group.querySelectorAll("path"))
    writeAttribute(path, "d", `M${pathNumber(x)},${pathNumber(y)}h0`);
}
