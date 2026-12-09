// Each Line's path, as `DrawPlot` places it.

import type { ChartUpdate } from "@elmeragroup/fuse-core/components/chart/chart-commit";
import type { MarkValues, ValueAxis } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import { commitOf } from "@elmeragroup/fuse-core/components/chart/chart-motion-mark";
import type { DrawnCommit, PlacedMark } from "@elmeragroup/fuse-core/components/chart/chart-motion-mark";
import { introFor } from "@elmeragroup/fuse-core/components/chart/chart-store";
import { LINE_STRIDE, linePaths } from "@elmeragroup/fuse-core/components/chart/layout/line-path";
import type { PathTopology } from "@elmeragroup/fuse-core/components/chart/layout/line-path";
import { writeAttribute } from "@elmeragroup/fuse-core/dom/chart/chart-dom";
import {
  pathAxes,
  placeOf,
  placePath,
  seriesPathKind,
  slotStep,
  topologyAt,
  writePath,
} from "@elmeragroup/fuse-core/dom/chart/chart-path-draw";
import type { PathLook, PathMemory } from "@elmeragroup/fuse-core/dom/chart/chart-path-draw";
import { isSVGElementNamed } from "@elmeragroup/fuse-core/dom/dom-node";

import type { DrawContext } from "./chart-draw-context";
import { seriesElement } from "./chart-draw-context";
import { LINE_MARK, MARK } from "./chart-marks";
import { ChartCoreMessage } from "./chart-model";
import { markId } from "./chart-parts";
import { frameOf, linePlace, plotOf, restingPath } from "./chart-place";
import type { LinePlace } from "./chart-place";

/** What one Line keeps between commits, as React Fuse's `usePathMark` keeps it in refs. */
type LineMemory = {
  readonly path: { current: PathMemory | null };
  readonly lastLook: { current: PathLook | null };
  /** The topology of the route a data update tweens, shared by every look the Line draws in. */
  readonly moving: { current: PathTopology | null };
  /** The look for each placement, so one placement draws in one look. */
  readonly looks: WeakMap<LinePlace, PathLook>;
  seriesIndex: number;
};

/** Draws a line's frame from the loop's numbers: its path, and the dashed twin over its spans. */
const drawLine = (group: SVGGElement, look: PathLook, values: MarkValues): void => {
  const topology = topologyAt(look.moving.current, look.topology, values.length / LINE_STRIDE);
  const { line, dashed } = linePaths(values, topology, placeOf(look));
  writePath(group, look, line, dashed, "replace");
};

/** The width a Line strokes its solid path in, which a consumer's `--chart-stroke` or the look sets. */
const readStroke = (element: Element): number | null => {
  const solid = element.querySelector('[data-part="solid"]');
  return solid === null ? null : Number.parseFloat(getComputedStyle(solid).strokeWidth) || 0;
};

/**
 * Creates the Lines' drawer.
 *
 * @param context - The frame's runtime.
 * @returns The drawer.
 */
export const createLineDrawer = (context: DrawContext) => {
  const { figure, motion, paths, send, state, ownerToken, memory, writer, intros } = context;
  const lines = new Map<string, LineMemory>();
  /**
   * Places each Line's path for the commit, as React Fuse's `usePathMark` does: a data update
   * tweens its route or crossfades it, and every other commit places its rest. Each Line's
   * stroke width is read first, as React Fuse reads it in the plot's probe phase.
   */
  const placeLines = (update: ChartUpdate, placed: Set<string>) => {
    const { derived, parts, plots, strokes, chart } = state();
    for (const line of parts.lines) {
      const frame = frameOf(derived, plots, line.owner);
      const element = seriesElement(figure, "line", line.owner, line.key);
      if (frame === null || element === null) continue;
      const stroke = JSON.stringify([line.owner, line.key]);
      const guess = element.getAttribute("data-variant") === "quiet" ? 1 : 2;
      const width = readStroke(element) ?? strokes[stroke] ?? guess;
      if ((strokes[stroke] ?? guess) !== width)
        send(ChartCoreMessage.MeasuredStroke({ line: stroke, width }));
      const place = linePlace(derived, frame, line, width, chart);
      if (place === null) continue;
      const id = markId("line", line.owner, line.key);
      placed.add(id);
      const mark = memory(id);
      // The view drew the rest of this placement, so the next write must not be skipped.
      mark.node = null;
      const kept = lines.get(id);
      const own: LineMemory = kept ?? {
        path: { current: null },
        lastLook: { current: null },
        moving: { current: null },
        looks: new WeakMap<LinePlace, PathLook>(),
        seriesIndex: place.series.seriesIndex,
      };
      lines.set(id, own);
      own.seriesIndex = place.series.seriesIndex;
      const look = own.looks.get(place) ?? { ...place.look, moving: own.moving };
      own.looks.set(place, look);
      const next: DrawnCommit = {
        update,
        plot: plotOf(plots, line.owner),
        frame,
        space: frame.orientation,
      };
      const asked = commitOf(mark.drawn, next);
      mark.drawn = next;
      const resolve = () => {
        const found = seriesElement(figure, "line", line.owner, line.key)?.querySelector(
          `[${MARK}="${LINE_MARK}"]`
        );
        return isSVGElementNamed(found, "g") ? found : null;
      };
      const write = writer(
        id,
        resolve,
        (shown: SVGElement, drawnLook: PathLook, values) => {
          if (isSVGElementNamed(shown, "g")) drawLine(shown, drawnLook, values);
        },
        () => look
      );
      const axes = pathAxes(frame.orientation, LINE_STRIDE);
      const owner = ownerToken(line.owner);
      const placedMark: PlacedMark<SVGGElement, ValueAxis[]> = {
        node: resolve,
        drawn: () => motion.drawn(id),
        place: (target, placement, anchor) => {
          motion.place(
            id,
            target,
            write,
            placement,
            anchor === undefined ? { axes, owner } : { axes, anchor, owner }
          );
        },
      };
      if (!intros.has(id)) {
        const intro = introFor(state().phase, update.kind, true);
        intros.set(id, intro);
        writeAttribute(element, "data-intro", intro ?? null);
      }
      placePath(asked, {
        mark: placedMark,
        motion,
        paths,
        seriesIndex: place.series.seriesIndex,
        drawn: "line",
        kind: seriesPathKind(LINE_STRIDE, slotStep(frame)),
        look,
        path: restingPath(derived, place.series, frame, update.keys),
        topology: place.topology,
        rest: place.rest,
        memory: own.path,
        lastLook: own.lastLook,
        outgoing: element.querySelector('[data-part="outgoing"]'),
        draw: drawLine,
      });
    }
  };

  return {
    place: placeLines,
    /** Forgets the path a Line kept, once its mark is forgotten. */
    forget: (id: string) => {
      const line = lines.get(id);
      if (line === undefined) return;
      paths.delete(line.seriesIndex, "line", line.path);
      lines.delete(id);
    },
  };
};
