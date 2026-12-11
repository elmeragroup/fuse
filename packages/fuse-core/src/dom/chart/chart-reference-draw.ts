/**
 * How a cartesian reference draws from the loop's numbers: a line's coordinate and width, or a
 * band's two edges, each tweened unsnapped in the plot's pixels and snapped where it draws. Both
 * renderers place a reference through their motion loop and draw each frame here.
 */
import type { MarkValues } from "../../components/chart/chart-motion";
import type { ReferenceAxis } from "../../components/chart/chart-reference";
import {
  ruleAcross,
  slotAxisAt,
  slotShare,
  snapAcross,
  snapAcrossSpan,
  slotLineAt,
  snapAlong,
  snapSpan,
  valueShare,
  wholeWidth,
} from "../../components/chart/layout/plot-frame";
import type { PlotFrame } from "../../components/chart/layout/plot-frame";
import type { LabelSize } from "../../components/chart/layout/reference-labels";
import { partsCache, writeAttribute, writeAttributes, writeStyle } from "./chart-dom";
import { partSelector } from "./chart-part-marker";

/** What a reference's writer tells its layout's label registry each frame. */
export type ReferenceLabel = {
  /** Hands the registry the guide a value reference draws now, or null while it hides. */
  readonly move: (span: readonly [number, number] | null) => void;
  /** Tells the registry whether a slot reference's guide shows in the plot now. */
  readonly show: (shown: boolean) => void;
};

/** What a reference's writer reads besides its two numbers: the frame, its axis and its label. */
export type ReferenceLook = {
  readonly kind: "line" | "area";
  readonly frame: PlotFrame | null;
  readonly axis: ReferenceAxis;
  readonly label: ReferenceLabel;
};

/**
 * A label's own size, from its text: one line high, its cut-area inset 0.25rem below that.
 *
 * @param node - The label.
 * @returns Its size.
 */
export function labelSize(node: HTMLElement): LabelSize {
  const style = getComputedStyle(node);
  const height = Number.parseFloat(style.lineHeight) || Number.parseFloat(style.fontSize) * 1.2 || 0;
  const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  return { height, inset: 0.25 * rem + height };
}

/**
 * Whether a reference on an axis runs across the plot at an x, as a slot reference on a vertical
 * chart and a value reference on a horizontal one do, rather than at a y.
 */
function atX(frame: PlotFrame, axis: ReferenceAxis): boolean {
  return (frame.orientation === "vertical") === (axis === "slot");
}

/** The plot's length along the axis a reference's coordinate runs on, unsnapped. */
function plotLength(frame: PlotFrame, axis: ReferenceAxis): number {
  return atX(frame, axis) ? frame.box.width : frame.box.height;
}

/**
 * The pixel coordinate of a share of the plot. A value share runs from the domain maximum, the
 * top or the right edge, and a slot share from the first slot, the left or the top edge, across
 * the run the slot bands take, so a slot reference keeps to its slot's band.
 *
 * @param frame - The plot's frame.
 * @param axis - The axis the share runs on.
 * @param at - The share, in percent.
 * @returns The coordinate, unsnapped.
 */
export function plotCoordinate(frame: PlotFrame, axis: ReferenceAxis, at: number): number {
  if (axis === "slot") return slotAxisAt(frame, at / 100);
  const length = plotLength(frame, axis);
  const share = (at / 100) * length;
  return frame.orientation === "horizontal" ? length - share : share;
}

/**
 * Snaps a reference's tweened coordinate where it draws, as a bar's edge or a slot's center snaps,
 * so a guide at a bar's value meets the bar's edge. The loop tweens the unsnapped coordinate, so
 * whether a guide lies inside the plot never rests on a snap.
 */
function drawnPixel(frame: PlotFrame, axis: ReferenceAxis, at: number): number {
  return axis === "value" ? snapAcross(frame, at) : snapAlong(frame, at);
}

/**
 * Where a reference's coordinate may lie and still show: the plot along the value axis, and along
 * the slot axis the run the slot bands take, so a slot outside the window stays out of the plot's
 * leftover pixels at either end.
 */
function axisBounds(frame: PlotFrame, axis: ReferenceAxis): readonly [number, number] {
  return axis === "slot" ? [slotAxisAt(frame, 0), slotAxisAt(frame, 1)] : [0, plotLength(frame, axis)];
}

/** The share of the plot a drawn coordinate stands for. */
function referenceShare(frame: PlotFrame, axis: ReferenceAxis, at: number): number {
  return axis === "value" ? valueShare(frame, at) : slotShare(frame, at);
}

/**
 * A rule at a drawn coordinate, across the plot's whole length: a hairline on the value axis, and as
 * wide as the slot's line on the slot axis, its near edge at the coordinate.
 *
 * @param frame - The plot's frame.
 * @param axis - The axis the rule's coordinate runs on.
 * @param at - The drawn coordinate.
 * @param width - The rule's width in whole device pixels.
 * @returns The `line` element's endpoints.
 */
export function lineAttributes(frame: PlotFrame, axis: ReferenceAxis, at: number, width: number) {
  if (axis === "value") return ruleAcross(frame.box, atX(frame, axis) ? "vertical" : "horizontal", at);
  const center = snapAlong(frame, at) + width / 2;
  return frame.orientation === "vertical"
    ? { x1: center, y1: 0, x2: center, y2: frame.box.height }
    : { x1: 0, y1: center, x2: frame.box.width, y2: center };
}

/**
 * What a reference draws now: whether it lies outside the plot, whether a value band runs past the
 * plot's maximum, and the span it draws, snapped. Every decision comes from the tweened, unsnapped
 * numbers against the unsnapped plot, before the pixel floor and the plot's snapped edges apply, so
 * no snap shows a reference past the plot or hides one inside it. The writer, the data attributes
 * and the label registry read nothing else.
 */
export type ReferenceDrawn = {
  readonly outside: boolean;
  readonly clipped: boolean;
  /** The drawn span across the axis the reference runs on, its one coordinate twice for a line. */
  readonly span: readonly [number, number];
  /**
   * The guide its label follows, null while it hides: its edges snapped but not clipped, so a band
   * cut at the plot's top keeps the cut edge its label slides in from.
   */
  readonly guide: readonly [number, number] | null;
};

/**
 * A line's drawn state at a tweened, unsnapped coordinate: a value, or a slot's center, which lies
 * outside the plot for a slot outside the window. A slot line inside the plot draws inside its
 * slot's band, as `slotLineAt` draws it, and its span starts where the rule does.
 *
 * @param frame - The plot's frame.
 * @param axis - The axis the coordinate runs on.
 * @param at - The coordinate, unsnapped.
 * @param width - The rule's width in whole device pixels.
 * @returns What the line draws.
 */
export function lineDrawn(frame: PlotFrame, axis: ReferenceAxis, at: number, width: number): ReferenceDrawn {
  const [low, high] = axisBounds(frame, axis);
  const outside = at < low || at > high;
  const start = axis === "slot" && !outside ? slotLineAt(frame, at, width)[0] : drawnPixel(frame, axis, at);
  const span = [start, start] as const;
  return { outside, clipped: false, span, guide: outside ? null : span };
}

/**
 * A band's drawn state between two tweened coordinates.
 *
 * @param frame - The plot's frame.
 * @param axis - The axis the coordinates run on.
 * @param start - One edge, unsnapped.
 * @param end - The other edge, unsnapped.
 * @returns What the band draws.
 */
export function bandDrawn(frame: PlotFrame, axis: ReferenceAxis, start: number, end: number): ReferenceDrawn {
  // A band shows while it overlaps the run its axis takes, and draws clipped to the plot, so a band
  // tweening between two slot grids moves smoothly at either end.
  const [first, last] = axisBounds(frame, axis);
  const low = Math.max(Math.min(start, end), 0);
  const high = Math.min(Math.max(start, end), plotLength(frame, axis));
  const outside = Math.max(low, first) >= Math.min(high, last);
  const clipped = axis === "value" && referenceShare(frame, axis, start) < 0;
  if (outside) {
    const at = drawnPixel(frame, axis, low);
    return { outside, clipped, span: [at, at], guide: null };
  }
  // A band inside the plot keeps a device pixel, as the slots' own bars do, among the plot's pixels.
  const span = axis === "slot" ? snapSpan(frame, low, high) : snapAcrossSpan(frame, low, high);
  const near = drawnPixel(frame, axis, Math.min(start, end));
  const far = drawnPixel(frame, axis, Math.max(start, end));
  return { outside, clipped, span, guide: [near, far] };
}

/**
 * The rectangle of a band's drawn span, across the plot's whole length.
 *
 * @param frame - The plot's frame.
 * @param axis - The axis the span runs on.
 * @param span - The drawn span.
 * @returns The `rect` element's box.
 */
export function bandAttributes(
  frame: PlotFrame,
  axis: ReferenceAxis,
  [start, stop]: readonly [number, number]
) {
  const { box } = frame;
  return atX(frame, axis)
    ? { x: start, width: stop - start, y: 0, height: box.height }
    : { x: 0, width: box.width, y: start, height: stop - start };
}

/** Sets or removes a boolean data attribute. */
function toggle(node: Element, name: string, on: boolean): void {
  writeAttribute(node, name, on ? "" : null);
}

/** A reference's rule or band, found once per commit of its mark. */
const referencePart = partsCache((node) =>
  node.querySelector(`${partSelector("reference-rule")}, ${partSelector("reference-band")}`)
);

/** Draws a line from the loop's numbers, its coordinate and its width. */
function drawLine(node: HTMLElement, look: ReferenceLook, values: MarkValues): void {
  const { frame, axis, label } = look;
  if (frame === null) return;
  const [pixel = 0, tweened = 1] = values;
  // The rule's width in whole device pixels, which its stroke and its label's centering read.
  const width = wholeWidth(frame.box, tweened);
  const state = lineDrawn(frame, axis, pixel, width);
  const share = referenceShare(frame, axis, state.span[0]);
  writeStyle(node, "--chart-at", `${String(share)}%`);
  writeStyle(node, "--chart-x", String(share / 100));
  // The line hides, label and all, while it lies outside the plot, and its label leaves the stack.
  toggle(node, "data-outside", state.outside);
  label.move(state.guide);
  label.show(!state.outside);
  writeStyle(node, "--_rule-width", `${String(width)}px`);
  writeAttributes(referencePart(node), lineAttributes(frame, axis, state.span[0], width));
}

/** Draws a band from the loop's numbers, its two edges. */
function drawArea(node: HTMLElement, look: ReferenceLook, values: MarkValues): void {
  const { frame, axis, label } = look;
  if (frame === null) return;
  const [start = 0, end = 0] = values;
  // The band, its shares, its visibility, its clipping and its label all follow its drawn state.
  const state = bandDrawn(frame, axis, start, end);
  const [low, high] = state.span;
  const clamp = (share: number): number => Math.min(Math.max(share, 0), 100);
  // A value band's shares run from the edge at its `from` value to the one at its `to`.
  const [fromEdge, toEdge] = start <= end ? [low, high] : [high, low];
  const shownStart = axis === "slot" ? slotShare(frame, low) : clamp(referenceShare(frame, axis, fromEdge));
  const shownEnd = axis === "slot" ? slotShare(frame, high) : clamp(referenceShare(frame, axis, toEdge));
  writeStyle(node, "--chart-from", `${String(shownStart)}%`);
  writeStyle(node, "--chart-to", `${String(shownEnd)}%`);
  writeStyle(node, "--chart-x", String(shownStart / 100));
  toggle(node, "data-outside", state.outside);
  toggle(node, "data-clipped", state.clipped);
  label.move(state.guide);
  label.show(!state.outside);
  writeAttributes(referencePart(node), bandAttributes(frame, axis, state.span));
}

/**
 * Draws a reference from the loop's numbers, as its kind draws it: its rule or band, its CSS shares,
 * whether it lies outside the plot, and its label's guide.
 *
 * @param node - The reference's wrapper.
 * @param look - What the writer reads besides the numbers.
 * @param values - A line's coordinate and width, or a band's two edges.
 */
export function drawReference(node: HTMLElement, look: ReferenceLook, values: MarkValues): void {
  if (look.kind === "line") drawLine(node, look, values);
  else drawArea(node, look, values);
}
