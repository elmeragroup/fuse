/**
 * The writers of a series' point marks, Dots, the active dot and a Marker, and how each keeps its
 * last drawing for a crossfade. Both renderers draw through them.
 */
import { pointCenter } from "../../components/chart/chart-attached";
import type { MarkValues } from "../../components/chart/chart-motion";
import type { PlotFrame } from "../../components/chart/layout/plot-frame";
import { isElement, isSVGElement } from "../dom-node";
import type { AttachedCopy } from "./chart-attach";
import { partsCache, writeAttribute, writeStyle } from "./chart-dom";
import { partSelector } from "./chart-part-marker";

/** The radius of each dot look, in CSS pixels, so a dot reads 8 px across or more. */
export const DOT_RADIUS = { default: 4, ring: 4, halo: 5, ping: 4 } as const;

/** What a point mark's writer reads: the frame it draws in, or null before Root measures it. */
export type PointLook = { readonly frame: PlotFrame | null };

/**
 * Writes each dot's center from the loop's numbers, a place and a value per point, in order. A point
 * may draw more than one circle, as a ping ring and its dot do, which share its numbers.
 */
export function writeCenters(
  dots: Iterable<Element>,
  frame: PlotFrame,
  values: MarkValues,
  perPoint = 1
): void {
  let index = 0;
  for (const dot of dots) {
    const point = Math.floor(index / perPoint);
    const { cx, cy } = pointCenter(frame, values[point * 2] ?? 0, values[point * 2 + 1] ?? 0);
    writeAttribute(dot, "cx", cx);
    writeAttribute(dot, "cy", cy);
    index += 1;
  }
}

/** Draws a series' dots from the loop's numbers. */
export function drawDots(group: SVGGElement, look: PointLook, values: MarkValues): void {
  const { frame } = look;
  if (frame !== null) writeCenters(group.children, frame, values);
}

/** The inline paint each kept dot wore, in order, for a series painted by its values. */
export const keptPaints = new WeakMap<Element, readonly string[]>();

/** The paint a dot names inline, or "" for one that takes its layer's. */
export function inlinePaint(dot: Element): string {
  return isSVGElement(dot) ? dot.style.getPropertyValue("--chart-series-paint") : "";
}

/**
 * How Dots keep their last drawing: the group and one dot of it as a template, so a commit copies
 * two elements and not every dot. Where a scale or a threshold paints the dots by value, it keeps
 * each dot's own paint too, a string per dot, and only there does a commit read every dot. A
 * crossfade then builds the old dots from the template, one per point the loop drew last, each in
 * the paint its dot wore.
 */
export const DOTS_COPY: AttachedCopy = {
  keep: (live) => {
    const kept = live.cloneNode(false);
    const template = live.firstElementChild?.cloneNode(false);
    if (!isElement(kept)) return live;
    if (isElement(template)) {
      // An old dot fades out, so its copy drops `data-intro` to skip a fade-in, and its inline style.
      template.removeAttribute("data-intro");
      template.removeAttribute("style");
      kept.append(template);
    }
    // Dots draw only on readings, and a scale or a threshold paints every reading a step of its
    // own, so either every dot has an inline paint or none does, and the first dot tells which.
    if (live.firstElementChild === null || inlinePaint(live.firstElementChild) === "") return kept;
    keptPaints.set(kept, [...live.children].map(inlinePaint));
    return kept;
  },
  outgoing: (kept, before) => {
    const template = kept.firstElementChild;
    const copy = kept.cloneNode(false);
    if (template === null || !isElement(copy)) return null;
    const paints = keptPaints.get(kept);
    for (let point = 0; point < before.length / 2; point += 1) {
      const dot = template.cloneNode(false);
      const paint = paints?.[point] ?? "";
      if (paint !== "" && isSVGElement(dot)) dot.style.setProperty("--chart-series-paint", paint);
      copy.append(dot);
    }
    return copy;
  },
};

/** The active dot's circles, its ping ring first if any, found once per commit of its mark. */
export const activeDots = partsCache((svg) => [...svg.querySelectorAll(`:scope > ${partSelector("dot")}`)]);

/**
 * How an active dot keeps its last drawing: a deep copy at each commit, whose circles take the live
 * circles' paint at each step, so a crossfade fades out the paint of the reading the dot last
 * showed, not the one it showed at the last commit.
 */
export const ACTIVE_DOT_COPY: AttachedCopy = {
  sync: (kept, live) => {
    // The kept copy is a fresh deep copy at each commit and is never committed itself, so its
    // circles, which never change, are found once.
    const copies = activeDots(kept);
    activeDots(live).forEach((dot, index) => {
      const copy = copies[index];
      const paint = inlinePaint(dot);
      if (isSVGElement(copy)) writeStyle(copy, "--chart-series-paint", paint === "" ? null : paint);
    });
  },
};

/** Draws the active dot at the loop's numbers, its place and its value, with its ping ring if any. */
export function drawActiveDot(svg: SVGSVGElement, look: PointLook, values: MarkValues): void {
  const { frame } = look;
  if (frame === null) return;
  const dots = activeDots(svg);
  writeCenters(dots, frame, values, dots.length);
}

/** A Marker's dots and its pills' anchors, found once per commit of its mark. */
export const markerParts = partsCache((box) => ({
  dots: [...box.querySelectorAll(`:scope > svg > ${partSelector("dot")}`)],
  anchors: [...box.querySelectorAll<HTMLElement>(":scope > [data-part=anchor]")],
}));

/** Draws a Marker's dots and its pills' anchors from the loop's numbers, a place and a value per slot. */
export function drawMarker(box: HTMLDivElement, look: PointLook, values: MarkValues): void {
  const { frame } = look;
  if (frame === null) return;
  const { dots, anchors } = markerParts(box);
  writeCenters(dots, frame, values, dots.length / Math.max(1, values.length / 2));
  anchors.forEach((anchor, index) => {
    const { cx, cy } = pointCenter(frame, values[index * 2] ?? 0, values[index * 2 + 1] ?? 0);
    writeStyle(anchor, "--chart-marker-x", `${String(cx)}px`);
    writeStyle(anchor, "--chart-marker-y", `${String(cy)}px`);
  });
}
