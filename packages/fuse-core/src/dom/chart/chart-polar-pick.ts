import type { PolarHeld, PolarModel, PolarSlot } from "../../components/chart/chart-polar-model";
/**
 * The pick over a polar cell: a client point maps through the surface's client box, which spans the
 * cell and so the sweep's box, into units of the outer radius from the center. A pointer that holds
 * an option keeps it while a point 2 CSS px along its arc or its radius still picks it, so a hand's
 * tremor near a dense dial's hole changes nothing. Within 2 CSS px of the center a point has no
 * angle to read, so it picks nothing new and keeps the option the pointer holds.
 */
import type { PaintedAngles } from "../../components/chart/chart-polar-painted";
import { sweepBox } from "../../components/chart/layout/polar-angle";

/** The dead band round a pick's edge, in CSS pixels. */
const DEAD_BAND = 2;

/**
 * The option and series under a client point over a polar surface.
 *
 * @param surface - The surface, whose client box spans the cell.
 * @param model - The latest model's sweep and pick.
 * @param painted - The slice angles the frame painted at rest, or undefined while a mark tweens, so
 *   a finger on a slice still sweeping in picks it from the model.
 * @param clientX - The point's client x.
 * @param clientY - The point's client y.
 * @param held - What the pointer holds now, or null.
 * @returns The pick, or null where nothing picks.
 */
export function polarPickAt(
  surface: Element,
  model: Pick<PolarModel, "sweep" | "pick">,
  painted: PaintedAngles | undefined,
  clientX: number,
  clientY: number,
  held: PolarHeld | null | undefined
): PolarSlot | null {
  const rect = surface.getBoundingClientRect();
  const box = sweepBox(model.sweep);
  const width = box.right - box.left;
  if (!(rect.width > 0) || !(width > 0)) return null;
  const scale = rect.width / width;
  const point = { x: box.left + (clientX - rect.left) / scale, y: box.top + (clientY - rect.top) / scale };
  const ratio = surface.ownerDocument.defaultView?.devicePixelRatio ?? 0;
  const pixels = {
    scale,
    dpr: ratio > 0 ? ratio : 1,
    painted,
    near: held?.near ?? null,
    nearFirm: held?.firm ?? false,
  };
  const distance = Math.hypot(point.x, point.y);
  const reach = DEAD_BAND / scale;
  if (distance < reach) return held == null ? null : { slot: held.slot, near: held.near };
  const found = model.pick(point, pixels);
  if (held == null || found === null || found.slot === held.slot) return found;
  const radial = { x: point.x / distance, y: point.y / distance };
  const offsets = [
    { x: -radial.y, y: radial.x },
    { x: radial.y, y: -radial.x },
    radial,
    { x: -radial.x, y: -radial.y },
  ];
  for (const { x, y } of offsets) {
    const kept = model.pick({ x: point.x + x * reach, y: point.y + y * reach }, pixels);
    if (kept?.slot === held.slot) return kept;
  }
  return found;
}
