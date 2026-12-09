// The Crosshairs and ActiveDots, followers of the active slot, as `DrawPlot` paints them.

import {
  barTip,
  pointAxes,
  pointCenter,
  restingPoint,
} from "@elmeragroup/fuse-core/components/chart/chart-attached";
import { barAnchor } from "@elmeragroup/fuse-core/components/chart/chart-bar-draw";
import type { Placement } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import { commitOf, placementOf } from "@elmeragroup/fuse-core/components/chart/chart-motion-mark";
import type { DrawnCommit } from "@elmeragroup/fuse-core/components/chart/chart-motion-mark";
import { readingPaint, seriesPaintOf } from "@elmeragroup/fuse-core/components/chart/chart-paint";
import { joinPath } from "@elmeragroup/fuse-core/components/chart/chart-paths";
import { coarsestOf, ownCenter, ownSlot } from "@elmeragroup/fuse-core/components/chart/layout/coarse-slots";
import { optionBand, slotLine, wholeWidth } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { seriesOf } from "@elmeragroup/fuse-core/components/chart/layout/series-of";
import { writeAttribute, writeStyle } from "@elmeragroup/fuse-core/dom/chart/chart-dom";
import type { ActiveSlot, Follower, FollowerCause } from "@elmeragroup/fuse-core/dom/chart/chart-followers";
import { partSelector } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import { glideFrom, snapGlide, stepSpring } from "@elmeragroup/fuse-core/dom/chart/chart-spring";
import { isSVGElement, isSVGElementNamed } from "@elmeragroup/fuse-core/dom/dom-node";

import type { DrawContext } from "./chart-draw-context";
import { seriesElement } from "./chart-draw-context";
import type { CrosshairPart } from "./chart-parts";
import { describedElements, KEY, markId, OWNER, PART, ROOT_OWNER } from "./chart-parts";
import { frameOf, layoutOf, plotOf } from "./chart-place";

/**
 * Creates the Crosshairs' and ActiveDots' drawer.
 *
 * @param context - The frame's runtime.
 * @returns The drawer.
 */
export const createFollowerDrawer = (context: DrawContext) => {
  const { figure, motion, followers, paths, state, commit, ownerToken } = context;
  // Each Crosshair, a follower of the active slot, as React Fuse's Crosshair follows it.
  type Cross = {
    readonly follower: Follower;
    remove: () => void;
    part: CrosshairPart;
    /** `--chart-crosshair-width` in CSS pixels, read on each commit, never on a step. */
    token: number;
    /** Where the line showed along the slot axis, which the next step glides from. */
    shown: number | null;
  };
  const crosses: Cross[] = [];
  const crossElement = (index: number) =>
    describedElements(figure).filter((element) => element.getAttribute(PART) === "crosshair")[index] ?? null;
  const paintCross = (cross: Cross, index: number, active: ActiveSlot, cause: FollowerCause) => {
    const svg = crossElement(index);
    if (!isSVGElementNamed(svg, "svg")) return;
    const { derived, plots } = state();
    if (cause === "commit") {
      const read = Number.parseFloat(getComputedStyle(svg).getPropertyValue("--chart-crosshair-width"));
      cross.token = Number.isFinite(read) ? read : 1;
    }
    const node = svg.querySelector('[data-slot="chart-crosshair-mark"]');
    const frame = frameOf(derived, plots, cross.part.owner);
    const { model } = derived;
    const window = model.window;
    if (!isSVGElementNamed(node, "rect") || frame === null || active === null || window === null) {
      cross.shown = null;
      snapGlide(svg);
      return;
    }
    const keys = layoutOf(derived, cross.part.owner)?.keys ?? [];
    // A band spans the active slot of the layout's coarsest series, so an hourly bar's band
    // covers its hour.
    const coarsest = coarsestOf(model.series.filter(({ key }) => keys.includes(key)));
    const { box } = frame;
    const vertical = frame.orientation === "vertical";
    const position = active.slot - window.first;
    const [first, last] =
      coarsest === undefined ? [active.slot, active.slot] : ownSlot(coarsest, active.slot);
    const look = cross.part.look;
    // A band covers the focused option's columns, or its coarse slot's, and a line marks the slot.
    const [start, end] =
      look === "band"
        ? [
            optionBand(frame, Math.max(first, window.first) - window.first)[0],
            optionBand(frame, Math.min(last, window.last) - window.first)[1],
          ]
        : slotLine(frame, position, wholeWidth(box, cross.token));
    writeAttribute(node, vertical ? "x" : "y", start);
    writeAttribute(node, vertical ? "width" : "height", end - start);
    // The cross axis spans the plot, which a step leaves alone, so only a resize writes it.
    writeAttribute(node, vertical ? "y" : "x", 0);
    writeAttribute(node, vertical ? "height" : "width", vertical ? box.height : box.width);
    // A step glides the line from where it showed. Showing, a commit and reduced motion place it.
    const from = cross.shown;
    cross.shown = start;
    // Only a pointer step glides, and only the line. A key step lands at once, and a commit
    // places the line at once.
    if (look !== "line" || cause !== "glide-step" || from === null || motion.snaps()) {
      snapGlide(svg);
      return;
    }
    const pointer = state().pointer;
    const spring = stepSpring({
      pointer: () =>
        pointer === null ? null : { x: 0, y: 0, time: 0, type: pointer.type, speed: pointer.speed },
    });
    // The layer glides, not the line, so the compositor moves it without restyling the line.
    glideFrom(svg, vertical ? [from - start, 0] : [0, from - start], spring);
  };
  const syncCrosses = (parts: readonly CrosshairPart[]) => {
    while (crosses.length > parts.length) {
      const gone = crosses.pop();
      gone?.remove();
    }
    parts.forEach((part, index) => {
      const kept = crosses[index];
      if (kept !== undefined) {
        kept.part = part;
        return;
      }
      const cross: Cross = {
        follower: { paint: () => undefined, stale: false },
        remove: () => undefined,
        part,
        token: 1,
        shown: null,
      };
      cross.follower.paint = (active, cause) => {
        paintCross(cross, crosses.indexOf(cross), active, cause);
      };
      cross.remove = followers.add(cross.follower);
      crosses.push(cross);
    });
  };

  // Each ActiveDot, a follower of the active slot that sits on its series' drawn point.
  type Dot = {
    readonly follower: Follower;
    remove: () => void;
    readonly owner: string;
    readonly key: string;
    drawn: DrawnCommit | null;
  };
  const dots = new Map<string, Dot>();
  const dotId = (owner: string, key: string) => markId("active-dot", owner, key);
  const paintDot = (dot: Dot, active: ActiveSlot, cause: FollowerCause) => {
    const svg = seriesElement(figure, "active-dot", dot.owner, dot.key);
    if (!isSVGElementNamed(svg, "svg")) return;
    const { derived, plots, parts } = state();
    const { model } = derived;
    const frame = frameOf(derived, plots, dot.owner);
    const series = seriesOf(model, dot.key);
    const point =
      active === null || frame === null || series === undefined
        ? null
        : restingPoint(model.window, frame, series, active.slot);
    // The dot shows only where the series draws a reading, in that reading's paint.
    writeAttribute(svg, "data-value", point === null ? null : "");
    const own =
      active === null || series === undefined
        ? undefined
        : readingPaint(
            seriesPaintOf(dot.key, derived.config[dot.key]?.color ?? "chart-1", series),
            series.readings[active.slot]
          );
    const circles = [...svg.querySelectorAll(`:scope > ${partSelector("dot")}`)];
    for (const circle of circles) {
      if (isSVGElement(circle)) writeStyle(circle, "--chart-series-paint", own ?? null);
    }
    const id = dotId(dot.owner, dot.key);
    if (point === null || frame === null || series === undefined || active === null) return;
    const update = commit()?.update;
    let placement: Placement = { kind: "snap" };
    if (update !== undefined) {
      const next: DrawnCommit = {
        update,
        plot: plotOf(plots, dot.owner),
        frame,
        space: frame.orientation,
      };
      const decided = commitOf(dot.drawn, next);
      dot.drawn = next;
      if (cause === "commit") placement = placementOf(decided);
    }
    // The dot joins what it sits on, as React Fuse's attached marks do: its line's vertex,
    // else its bar's far end, so a data update moves it with that mark in every frame.
    const [slot] = ownSlot(series, active.slot);
    const route = paths.get(series.seriesIndex, "line");
    const window = model.window ?? { first: 0, last: 0 };
    const drawsBar = parts.bars.some((bar) => bar.key === dot.key && bar.owner === dot.owner);
    if (route !== undefined)
      placement = {
        kind: "join",
        leads: joinPath(
          route,
          series.seriesIndex,
          "line",
          [{ key: update?.keys[slot] ?? String(slot), position: ownCenter(series, window, slot) }],
          [...point]
        ),
      };
    else if (drawsBar)
      placement = {
        kind: "join",
        leads: [{ anchor: barAnchor(series.seriesIndex, slot), pick: barTip, rest: barTip, size: 2 }],
      };
    else if (placement.kind === "move") placement = { kind: "snap" };
    motion.place(
      id,
      [...point],
      (values) => {
        const shown = seriesElement(figure, "active-dot", dot.owner, dot.key);
        if (!isSVGElementNamed(shown, "svg")) return;
        const center = pointCenter(frame, values[0] ?? 0, values[1] ?? 0);
        for (const circle of shown.querySelectorAll(`:scope > ${partSelector("dot")}`)) {
          writeAttribute(circle, "cx", center.cx);
          writeAttribute(circle, "cy", center.cy);
        }
      },
      placement,
      { axes: pointAxes(frame.orientation), owner: ownerToken(dot.owner) }
    );
  };
  /** Follows each ActiveDot the view draws, and paints a new one at the active slot at once. */
  const syncDots = (active: ActiveSlot) => {
    const drawn = describedElements(figure).filter((element) => element.getAttribute(PART) === "active-dot");
    const keep = new Set<string>();
    for (const element of drawn) {
      const owner = element.getAttribute(OWNER) ?? ROOT_OWNER;
      const key = element.getAttribute(KEY) ?? "";
      const id = dotId(owner, key);
      keep.add(id);
      if (dots.has(id)) continue;
      const dot: Dot = {
        follower: { paint: () => undefined, stale: false },
        remove: () => undefined,
        owner,
        key,
        drawn: null,
      };
      dot.follower.paint = (next, cause) => {
        paintDot(dot, next, cause);
      };
      dot.remove = followers.add(dot.follower);
      dots.set(id, dot);
      paintDot(dot, active, "commit");
    }
    for (const [id, dot] of dots) {
      if (keep.has(id)) continue;
      dot.remove();
      motion.forget(id);
      dots.delete(id);
    }
  };

  return {
    syncCrosses,
    syncDots,
    dispose: () => {
      for (const dot of dots.values()) dot.remove();
      for (const cross of crosses) {
        cross.remove();
        const svg = crossElement(crosses.indexOf(cross));
        if (svg !== null) snapGlide(svg);
      }
    },
  };
};
