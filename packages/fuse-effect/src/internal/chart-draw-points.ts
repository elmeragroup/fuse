// The point marks, as `DrawPlot` places them. Each ActiveDot follows the active slot and sits on
// its series' drawn point: it joins what it sits on, crossfades with its path and rides its track on
// a step. Dots and Markers rest on their readings and move only with what they sit on.
import { pointAxes, pointCenter, restingPoint } from "@elmeragroup/fuse-core/components/chart/chart-attached";
import type { ChartUpdate } from "@elmeragroup/fuse-core/components/chart/chart-commit";
import type { MarkValues } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import { readingPaint, seriesPaintOf } from "@elmeragroup/fuse-core/components/chart/chart-paint";
import { introFor } from "@elmeragroup/fuse-core/components/chart/chart-store";
import type { PlotFrame } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { seriesOf } from "@elmeragroup/fuse-core/components/chart/layout/series-of";
import {
  attachJoin,
  followedKind,
  keptBarTrack,
  rideOf,
  trackFor,
} from "@elmeragroup/fuse-core/dom/chart/chart-attach";
import type { AttachedCopy, AttachedShown, KeptTrack } from "@elmeragroup/fuse-core/dom/chart/chart-attach";
import { refreshParts, writeAttribute, writeStyle } from "@elmeragroup/fuse-core/dom/chart/chart-dom";
import type { ActiveSlot, Follower, FollowerCause } from "@elmeragroup/fuse-core/dom/chart/chart-followers";
import {
  ACTIVE_DOT_COPY,
  activeDots,
  drawActiveDot,
  drawDots,
  drawMarker,
  DOTS_COPY,
  markerParts,
} from "@elmeragroup/fuse-core/dom/chart/chart-point-marks";
import type { PointLook } from "@elmeragroup/fuse-core/dom/chart/chart-point-marks";
import type { ChartRiders } from "@elmeragroup/fuse-core/dom/chart/chart-riders";
import { rideFrom, snapGlide } from "@elmeragroup/fuse-core/dom/chart/chart-spring";
import { isHTMLElementNamed, isSVGElement, isSVGElementNamed } from "@elmeragroup/fuse-core/dom/dom-node";

import type { Attacher } from "./chart-draw-attach";
import type { DrawContext, MarkDrawer } from "./chart-draw-context";
import { pointerSpring, seriesElement } from "./chart-draw-context";
import { DOTS_MARK, MARK } from "./chart-marks";
import { ownElements } from "./chart-own";
import {
  describedElements,
  KEY,
  MARKER_AT,
  markId,
  OUTGOING_FOR,
  OWNER,
  PART,
  ROOT_OWNER,
} from "./chart-parts";
import { frameOf } from "./chart-place";
import { dotsPlace, drawnMarkerPlace } from "./chart-place-points";
import type { PointsPlace } from "./chart-place-points";

/**
 * The outgoing element of an attached mark, which its layout draws after its parts, in the figure's
 * own chart.
 */
export const outgoingOf = (figure: Element, id: string): Element | null =>
  ownElements(figure, figure, `div[data-part="outgoing"][${OUTGOING_FOR}="${CSS.escape(id)}"]`)[0] ?? null;

/** What one ActiveDot keeps between paints. */
type Dot = {
  readonly id: string;
  readonly follower: Follower;
  remove: () => void;
  readonly owner: string;
  readonly key: string;
  /** How the dot last showed at a commit, for the next crossfade. */
  readonly shown: { current: AttachedShown<PointLook> | null };
  /** The look the dot draws in, kept while its frame and its variant stay. */
  look: PointLook;
  /** The variant its node last drew, whose circles a new variant replaces. */
  variant: string | null;
  /** Whether the dot showed at a reading after its last paint, so the next step glides from it. */
  shownBefore: boolean;
  /** The track the dot rode last, read again when its line or its bars change. */
  readonly track: { current: KeptTrack | null };
  /** The layer the dot registered its bar track for, and how to forget it. */
  rider: { readonly layer: Element; readonly release: () => void } | null;
};

/**
 * Creates the ActiveDots' drawer.
 *
 * @param context - The frame's runtime.
 * @param attacher - The frame's attacher.
 * @param riders - The tooltip's riders, which hold each dot's bar track under the roof.
 * @returns The drawer.
 */
export const createActiveDotDrawer = (context: DrawContext, attacher: Attacher, riders: ChartRiders) => {
  const { figure, motion, followers, state } = context;
  const dots = new Map<string, Dot>();
  const dotId = (owner: string, key: string) => markId("active-dot", owner, key);
  const resolve = (dot: Dot) => () => {
    const found = seriesElement(figure, "active-dot", dot.owner, dot.key);
    return isSVGElementNamed(found, "svg") ? found : null;
  };

  const paint = (dot: Dot, active: ActiveSlot, cause: FollowerCause) => {
    const svg = resolve(dot)();
    const { derived, plots } = state();
    const { model } = derived;
    const frame = frameOf(derived, plots, dot.owner);
    const series = seriesOf(model, dot.key);
    if (dot.look.frame !== frame) dot.look = { frame };
    const point =
      active === null || frame === null || series === undefined
        ? null
        : restingPoint(model.window, frame, series, active.slot);
    // Where the dot showed before this paint, as the loop last drew it, a data update's tween
    // included, or null when it showed nowhere.
    const before = motion.drawn(dot.id);
    const from =
      dot.shownBefore && before !== null && frame !== null
        ? pointCenter(frame, before[0] ?? 0, before[1] ?? 0)
        : null;
    // The dot shows only while the series draws a reading at the active slot, and its circles take
    // the paint of that reading's step under a scale or a threshold.
    if (svg !== null) {
      writeAttribute(svg, "data-value", point === null ? null : "");
      const own =
        active === null || series === undefined
          ? undefined
          : readingPaint(
              seriesPaintOf(dot.key, derived.config[dot.key]?.color ?? "chart-1", series),
              series.readings[active.slot]
            );
      // A commit may change the dot's circles, as a ping variant adds one, so they are found again.
      if (cause === "commit") refreshParts(svg);
      for (const circle of activeDots(svg)) {
        if (isSVGElement(circle)) writeStyle(circle, "--chart-series-paint", own ?? null);
      }
    }
    const attach = attacher.context();
    // The dot crossfades with its path while it shows at the active slot.
    attacher.attach(
      {
        id: dot.id,
        owner: dot.owner,
        resolve: resolve(dot),
        outgoing: () => outgoingOf(figure, dot.id),
        look: dot.look,
        axes: frame === null ? [] : pointAxes(frame.orientation),
        draw: drawActiveDot,
        point: true,
        copy: ACTIVE_DOT_COPY,
        shown: dot.shown,
      },
      cause,
      active === null || series === undefined || point === null
        ? undefined
        : attachJoin(attach, series, [active.slot], [...point], "line"),
      svg === null ? null : point
    );
    dot.shownBefore = point !== null;
    if (svg === null) return;
    // The dot rests where what it joins placed it: on a line's vertex, or where a decimated line
    // passes its slot, or on its bar's far end.
    const placed = point === null ? null : motion.drawn(dot.id);
    const to = placed === null || frame === null ? null : pointCenter(frame, placed[0] ?? 0, placed[1] ?? 0);
    // Only a pointer step from one reading to another glides, and not while a data update moves the
    // dot with what it sits on. Showing, hiding, a key step, a commit and reduced motion place it at
    // once.
    const steps =
      cause === "glide-step" &&
      series !== undefined &&
      frame !== null &&
      !motion.snaps() &&
      !motion.running();
    const riding = steps && from !== null && to !== null ? trackFor(attach, series, frame, dot.track) : null;
    const ride =
      riding === null || from === null || to === null
        ? null
        : rideOf(svg, riding, from, to, derived.orientation);
    if (ride === null) snapGlide(svg);
    else {
      const pointer = state().pointer;
      rideFrom(svg, pointerSpring(pointer), ride);
    }
  };

  /** Registers the bar track the dot rides with the tooltip's roof, again when its layer changes. */
  const register = (dot: Dot) => {
    const svg = resolve(dot)();
    if (dot.rider?.layer === svg) return;
    dot.rider?.release();
    dot.rider =
      svg === null
        ? null
        : {
            layer: svg,
            release: riders.register(svg, () => {
              const { derived, plots } = state();
              const series = seriesOf(derived.model, dot.key);
              const frame = frameOf(derived, plots, dot.owner);
              const attach = attacher.context();
              return series === undefined || frame === null
                ? null
                : keptBarTrack(attach, series, frame, followedKind(attach, series, "line"), dot.track);
            }),
          };
  };

  const drop = (dot: Dot) => {
    dot.remove();
    dot.rider?.release();
    if (dot.rider !== null) snapGlide(dot.rider.layer);
    dots.delete(dot.id);
    context.forget(dot.id);
  };

  /** Follows each ActiveDot the view draws, and paints a new one at the active slot at once. */
  const sync = (active: ActiveSlot, described: readonly Element[]) => {
    const drawn = described.filter((element) => element.getAttribute(PART) === "active-dot");
    const keep = new Set<string>();
    for (const element of drawn) {
      const owner = element.getAttribute(OWNER) ?? ROOT_OWNER;
      const key = element.getAttribute(KEY) ?? "";
      const id = dotId(owner, key);
      keep.add(id);
      const kept = dots.get(id);
      const variant = element.getAttribute("data-variant");
      if (kept !== undefined) {
        // A new variant draws new circles, which a new look draws on.
        if (kept.variant !== variant) kept.look = { frame: kept.look.frame };
        kept.variant = variant;
        register(kept);
        continue;
      }
      const dot: Dot = {
        id,
        follower: { paint: () => undefined, stale: false },
        remove: () => undefined,
        owner,
        key,
        shown: { current: null },
        look: { frame: null },
        variant,
        shownBefore: false,
        track: { current: null },
        rider: null,
      };
      dot.follower.paint = (next, cause) => {
        paint(dot, next, cause);
      };
      dot.remove = followers.add(dot.follower);
      dots.set(id, dot);
      register(dot);
      paint(dot, active, "commit");
    }
    for (const dot of [...dots.values()]) {
      if (!keep.has(dot.id)) drop(dot);
    }
  };

  return {
    /** Keeps each dot it follows through a commit's placement, since its followers place it. */
    place: (_update: ChartUpdate, placed: Set<string>) => {
      for (const id of dots.keys()) placed.add(id);
    },
    sync,
    dispose: () => {
      for (const dot of [...dots.values()]) drop(dot);
    },
  };
};

/** What one Dots part or Marker keeps between commits. */
type PointMarks = {
  readonly shown: { current: AttachedShown<PointLook> | null };
  look: PointLook;
};

/**
 * Creates the Dots' and Markers' drawer. Each rests on its readings, so only a commit places it:
 * it joins what it sits on, and crossfades with that path, the old dots fading out where they were
 * drawn. A dot an update adds takes the update's intro once.
 *
 * @param context - The frame's runtime.
 * @param attacher - The frame's attacher.
 * @returns The drawer.
 */
export const createPointMarksDrawer = (context: DrawContext, attacher: Attacher): MarkDrawer => {
  const { figure, state } = context;
  const kept = new Map<string, PointMarks>();
  // The dots that took their intro, so each takes it once, as React Fuse's Dot keeps its first.
  const introduced = new WeakSet<Element>();
  const introduce = (nodes: Iterable<Element>, intro: "fade" | "none" | undefined) => {
    for (const node of nodes) {
      if (introduced.has(node)) continue;
      introduced.add(node);
      writeAttribute(node, "data-intro", intro ?? null);
    }
  };
  const marksOf = (id: string, frame: PlotFrame): PointMarks => {
    const found = kept.get(id) ?? { shown: { current: null }, look: { frame } };
    if (found.look.frame !== frame) found.look = { frame };
    kept.set(id, found);
    return found;
  };
  const markerElement = (owner: string, key: string, at: string) =>
    describedElements(figure).find(
      (element) =>
        element.getAttribute(PART) === "marker" &&
        element.getAttribute(OWNER) === owner &&
        element.getAttribute(KEY) === key &&
        element.getAttribute(MARKER_AT) === at
    ) ?? null;
  const place = (
    update: ChartUpdate,
    placed: Set<string>,
    input: {
      readonly id: string;
      readonly owner: string;
      readonly element: Element | null;
      readonly points: PointsPlace | null;
      readonly resolve: () => Element | null;
      readonly outgoing: () => Element | null;
      readonly dots: (node: Element) => Iterable<Element>;
      readonly draw: (node: Element, look: PointLook, values: MarkValues) => void;
      readonly copy: AttachedCopy;
    }
  ) => {
    const { id, owner, element, points } = input;
    if (element === null || points === null) return;
    placed.add(id);
    const node = input.resolve();
    if (node !== null) {
      // The commit may change the mark's circles, as a tie adds one, so they are found again.
      refreshParts(node);
      introduce(input.dots(node), introFor(state().phase, update.kind, true));
    }
    const marks = marksOf(id, points.frame);
    const attach = attacher.context();
    attacher.attach(
      {
        id,
        owner,
        resolve: input.resolve,
        outgoing: input.outgoing,
        look: marks.look,
        axes: pointAxes(points.frame.orientation),
        draw: input.draw,
        point: true,
        copy: input.copy,
        shown: marks.shown,
      },
      "commit",
      attachJoin(attach, points.series, points.slots, points.rest, "line"),
      points.rest
    );
  };
  return {
    place: (update, placed) => {
      const { derived, parts, plots } = state();
      for (const part of parts.dots) {
        const frame = frameOf(derived, plots, part.owner);
        const element = seriesElement(figure, "dots", part.owner, part.key);
        const group = () => element?.querySelector(`:scope > [${MARK}="${DOTS_MARK}"]`) ?? null;
        // The layer keeps the intro it first drew with, which Root's entrance wipe reads.
        if (element !== null && frame !== null)
          introduce([element], introFor(state().phase, update.kind, true));
        place(update, placed, {
          id: markId("dots", part.owner, part.key),
          owner: part.owner,
          element,
          points: frame === null ? null : dotsPlace(derived, frame, part.key),
          resolve: group,
          outgoing: () => element?.querySelector(':scope > [data-part="outgoing"]') ?? null,
          dots: (node) => node.children,
          draw: (node, look, values) => {
            if (isSVGElementNamed(node, "g")) drawDots(node, look, values);
          },
          copy: DOTS_COPY,
        });
      }
      for (const part of parts.markers) {
        const frame = frameOf(derived, plots, part.owner);
        const id = markId("marker", part.owner, part.key, part.at);
        const element = markerElement(part.owner, part.key, part.at);
        place(update, placed, {
          id,
          owner: part.owner,
          element,
          points: frame === null ? null : drawnMarkerPlace(derived, frame, part.key, part.at),
          resolve: () => markerElement(part.owner, part.key, part.at),
          outgoing: () => outgoingOf(figure, id),
          dots: (node) => markerParts(node).dots,
          draw: (node, look, values) => {
            if (isHTMLElementNamed(node, "div")) drawMarker(node, look, values);
          },
          copy: {},
        });
      }
    },
    forget: (id) => {
      kept.delete(id);
    },
  };
};
