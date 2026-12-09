/**
 * How a mark reaches the geometry of each commit it draws, whichever renderer registers it with
 * Root's loop: the numbers a mark places, the writer the loop draws them through, and the commit
 * classifier that tells a data update from a resize, a range step or a first draw.
 */
import type { ChartUpdate } from "./chart-commit";
import { SAME_PLOT } from "./chart-motion";
import type { MarkValues, Placement, PlotScale, SlotMap, ValueAxis } from "./chart-motion";
import type { ChartPlot, PlotFrame } from "./layout/plot-frame";

/** A mark's numbers, one per declared axis, so the values a mark places match what it declares. */
export type MarkTuple<A extends readonly ValueAxis[]> = { readonly [K in keyof A]: number };

/**
 * What a writer reads besides its node and the numbers the loop draws: the measured frame, the look,
 * its paint and its wiring. A target coordinate is a number, or a list of them, which this type
 * refuses at the look's top level, so a writer draws its geometry from the loop's numbers alone. A
 * number nested in an object passes, as the measured frame's box must; a writer bound at module
 * scope keeps every other input of the writer in its signature, where a reviewer reads it.
 */
export type WriterLook<L> = {
  readonly [K in keyof L]: L[K] extends number | readonly unknown[] ? never : L[K];
};

/** A mark's writer: a module-scope function of its node, its look and the numbers the loop draws. */
export type MotionWriter<T, L> = (node: T, look: L, values: MarkValues) => void;

/** A mark Root's loop places: its node, the numbers drawn last, and its placement. */
export type PlacedMark<T, A extends readonly ValueAxis[]> = {
  /** The element on screen, for writes beyond the loop's geometry. */
  readonly node: () => T | null;
  /** The numbers the loop drew last for this mark, or null before its first placement. */
  readonly drawn: () => MarkValues | null;
  /** Draws the mark at a target through the loop, one number per declared axis. */
  readonly place: (target: MarkTuple<A>, placement: Placement, anchor?: string) => void;
};

/**
 * How a mark reaches the geometry of a commit: `move` for a data update, `snap` for its first draw,
 * a range step or a change of the mark's coordinate space, each of which lays the mark out anew,
 * and `settle` for a resize or any other commit, which lets a running update finish.
 */
export type CommitMotion = "move" | "snap" | "settle";

/** What a commit asks of a mark, and how it scaled the plot's box since the mark last drew. */
export type Commit = { readonly kind: CommitMotion; readonly scale: PlotScale };

/**
 * How the plot's box scaled from one measurement to the next, 1 where either has no size, and how
 * the slot axis maps from the old frame's slot grid into the new one's.
 */
function scaleOf(
  previous: ChartPlot | null,
  plot: ChartPlot | null,
  before: PlotFrame | null,
  frame: PlotFrame | null
): PlotScale {
  if (previous === null || plot === null || previous === plot) return SAME_PLOT;
  const ratio = (now: number, then: number) => (then > 0 && now > 0 ? now / then : 1);
  const scale = {
    x: ratio(plot.box.width, previous.box.width),
    y: ratio(plot.box.height, previous.box.height),
    to: plot,
  };
  if (before === null || frame === null || before.orientation !== frame.orientation) return scale;
  const slot: SlotMap = {
    axis: frame.orientation === "vertical" ? "x" : "y",
    from: before.grid.start,
    to: frame.grid.start,
    ratio: ratio(frame.grid.step, before.grid.step),
  };
  return { ...scale, slot };
}

/** What a mark drew a commit in: Root's update and measurement, its frame and its coordinate space. */
export type DrawnCommit = {
  readonly update: ChartUpdate;
  readonly plot: ChartPlot | null;
  readonly frame: PlotFrame | null;
  readonly space: string;
};

/**
 * What a commit asks of a mark that drew `previous` and now draws `next`. A first draw and a change
 * of coordinate space snap, a re-render or a resize settles, and a data update moves the marks that
 * stay, unless it relays the plot, which snaps them all.
 *
 * @param previous - The commit the mark drew last, or null for its first draw.
 * @param next - The commit it draws now.
 * @returns The commit's motion and how it scaled the plot's box since the mark last drew.
 */
export function commitOf(previous: DrawnCommit | null, next: DrawnCommit): Commit {
  const { update, plot, frame, space } = next;
  const commit = (kind: CommitMotion): Commit => ({
    kind,
    scale: scaleOf(previous?.plot ?? null, plot, previous?.frame ?? null, frame),
  });
  if (previous === null) return commit("snap");
  if (previous.space !== space) return commit("snap");
  if (previous.update === update || previous.plot !== plot) return commit("settle");
  return commit(update.kind === "data" && !update.relays && !update.layouts.relays ? "move" : "snap");
}

/**
 * The loop's placement for a commit, the one owner every mark asks. A data update moves, along a
 * path's own route when it brings one. A settle carries the commit's scale, and a snap, a first
 * draw's included, snaps, while a mark in Root's waiting entrance places its entrance instead.
 *
 * @param commit - What the commit asks of the mark, from `commitOf`.
 * @param options - A path's route to its rest when a data update aligns its old and new vertices
 *   itself.
 * @returns The placement.
 */
export function placementOf(
  commit: Commit,
  options: { readonly via?: { readonly from: MarkValues; readonly to: MarkValues } } = {}
): Placement {
  const { kind, scale } = commit;
  if (kind === "move")
    return options.via === undefined ? { kind: "move" } : { kind: "move", via: options.via };
  if (kind === "settle") return { kind: "settle", scale };
  return { kind: "snap" };
}
