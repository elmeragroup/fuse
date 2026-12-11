/**
 * Where the marks attached to a series sit, and how they join its motion. Dots, a Marker, the
 * active dot and the active value sit on the series' drawn point at a slot: a Line's or an Area's
 * vertex, or a Bar's tip. During a data update each one joins the tween of what it sits on, so it
 * draws on its vertex or its bar in every frame, and crossfades with the path it follows. An active
 * dot rides its series' drawn line, or a straight track through its bars' far ends, on a pointer
 * step. Both renderers attach through this module.
 */
import { barTip, pointCenter, restingPoint } from "../../components/chart/chart-attached";
import { barAnchor } from "../../components/chart/chart-bar-draw";
import type { ChartUpdate } from "../../components/chart/chart-commit";
import type { ChartMotion, JoinLead, MarkValues, Placement } from "../../components/chart/chart-motion";
import { joinPath, pathAnchor, routeRestIndex } from "../../components/chart/chart-paths";
import type { ChartPaths, PathKind } from "../../components/chart/chart-paths";
import { barCellAt, barCells } from "../../components/chart/layout/bar-geometry";
import type { CartesianModel, SeriesModel } from "../../components/chart/layout/cartesian-model";
import { ownCenter, ownSlot } from "../../components/chart/layout/coarse-slots";
import type { PlotFrame } from "../../components/chart/layout/plot-frame";
import {
  parseTrack,
  rideCourse,
  rideKeyframes,
  runBetween,
  trackOf,
} from "../../components/chart/layout/ride";
import type { Track } from "../../components/chart/layout/ride";
import { isElement } from "../dom-node";
import { crossfade } from "./chart-crossfade";
import type { FollowerCause } from "./chart-followers";
import { partSelector } from "./chart-part-marker";
import { glideShown } from "./chart-spring";
import type { Ride } from "./chart-spring";

/**
 * What attaching reads from a cartesian Root: its model, the update its marks render under, its
 * path routes and motion loop, its orientation and which series a Bar draws. React Fuse's Root
 * context and fuse-effect's frame runtime both carry it.
 */
export type AttachContext = {
  readonly model: CartesianModel;
  readonly update: Pick<ChartUpdate, "keys">;
  readonly paths: ChartPaths;
  readonly motion: ChartMotion;
  readonly orientation: "vertical" | "horizontal";
  readonly drawsBar: (key: string) => boolean;
};

/**
 * How attached marks join what they sit on: one lead per mark that moves, read at rest as in
 * motion, and the crossfade of the path commit they follow, or null.
 */
export type FollowerJoin = {
  readonly leads: readonly JoinLead[];
  readonly crossfade: object | null;
};

/** What an attached mark can join: a series path of one kind, or the series' bars. */
export type FollowedKind = PathKind | "bars";

/**
 * Which drawing of a series an attached mark follows, first to last, when the series draws several.
 * A point mark sits on the line, then the area, then the columns, then the bars. A value on bars
 * sits on the columns or the bars first.
 */
export const FOLLOWS = {
  line: ["line", "area", "columns", "bars"],
  bar: ["columns", "bars", "line", "area"],
} as const satisfies Record<string, readonly FollowedKind[]>;

/**
 * Which drawing of a series its attached marks sit on: the first in `FOLLOWS` order that draws the
 * series, or undefined when none does. Attaching and an active dot's move along its line both read
 * it, so a dot moves along the drawing it joins.
 *
 * @param context - Root's context.
 * @param series - The series.
 * @param prefer - What the marks sit on first, where the series draws both.
 * @returns The drawing's kind, or undefined.
 */
export function followedKind(
  context: AttachContext,
  series: SeriesModel,
  prefer: "line" | "bar"
): FollowedKind | undefined {
  return FOLLOWS[prefer].find((kind) =>
    kind === "bars" ? context.drawsBar(series.key) : context.paths.get(series.seriesIndex, kind) !== undefined
  );
}

/**
 * How marks at some of a series' slots join the motion of what they sit on, the drawing
 * `followedKind` names. Every selected slot joins its own bar, so tied extrema and a listed
 * selection each rest on their bar's middle.
 *
 * @param context - Root's context.
 * @param series - The series.
 * @param slots - The marks' domain slots, in the order of their numbers.
 * @param rest - The marks' resting numbers, a place and a value each.
 * @param prefer - What the marks sit on first, where the series draws both.
 * @returns The join, or undefined when nothing the marks sit on moves.
 */
export function attachJoin(
  context: AttachContext,
  series: SeriesModel,
  slots: readonly number[],
  rest: MarkValues,
  prefer: "line" | "bar"
): FollowerJoin | undefined {
  const window = context.model.window ?? { first: 0, last: 0 };
  // A coarse series draws one vertex and one bar per own slot, which every Root slot it holds joins.
  const owned = slots.map((slot) => ownSlot(series, slot)[0]);
  const marks = owned.map((slot) => ({
    key: context.update.keys[slot] ?? String(slot),
    position: ownCenter(series, window, slot),
  }));
  const kind = followedKind(context, series, prefer);
  if (kind === undefined) return undefined;
  if (kind === "bars") {
    return slots.length === 0
      ? undefined
      : {
          leads: owned.map((slot) => ({
            anchor: barAnchor(series.seriesIndex, slot),
            pick: barTip,
            rest: barTip,
            size: 2,
          })),
          crossfade: null,
        };
  }
  const route = context.paths.get(series.seriesIndex, kind);
  return route === undefined
    ? undefined
    : { leads: joinPath(route, series.seriesIndex, kind, marks, rest), crossfade: route.crossfade };
}

/**
 * How an attached mark last showed at a commit: the copy it kept of its live node, text included,
 * the look it drew with, and the last crossfade it saw.
 */
export type AttachedShown<L> = {
  readonly node: Element;
  readonly look: L;
  readonly crossfade: object | null;
};

/**
 * How an attached mark keeps its last drawing for a crossfade. It keeps it on commit paints and on
 * the first paint that shows the mark.
 */
export type AttachedCopy = {
  /** The copy to keep of the live node, a deep clone unless the mark keeps less. */
  readonly keep?: (live: Element) => Element;
  /**
   * The drawing that fades out, from the kept copy, the numbers the loop drew last and the update
   * that crossfades, built only when a crossfade starts.
   */
  readonly outgoing?: (kept: Element, before: MarkValues, update: ChartUpdate) => Element | null;
  /**
   * Brings the kept copy up to what the live node shows after a pointer or key step, which keeps no
   * new copy, such as an active dot's paint at its new slot. A later crossfade then fades out what
   * showed just before its update.
   */
  readonly sync?: (kept: Element, live: Element) => void;
};

/** Each value label's text, the update it rendered last and its text before that update. */
export const shownTexts = new WeakMap<
  Element,
  { readonly update: ChartUpdate; readonly before: string; readonly now: string }
>();

/**
 * Records the text a label rendered under an update, in its layout effect, so a crossfade that copies
 * the label's mark can fade out the text it showed before the update.
 *
 * @param node - The label's node, or null before it mounts.
 * @param text - The text it rendered.
 * @param update - Root's update it rendered under.
 */
export function noteShownText(node: Element | null, text: string, update: ChartUpdate): void {
  if (node === null) return;
  const last = shownTexts.get(node);
  const before = last === undefined ? text : last.update === update ? last.before : last.now;
  shownTexts.set(node, { update, before, now: text });
}

/**
 * Copies a mark that holds value labels as it showed before an update: a deep copy of the live node
 * whose labels take the text they showed before it.
 *
 * @param live - The mark's live node.
 * @param update - The update that crossfades.
 * @returns The copy.
 */
export function copyBefore(live: Element, update: ChartUpdate): Element {
  const copy = deepCopy(live);
  const selector = partSelector("value-label");
  const labels = [...copy.querySelectorAll(selector)];
  live.querySelectorAll(selector).forEach((label, index) => {
    const shown = shownTexts.get(label);
    const copied = labels[index];
    if (shown === undefined || copied === undefined) return;
    copied.textContent = shown.update === update ? shown.before : shown.now;
  });
  return copy;
}

/**
 * Places an attached mark. When the path commit it follows crossfades the path, the mark crossfades
 * with it, once: the copy it kept of how it last showed, its pills' old text included, fades out
 * where the loop last drew it, in an element beside the live one, and the mark lands on its new
 * place and fades in. A pointer or key step never starts one. Otherwise it takes its placement.
 * It keeps a copy of its live node as its `copy` says, for the next crossfade.
 *
 * @param input - The mark's join, node, outgoing element and writer, and what it showed last.
 */
export function placeAttached<L>(input: {
  readonly motion: ChartMotion;
  /** What moved the mark: a commit, or a pointer or key step. */
  readonly cause: FollowerCause;
  /** What the mark joins, which names the crossfade it follows. */
  readonly join: { readonly crossfade: object | null } | undefined;
  readonly placement: Placement;
  /** Places the mark's numbers, its resting ones, with a placement. */
  readonly place: (placement: Placement) => void;
  readonly node: Element | null;
  /** The empty element the old drawing fades out in. */
  readonly outgoing: Element | null;
  /** What the loop drew last for the mark. */
  readonly before: MarkValues | null;
  readonly look: L;
  readonly shown: { current: AttachedShown<L> | null };
  /** The mark's writer, which draws the old numbers on the copy. */
  readonly draw: (copy: Element, look: L, values: MarkValues) => void;
  readonly copy: AttachedCopy;
  /** Root's update, which names the crossfade's old text. */
  readonly update: ChartUpdate;
}): void {
  const { node, outgoing, before, shown, copy } = input;
  const old = shown.current;
  const fade = input.join?.crossfade ?? null;
  // The whole guard runs first, so the outgoing drawing, one clone per dot, is built only for a
  // crossfade that starts.
  const fades =
    input.cause === "commit" &&
    fade !== null &&
    fade !== old?.crossfade &&
    node !== null &&
    outgoing !== null &&
    before !== null &&
    old !== null &&
    !input.motion.snaps();
  const source = fades ? (copy.outgoing?.(old.node, before, input.update) ?? old.node) : null;
  if (fades && source !== null) {
    crossfade(node, outgoing, (drawing) => input.draw(drawing, old.look, before), source);
    // The path snapped, so a join lands on its rest, and anything else snaps.
    input.place(input.placement.kind === "join" ? input.placement : { kind: "snap" });
  } else input.place(input.placement);
  if (node === null) {
    shown.current = null;
    return;
  }
  // A step keeps a copy only while the mark holds none, as an active dot that first shows on a step.
  if (input.cause === "commit" || old === null) {
    shown.current = { node: copy.keep?.(node) ?? deepCopy(node), look: input.look, crossfade: fade };
  } else {
    copy.sync?.(old.node, node);
    shown.current = { ...old, crossfade: fade };
  }
}

/** A deep copy of a node, text included. */
export function deepCopy(node: Element): Element {
  const copy = node.cloneNode(true);
  return isElement(copy) ? copy : node;
}

/** Whether a copy is the same kind of element as the live node it copies. */
export function sameKind<T extends Element>(copy: Element, live: T | null): copy is T {
  return live !== null && copy.constructor === live.constructor;
}

/**
 * How attached point marks reach a commit's geometry: they join what they sit on, and snap when
 * nothing they sit on moves, so a dot never tweens on a route of its own.
 */
export function attachedPlacement(placement: Placement, join: FollowerJoin | undefined): Placement {
  return join === undefined && placement.kind === "move" ? { kind: "snap" } : placement;
}

/** A dot's center in its layer's pixels. */
export type Center = { readonly cx: number; readonly cy: number };

/**
 * The track an active dot last rode and what it was read from: a line's path data, or the series,
 * the loop's resting revision and the frame its bars rest in.
 */
export type KeptTrack =
  | { readonly kind: "line"; readonly data: string; readonly track: Track }
  | {
      readonly kind: "bars";
      readonly series: string;
      readonly revision: number;
      readonly frame: PlotFrame;
      readonly track: Track;
    };

/**
 * Where an active dot on a Bar series rests at a slot, as attaching places it: the middle of its
 * bar's far end, the tip of a positive bar or a stack's segment and the low end of a negative one,
 * as the bar rests in the loop. In the path form, the columns' resting place and value at the
 * slot, in the series' own sub-band, or the series' resting point where the columns draw no entry
 * of their own for it.
 */
export function barEnd(
  context: AttachContext,
  series: SeriesModel,
  frame: PlotFrame,
  slot: number,
  kind: "columns" | "bars"
): Center | null {
  const cell = barCellAt(context.model, series, slot);
  if (cell === null) return null;
  const point = kind === "bars" ? barTipAt(context, series, cell.slot) : columnAt(context, series, cell.slot);
  const resting = point ?? restingPoint(context.model.window, frame, series, slot);
  return resting === null ? null : pointCenter(frame, resting[0], resting[1]);
}

/** A bar's middle along the slot axis and its tip, where it rests in the loop, or null. */
export function barTipAt(
  context: AttachContext,
  series: SeriesModel,
  slot: number
): readonly [number, number] | null {
  const rest = context.motion.restAt(barAnchor(series.seriesIndex, slot));
  return rest === null ? null : barTip(rest);
}

/** The path form's columns' resting place and value at a slot, or null where they rest on none. */
export function columnAt(
  context: AttachContext,
  series: SeriesModel,
  slot: number
): readonly [number, number] | null {
  const route = context.paths.get(series.seriesIndex, "columns");
  const values = context.motion.restAt(pathAnchor(series.seriesIndex, "columns"));
  if (route === undefined || values === null) return null;
  const index = routeRestIndex(route, context.update.keys[slot] ?? String(slot));
  return index === undefined
    ? null
    : [values[index * route.stride] ?? 0, values[index * route.stride + 1] ?? 0];
}

/**
 * The straight track through a Bar series' far ends, one run per stretch of bars without a
 * missing reading between them.
 */
export function barTrack(
  context: AttachContext,
  series: SeriesModel,
  frame: PlotFrame,
  kind: "columns" | "bars"
): Track {
  const runs: [number, number][][] = [];
  let next: number | null = null;
  for (const cell of barCells(context.model, series)) {
    const end = barEnd(context, series, frame, cell.slot, kind);
    if (end === null) continue;
    if (cell.slot !== next || runs.length === 0) runs.push([]);
    runs.at(-1)?.push([end.cx, end.cy]);
    next = ownSlot(series, cell.slot)[1] + 1;
  }
  return trackOf(runs, context.orientation);
}

/**
 * The track an active dot rides: its series' drawn line, parsed once for each path data its writer
 * draws, or the straight track through its bars' far ends, built once for each model and frame.
 * It is null for a series with neither.
 */
export function trackFor(
  context: AttachContext,
  series: SeriesModel,
  frame: PlotFrame,
  kept: { current: KeptTrack | null }
): Track | null {
  const known = kept.current;
  // The dot rides the drawing it joins, in attachJoin's order: a Line, an Area, then the bars.
  const kind = followedKind(context, series, "line");
  if (kind === "line" || kind === "area") {
    const data = context.paths.line(series.seriesIndex, kind) ?? "";
    if (data === "") return null;
    if (known?.kind === "line" && known.data === data) return known.track;
    const made: KeptTrack = { kind: "line", data, track: parseTrack(data, context.orientation) };
    kept.current = made;
    return made.track;
  }
  return keptBarTrack(context, series, frame, kind, kept);
}

/**
 * The straight track through a Bar series' far ends that an active dot rides, built again whenever
 * the series, the frame or a bar's resting place changes, or null for a series a Line or an Area
 * draws, or no Bar. `kind` is what the dot follows, as `followedKind` names it.
 */
export function keptBarTrack(
  context: AttachContext,
  series: SeriesModel,
  frame: PlotFrame,
  kind: FollowedKind | undefined,
  kept: { current: KeptTrack | null }
): Track | null {
  if (kind !== "columns" && kind !== "bars") return null;
  const known = kept.current;
  const revision = context.motion.restRevision();
  if (
    known?.kind === "bars" &&
    known.series === series.key &&
    known.revision === revision &&
    known.frame === frame
  ) {
    return known.track;
  }
  const made: KeptTrack = {
    kind: "bars",
    series: series.key,
    revision,
    frame,
    track: barTrack(context, series, frame, kind),
  };
  kept.current = made;
  return made.track;
}

/**
 * How an active dot rides its track from where it shows, a running glide's offset included, to
 * where it rests: the offset along the slot axis it starts from, and its keyframes over the course
 * `rideCourse` reads off the track. It is null, and the dot moves at once, where no run of the
 * track spans the whole step: over a gap or past a lone reading.
 */
export function rideOf(
  layer: Element,
  track: Track,
  from: Center,
  to: Center,
  orientation: "vertical" | "horizontal"
): Ride | null {
  const vertical = orientation === "vertical";
  const along = (center: Center) => (vertical ? center.cx : center.cy);
  const across = (center: Center) => (vertical ? center.cy : center.cx);
  // Where the dot shows now, a running glide's offset included.
  const shown = glideShown(layer) ?? [0, 0];
  const start = {
    along: along(from) + (vertical ? shown[0] : shown[1]),
    across: across(from) + (vertical ? shown[1] : shown[0]),
  };
  const rest = { along: along(to), across: across(to) };
  const run = runBetween(track, start, rest);
  if (run === null) return null;
  const course = rideCourse(run, start, rest);
  const offset = start.along - rest.along;
  return {
    along: offset,
    axis: vertical ? "x" : "y",
    keyframes: (peak) => rideKeyframes(offset, course, peak),
  };
}
