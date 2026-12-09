import type { SideFills } from "../../components/chart/chart-bar-draw";
import { tickEnds } from "../../components/chart/chart-bar-draw";
/**
 * The DOM writers of a Bar's element form: each draws one bar, the active overlay or a missing
 * tick from the numbers the motion loop hands it, so a renderer's mark and its motion share one
 * drawing. React Fuse's bar marks and Effect Fuse's frame mount both call them.
 */
import type { MarkValues } from "../../components/chart/chart-motion";
import type { ChartBarVariant } from "../../components/chart/chart-types";
import {
  geometryOf,
  geometryRect,
  hangs,
  plainRect,
  rectsPath,
} from "../../components/chart/layout/bar-geometry";
import type { BarGeometry } from "../../components/chart/layout/bar-geometry";
import { boxPoints, drawnBar } from "../../components/chart/layout/bar-shapes";
import { floorSpanOf } from "../../components/chart/layout/floor-settle";
import { floorAxisOf } from "../../components/chart/layout/plot-frame";
import type { PlotFrame, PlotRect, StackPlace } from "../../components/chart/layout/plot-frame";
import { isSVGElement } from "../dom-node";
import { partsCache, writeAttribute, writeAttributes, writeStyle } from "./chart-dom";
import { partSelector } from "./chart-part-marker";
import type { StackFloors, StackSeat } from "./chart-stack-floors";

/**
 * Marks a drawn bar's body, or the active overlay, with what its drawn geometry says now: the side
 * its tip lies on, which turns its far end over, and its top weight, which scales its rounded end.
 */
function writeSide(body: SVGElement | null, negative: boolean, top: number): void {
  if (body === null) return;
  writeAttribute(body, "data-negative", negative ? "" : null);
  writeStyle(body, "--_top", String(top));
}

/** A bar's top weight, from its drawn geometry, between 0 and 1. */
export function topWeight(geometry: MarkValues): number {
  return Math.min(1, Math.max(0, geometry[5] ?? 0));
}

/** Writes a rectangle onto a polygon's points, as a bar's JSX writes them. */
function writeBox(node: Element, rect: PlotRect): void {
  writeAttribute(node, "points", boxPoints(rect));
}

/**
 * What a bar's writer reads besides the numbers: the frame, the look, the fills by side, and for a
 * stacked bar its seat among the stack floors, which decide in each frame whether it owns its
 * side's pixel floor. A loose bar always owns its own.
 */
export type BarWriterLook = {
  readonly frame: PlotFrame;
  readonly variant: ChartBarVariant;
  readonly fills: SideFills;
  readonly seat: StackSeat | null;
};

/** The elements a bar draws into: its body, and the details of a look that adds parts. */
type BarElements = { readonly body: Element | null; readonly details: readonly Element[] };

/**
 * A bar's elements, found once per commit of its mark. A plain bar is its polygon alone, whatever
 * it holds, such as a title. A look with details renders a group, whose body and details carry
 * their part markers.
 */
const barElements = partsCache((node): BarElements =>
  node.tagName === "polygon"
    ? { body: node, details: [] }
    : {
        body: node.querySelector(`:scope > ${partSelector("bar")}`),
        details: [...node.querySelectorAll(`:scope > ${partSelector("bar-detail")}`)],
      }
);

/**
 * Draws one bar from the loop's numbers. Every shape it draws comes from the numbers: its rectangle,
 * seam, side, rounded end, cap and blocks track, and which side's fill it takes. A stacked bar
 * records its segment with the stack floors, which paint it with the place they decide.
 */
export function drawBar(node: SVGElement, look: BarWriterLook, values: MarkValues): void {
  const { frame, seat } = look;
  // The geometry is a copy of the numbers, which the loop draws a tween's frames into and reuses.
  const geometry = geometryOf(values);
  // The bar's span: the device pixel columns it covers along the slot axis, a coarse bar's whole
  // run among them, and the pixels it covers along the value axis with no floor.
  const plain = plainRect(frame, geometry);
  if (seat === null) {
    paintBar(node, look, geometry, "outer", plain);
    return;
  }
  const [, , base, tip] = geometry;
  seat.floors.draw(
    seat.mark,
    seat.stack,
    [floorSpanOf(frame, plain, seat.series, [base, tip])],
    floorAxisOf(frame),
    (kept) => paintBar(node, look, geometry, kept[0] === 1 ? "outer" : "inner", plain)
  );
}

/** Paints one bar from its geometry and plain rectangle, owning its stack side's pixel floor or not. */
function paintBar(
  node: SVGElement,
  look: BarWriterLook,
  geometry: BarGeometry,
  place: StackPlace,
  plain: PlotRect
): void {
  const { frame, variant, fills } = look;
  const negative = hangs(frame, geometry);
  const top = topWeight(geometry);
  const drawn = drawnBar(frame, variant, geometryRect(frame, geometry, place, plain), {
    negative,
    top,
    place,
  });
  const { body, details } = barElements(node);
  if (isSVGElement(body)) {
    writeBox(body, drawn.body);
    writeSide(body, negative, top);
  }
  for (const detail of details) {
    const part = detail.getAttribute("data-part");
    if (part === "top" || part === "side") writeAttribute(detail, "points", drawn[part] ?? "");
    else if (part === "track" || part === "blocks") writeAttribute(detail, "d", rectsPath(drawn[part] ?? []));
    else if (part === "cap" && drawn.cap !== undefined) writeBox(detail, drawn.cap);
    if (part === "track" && isSVGElement(detail)) writeStyle(detail, "--_top", String(top));
  }
  writeStyle(node, "--_fill", (negative ? fills.negative : fills.positive) ?? null);
}

/**
 * What the overlay's writer reads: the frame, the active reading's fills and resting place, which
 * each paint sets, and on a stack where its series reads the stack floors. The overlay draws after
 * the marks it joins in every frame, so it takes the floor owner they decided, and the stack floors
 * redraw it where it rests when that owner changes.
 */
export type OverlayLook = {
  readonly frame: PlotFrame;
  readonly fills: { readonly current: SideFills };
  /** The active reading's place at rest, where its series draws no span under the overlay. */
  readonly rest: { readonly current: StackPlace };
  readonly seat: { readonly floors: StackFloors; readonly stack: string; readonly series: string } | null;
};

/** Draws the active overlay from the loop's numbers, as `drawBar` draws a bar, with no seam. */
export function drawOverlay(overlay: SVGPolygonElement, look: OverlayLook, values: MarkValues): void {
  const { frame, seat } = look;
  const fills = look.fills.current;
  const geometry = geometryOf(values);
  const negative = hangs(frame, geometry);
  const plain = plainRect(frame, geometry);
  // On a stack the overlay takes the place of its series' spans under the device pixel columns it
  // covers, on the side of zero its drawn tip lies in this frame, whether a bar, a path column or
  // a decimated bucket's column draws them.
  const [, , base, tip] = geometry;
  const place =
    seat === null
      ? "outer"
      : (seat.floors.placeOver(
          seat.stack,
          floorSpanOf(frame, plain, seat.series, [base, tip]),
          floorAxisOf(frame)
        ) ?? look.rest.current);
  writeBox(overlay, geometryRect(frame, geometry, place, plain));
  writeSide(overlay, negative, topWeight(geometry));
  writeStyle(overlay, "--_fill", (negative ? fills.negative : fills.positive) ?? null);
}

/** Draws a missing tick from the loop's numbers: its span along the slot axis and its zero line. */
export function drawTick(
  line: SVGLineElement,
  look: { readonly frame: PlotFrame },
  values: MarkValues
): void {
  const [start = 0, end = 0, base = 0] = values;
  writeAttributes(line, tickEnds(look.frame, [start, end], base));
}
