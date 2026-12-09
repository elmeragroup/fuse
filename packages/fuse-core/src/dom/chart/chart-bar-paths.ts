/**
 * The writers of a Bar's path form above 100 slots: the grow its series scales by in the entrance,
 * the columns per paint step with their quality paths, missing ticks and emphasis boxes, and the
 * join an active overlay takes in either form. Both renderers' path forms draw through them.
 */
import { barAnchor } from "../../components/chart/chart-bar-draw";
import type { JoinLead, MarkValues } from "../../components/chart/chart-motion";
import { pathAnchor, routeIndex } from "../../components/chart/chart-paths";
import type { ChartPaths } from "../../components/chart/chart-paths";
import { floorSpanOf } from "../../components/chart/layout/floor-settle";
import type { FloorSpan } from "../../components/chart/layout/floor-settle";
import { floorAxisOf, frameRect, snapY, valueAt } from "../../components/chart/layout/plot-frame";
import type { PlotFrame, PlotRect, StackPlace } from "../../components/chart/layout/plot-frame";
import {
  COLUMN_STRIDE,
  columnBody,
  columnEnds,
  columnOverlay,
  columnsDrawing,
  emphasisSpan,
} from "./chart-bar-columns";
import type { ColumnEntry, ColumnPart, ColumnsDrawing, ColumnTopology } from "./chart-bar-columns";
import { partsCache, writeAttribute, writeAttributes } from "./chart-dom";
import { partSelector } from "./chart-part-marker";
import { topologyAt } from "./chart-path-draw";
import type { StackSeat } from "./chart-stack-floors";

/**
 * Scales the path form's marks from the zero line by the loop's number. The paths draw the latest
 * frame at once, so the zero line they grow from is that frame's, snapped as the paths snap it.
 *
 * @param node - The group the series' marks draw in.
 * @param look - The frame the series draws in.
 * @param values - The scale, one number.
 */
export function drawGrow(node: SVGGElement, look: { readonly frame: PlotFrame }, values: MarkValues): void {
  const [scale = 1] = values;
  const { frame } = look;
  const zero = snapY(frame.box, valueAt(frame, 0));
  writeAttribute(
    node,
    "transform",
    scale === 1
      ? null
      : `translate(0 ${String(zero)}) scale(1 ${String(scale)}) translate(0 ${String(-zero)})`
  );
}

/**
 * What the columns' writer reads besides the numbers: the frame, the topology and, for a stacked
 * series, its seat among the stack floors.
 */
export type ColumnsLook = {
  readonly frame: PlotFrame;
  readonly topology: ColumnTopology;
  /** The topology of the route a data update tweens, while it runs. */
  readonly moving: { current: ColumnTopology | null };
  readonly seat: StackSeat | null;
};

/** The parts a paint step's paths take, which a path's `data-part` names. */
export const STEP_PARTS: readonly ColumnPart[] = ["fill", "projected", "estimated"];

/** The attribute chart.css draws each quality path by: projected lighter, estimated dashed. */
export const PART_QUALITY = {
  fill: {},
  projected: { "data-projected": "" },
  estimated: { "data-quality": "estimated" },
} satisfies Record<ColumnPart, Record<string, string>>;

/** The columns' paths, each with what it draws, and the emphasis boxes, in order. */
const columnParts = partsCache((group) => ({
  paths: [...group.querySelectorAll(partSelector("bar-path"))].map((path) => ({
    path,
    // The missing ticks' path names no step part.
    part: STEP_PARTS.find((part) => part === path.getAttribute("data-part")),
    fill: Number(path.getAttribute("data-fill") ?? "-1"),
  })),
  boxes: [...group.querySelectorAll(partSelector("bar-emphasis"))],
}));

/**
 * Writes a drawing onto the columns' paths and emphasis boxes.
 *
 * @param group - The group the columns draw in.
 * @param drawing - The drawing.
 */
export function paintColumns(group: SVGGElement, drawing: ColumnsDrawing): void {
  const { paths, boxes } = columnParts(group);
  for (const { path, part, fill } of paths) {
    writeAttribute(path, "d", (part === undefined ? drawing.missing : drawing[part][fill]) ?? "");
  }
  boxes.forEach((rect, index) => {
    const box = drawing.emphasis[index];
    if (box !== undefined) writeAttributes(rect, box);
  });
}

/**
 * Draws the columns, their quality paths, the missing ticks and the emphasis boxes from the loop's
 * numbers.
 *
 * @param group - The group the columns draw in.
 * @param look - What the writer reads besides the numbers, or null before the series measures.
 * @param values - The loop's numbers.
 */
export function drawColumns(group: SVGGElement, look: ColumnsLook | null, values: MarkValues): void {
  if (look === null) return;
  const topology = topologyAt(look.moving.current, look.topology, values.length / COLUMN_STRIDE);
  const { seat } = look;
  // A copy that leaves with an old form draws its resting owners and records nothing.
  if (seat === null || group.closest("[data-outgoing]") !== null) {
    paintColumns(group, columnsDrawing(look.frame, topology, values));
    return;
  }
  // A stacked series records each drawn column's span, and the stack floors paint it with the
  // floors they settle. The loop draws a tween's frames into lists it reuses, so the paint keeps
  // its own copy.
  const own = [...values];
  const { frame } = look;
  const spans: FloorSpan[] = [];
  /** Each entry's column with no floor, which the batch's own paint reuses and then lets go. */
  let bodies: (PlotRect | undefined)[] | undefined = [];
  /** Each entry's span's position in `spans`, -1 for an entry with no column. */
  const spanAt = new Int32Array(topology.entries.length).fill(-1);
  /** Each column-less emphasis box's span, which reads the place of its series' spans under it. */
  const boxes: (FloorSpan | undefined)[] = [];
  topology.entries.forEach((entry, index) => {
    const ends = columnEnds(own, index, entry);
    if (entry.fill < 0) {
      if (!entry.emphasis) return;
      const box = frameRect(frame, emphasisSpan(frame, own, index), ends);
      boxes[index] = floorSpanOf(frame, box, seat.series, ends);
      return;
    }
    const plain = columnBody(frame, own, index, entry);
    if (bodies !== undefined) bodies[index] = plain;
    spanAt[index] = spans.length;
    spans.push(floorSpanOf(frame, plain, seat.series, ends));
  });
  seat.floors.draw(seat.mark, seat.stack, spans, floorAxisOf(frame), (kept) => {
    // A column takes its own span's place, and an emphasis box with no column of its own the place
    // of its series' spans under it, or its resting place where they draw none.
    const placeOf = (entry: ColumnEntry, index: number): StackPlace => {
      const at = spanAt[index] ?? -1;
      if (at !== -1) return kept[at] === 1 ? "outer" : "inner";
      const box = boxes[index];
      return (
        (box === undefined ? undefined : seat.floors.placeOver(seat.stack, box, floorAxisOf(frame))) ??
        entry.place
      );
    };
    paintColumns(group, columnsDrawing(frame, topology, own, placeOf, bodies));
    bodies = undefined;
  });
}

/**
 * How the active overlay joins the mark that draws its slot: the bar at the series and slot in the
 * element form, and the series' columns in the path form, whose route the paths record keeps.
 *
 * @param paths - The Root's path routes.
 * @param seriesIndex - The series ordinal.
 * @param slot - The active slot.
 * @param key - The slot's key in the commit, which the route names it by.
 * @param target - The overlay's geometry.
 * @param form - The Bar's form.
 * @returns The join, or undefined when the path form has no route through the slot.
 */
export function overlayJoin(
  paths: ChartPaths,
  seriesIndex: number,
  slot: number,
  key: string,
  target: readonly number[],
  form: "bars" | "path"
): { readonly leads: readonly JoinLead[] } | undefined {
  if (form === "bars") {
    const pick = (values: MarkValues) => values.map((value, index) => (index === 4 ? 0 : value));
    return { leads: [{ anchor: barAnchor(seriesIndex, slot), pick, size: target.length }] };
  }
  const route = paths.get(seriesIndex, "columns");
  const index = route === undefined ? undefined : routeIndex(route, key);
  if (route === undefined || index === undefined) return undefined;
  // The column's owner projects the overlay from the route's numbers, so it slides with the column.
  return {
    leads: [
      {
        anchor: pathAnchor(seriesIndex, "columns"),
        pick: (values: MarkValues) => columnOverlay(values, index, target[5] ?? 1),
        size: target.length,
      },
    ],
  };
}
