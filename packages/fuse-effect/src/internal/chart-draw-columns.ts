// Each path-form Bar's columns and grow, as `DrawPlot` places them: React Fuse's `SeriesPaths`.
import type { ChartUpdate } from "@elmeragroup/fuse-core/components/chart/chart-commit";
import type { ValueAxis } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import { commitOf, placementOf } from "@elmeragroup/fuse-core/components/chart/chart-motion-mark";
import type { DrawnCommit, PlacedMark } from "@elmeragroup/fuse-core/components/chart/chart-motion-mark";
import { barForm } from "@elmeragroup/fuse-core/components/chart/layout/bar-geometry";
import { valueAt } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { COLUMN_AXES, columnKind } from "@elmeragroup/fuse-core/dom/chart/chart-bar-columns";
import type { ColumnTopology } from "@elmeragroup/fuse-core/dom/chart/chart-bar-columns";
import { drawColumns, drawGrow } from "@elmeragroup/fuse-core/dom/chart/chart-bar-paths";
import type { ColumnsLook } from "@elmeragroup/fuse-core/dom/chart/chart-bar-paths";
import { placePath } from "@elmeragroup/fuse-core/dom/chart/chart-path-draw";
import type { PathMemory } from "@elmeragroup/fuse-core/dom/chart/chart-path-draw";
import { stackFloorsOf } from "@elmeragroup/fuse-core/dom/chart/chart-stack-floors";
import { isSVGElementNamed } from "@elmeragroup/fuse-core/dom/dom-node";

import type { DrawContext, MarkDrawer } from "./chart-draw-context";
import { seriesElement } from "./chart-draw-context";
import { MARK } from "./chart-marks";
import { COLUMNS_MARK } from "./chart-marks-columns";
import { markId } from "./chart-parts";
import { columnsPlace, frameOf, plotOf } from "./chart-place";
import type { ColumnsPlace } from "./chart-place";

/** What one path-form Bar keeps between commits, as React Fuse's `usePathMark` keeps it in refs. */
type ColumnsMemory = {
  readonly path: { current: PathMemory<ColumnTopology> | null };
  readonly lastLook: { current: ColumnsLook | null };
  /** The topology of the route a data update tweens. */
  readonly moving: { current: ColumnTopology | null };
  /** The look for each placement, so one placement draws in one look. */
  readonly looks: WeakMap<ColumnsPlace, ColumnsLook>;
  seriesIndex: number;
};

/**
 * Creates the path-form Bars' drawer.
 *
 * @param context - The frame's runtime.
 * @returns The drawer.
 */
export const createColumnsDrawer = (context: DrawContext): MarkDrawer => {
  const { figure, motion, paths, state, ownerToken, memory, writer } = context;
  const kept = new Map<string, ColumnsMemory>();

  const place = (update: ChartUpdate, placed: Set<string>) => {
    const { derived, parts, plots, chart, phase, reduced } = state();
    if (barForm(derived.model, derived.orientation) !== "path") return;
    const entering = derived.intro !== "none" && !reduced && phase === "waiting";
    for (const bar of parts.bars) {
      const frame = frameOf(derived, plots, bar.owner);
      const element = seriesElement(figure, "bar", bar.owner, bar.key);
      if (frame === null || element === null) continue;
      const columns = columnsPlace(derived, frame, bar, chart, update.keys);
      if (columns === null) continue;
      const { series } = columns;
      const id = markId("columns", bar.owner, bar.key);
      const growId = markId("grow", bar.owner, bar.key);
      placed.add(id);
      placed.add(growId);
      const resolve = () => {
        const found = seriesElement(figure, "bar", bar.owner, bar.key)?.querySelector(
          `[${MARK}="${COLUMNS_MARK}"]`
        );
        return isSVGElementNamed(found, "g") ? found : null;
      };
      const next: DrawnCommit = { update, plot: plotOf(plots, bar.owner), frame, space: frame.orientation };
      const owner = ownerToken(bar.owner);

      // The whole series grows from the zero line, once. Every commit in Root's waiting entrance keeps
      // it flat, to grow once the entrance plays. After that a data update or a new layout ends it at
      // full scale, so the columns' own tween takes over, and a resize keeps its scale and redraws it
      // about the columns' new zero line.
      const grow = memory(growId);
      const growAsked = commitOf(grow.drawn, next);
      grow.drawn = next;
      const growLook = { frame };
      motion.place(
        growId,
        [1],
        writer(
          growId,
          resolve,
          (shown: SVGElement, look: typeof growLook, values) => {
            if (isSVGElementNamed(shown, "g")) drawGrow(shown, look, values);
          },
          () => growLook
        ),
        entering
          ? { kind: "enter", from: [0], delay: 0 }
          : growAsked.kind === "move"
            ? { kind: "snap" }
            : placementOf(growAsked),
        { axes: ["size"], owner }
      );

      const mark = memory(id);
      // The view drew the rest of this placement, so the next write must not be skipped.
      mark.node = null;
      if (series.stack !== undefined && mark.seat === null)
        mark.seat = { floors: stackFloorsOf(motion), mark: id, stack: series.stack, series: series.key };
      const own: ColumnsMemory = kept.get(id) ?? {
        path: { current: null },
        lastLook: { current: null },
        moving: { current: null },
        looks: new WeakMap<ColumnsPlace, ColumnsLook>(),
        seriesIndex: series.seriesIndex,
      };
      kept.set(id, own);
      own.seriesIndex = series.seriesIndex;
      const look = own.looks.get(columns) ?? {
        frame,
        topology: columns.columns.topology,
        moving: own.moving,
        seat: mark.seat,
      };
      own.looks.set(columns, look);
      const asked = commitOf(mark.drawn, next);
      mark.drawn = next;
      const write = writer(
        id,
        resolve,
        (shown: SVGElement, drawnLook: ColumnsLook, values) => {
          if (isSVGElementNamed(shown, "g")) drawColumns(shown, drawnLook, values);
        },
        () => look
      );
      const placedMark: PlacedMark<SVGGElement, ValueAxis[]> = {
        node: resolve,
        drawn: () => motion.drawn(id),
        place: (target, placement, anchor) => {
          motion.place(
            id,
            target,
            write,
            placement,
            anchor === undefined ? { axes: COLUMN_AXES, owner } : { axes: COLUMN_AXES, anchor, owner }
          );
        },
      };
      placePath(asked, {
        mark: placedMark,
        motion,
        paths,
        seriesIndex: series.seriesIndex,
        drawn: "columns",
        kind: columnKind(frame.grid.step, valueAt(frame, 0)),
        look,
        path: columns.columns,
        topology: columns.columns.topology,
        rest: columns.columns.values,
        memory: own.path,
        lastLook: own.lastLook,
        outgoing: element.querySelector('[data-part="outgoing"]'),
        draw: (group, drawnLook, values) => drawColumns(group, drawnLook, values),
      });
    }
  };

  return {
    place,
    forget: (id) => {
      const own = kept.get(id);
      if (own === undefined) return;
      paths.delete(own.seriesIndex, "columns", own.path);
      kept.delete(id);
    },
  };
};
