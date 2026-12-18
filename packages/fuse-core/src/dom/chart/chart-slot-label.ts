// SlotLabel's measurement and paint, which both renderers run: the pill reads its widths and the
// tick boxes it can cover once per layout, and each paint places it at the active slot, clips it
// to the label's width, rolls each part's stack and fades the tick labels under it.
import type { Rolling } from "../../components/chart/chart-slot-label-roll";
import { alongLength, centerOf } from "../../components/chart/layout/plot-frame";
import type { PlotFrame } from "../../components/chart/layout/plot-frame";
import { isHTMLElement } from "../dom-node";
import { clientScale, writeAttribute, writeStyle } from "./chart-dom";
import { partSelector } from "./chart-part-marker";

/**
 * What a paint reads once per layout and font load: the width of each stack value and of the
 * widest label, the pill's padding and its box across the axis, and the tick labels it can cover,
 * each with its box. Boxes are in CSS pixels from the part's top left corner, which is the plot's
 * left edge.
 */
export type MeasuredLabel = {
  readonly widths: readonly (readonly number[])[];
  readonly full: number;
  readonly padding: number;
  readonly top: number;
  readonly bottom: number;
  readonly ticks: readonly { readonly node: Element; readonly box: DOMRect }[];
};

/** The selector of each stack's value spans, which the measurement reads and observers watch. */
export const STACK_VALUES = '[data-part="stack"] > span';

/**
 * Places the pill at a slot, kept inside the plot's length as the tick labels keep inside the
 * axis, and marks the tick labels it covers.
 *
 * @param node - The SlotLabel's element.
 * @param known - Its measurement.
 * @param frame - The plot's frame.
 * @param position - The slot's place in the window.
 * @param width - The label's width.
 */
export function placeLabel(
  node: HTMLElement,
  known: MeasuredLabel,
  frame: PlotFrame,
  position: number,
  width: number
): void {
  const half = width / 2 + known.padding;
  const length = alongLength(frame);
  const center = Math.min(Math.max(centerOf(frame, position), half), Math.max(half, length - half));
  const rider = node.firstElementChild;
  if (isHTMLElement(rider)) writeStyle(rider, "translate", `${String(center)}px 0`);
  for (const { node: tick, box } of known.ticks) {
    const covered =
      box.left < center + half &&
      center - half < box.right &&
      box.top < known.bottom &&
      known.top < box.bottom;
    writeAttribute(tick, "data-covered", covered ? "" : null);
  }
}

/**
 * Writes each part's place and its stack's offset for a label, and the pill's width.
 *
 * @param node - The SlotLabel's element.
 * @param rolling - The window's rolling labels.
 * @param known - The measurement.
 * @param position - The slot's place in the window.
 * @returns The label's width.
 */
export function writeParts(
  node: HTMLElement,
  rolling: Rolling | null,
  known: MeasuredLabel,
  position: number
): number {
  const at = rolling?.at[position] ?? [];
  const widths = at.map((place, part) => known.widths[part]?.[place] ?? 0);
  const width = widths.reduce((sum, part) => sum + part, 0);
  let offset = -width / 2;
  node.querySelectorAll<HTMLElement>('[data-part="part"]').forEach((part, index) => {
    writeStyle(part, "translate", `${String(offset)}px 0`);
    offset += widths[index] ?? 0;
    const stack = part.firstElementChild;
    const count = rolling?.stacks[index]?.length ?? 1;
    if (isHTMLElement(stack))
      writeStyle(stack, "translate", `0 ${String((-100 * (at[index] ?? 0)) / count)}%`);
  });
  const pill = node.querySelector<HTMLElement>('[data-part="pill"]');
  if (pill !== null)
    writeStyle(pill, "clip-path", `inset(0 ${String((known.full - width) / 2)}px round 9999px)`);
  return width;
}

/**
 * Reads the widths, the pill's padding and box and the tick boxes once, for every paint until the
 * next layout, all in the layout pixels of the label's own box, whose left edge is the plot's.
 *
 * @param node - The SlotLabel's element.
 * @param rolling - The window's rolling labels, or null for a compact pill.
 * @returns The measurement, or null when the label draws at no size, as under `scale(0)`.
 */
export function measureLabel(node: HTMLElement, rolling: Rolling | null): MeasuredLabel | null {
  const origin = node.getBoundingClientRect();
  // The label's box starts at the plot's left edge and shares the plot's transform, so its scale
  // along x is the plot's. The scale along y comes from the pill, which spans one line.
  const pill =
    node.querySelector<HTMLElement>('[data-part="pill"]') ??
    node.querySelector<HTMLElement>('[data-part="part"]');
  const scale = { x: clientScale(node).x, y: pill === null ? 1 : clientScale(pill).y };
  // A box drawn at no size, as under `scale(0)`, says nothing about layout pixels, so nothing is kept
  // and a later paint measures again.
  if (!(scale.x > 0 && Number.isFinite(scale.x) && scale.y > 0 && Number.isFinite(scale.y))) return null;
  const parts = [...node.querySelectorAll('[data-part="part"]')];
  const widths = parts.map((part) =>
    [...part.querySelectorAll(STACK_VALUES)].map((item) => item.getBoundingClientRect().width / scale.x)
  );
  // The pill spans the widest label, which the paints clip to the active one.
  const full = Math.max(
    0,
    ...(rolling?.at ?? []).map((places) =>
      places.reduce((sum, place, part) => sum + (widths[part]?.[place] ?? 0), 0)
    )
  );
  writeStyle(node, "--_full", `${String(full)}px`);
  // The pill, or the one part that is the compact pill, pads the label on both sides.
  const box = pill?.getBoundingClientRect() ?? origin;
  const padding = pill === null ? 0 : Number.parseFloat(getComputedStyle(pill).paddingLeft) || 0;
  const local = (at: DOMRect): DOMRect =>
    new DOMRect(
      (at.left - origin.left) / scale.x,
      (at.top - origin.top) / scale.y,
      at.width / scale.x,
      at.height / scale.y
    );
  const frame = node.closest(partSelector("frame"));
  const ticks = [...(frame?.querySelectorAll(partSelector("x-tick")) ?? [])].flatMap((tick) => {
    const at = tick.getBoundingClientRect();
    return at.width === 0 ? [] : [{ node: tick, box: local(at) }];
  });
  const pillBox = local(box);
  return { widths, full, padding, top: pillBox.top, bottom: pillBox.bottom, ticks };
}
