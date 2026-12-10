// The Crosshairs and Reveals, followers of the active slot, as `DrawPlot` paints them.

import { coarsestOf, ownSlot } from "@elmeragroup/fuse-core/components/chart/layout/coarse-slots";
import {
  optionBand,
  pointAlong,
  slotCenterAt,
  slotLine,
  wholeWidth,
} from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { writeAttribute, writeStyle } from "@elmeragroup/fuse-core/dom/chart/chart-dom";
import type { ActiveSlot, Follower, FollowerCause } from "@elmeragroup/fuse-core/dom/chart/chart-followers";
import { partSelector } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import { glideFrom, glideLength, snapGlide } from "@elmeragroup/fuse-core/dom/chart/chart-spring";
import { isSVGElement, isSVGElementNamed } from "@elmeragroup/fuse-core/dom/dom-node";

import type { DrawContext } from "./chart-draw-context";
import { pointerSpring } from "./chart-draw-context";
import type { CrosshairPart } from "./chart-parts";
import { describedElements, OWNER, PART, ROOT_OWNER } from "./chart-parts";
import { frameOf, layoutOf } from "./chart-place";

/** The series a Reveal masks, which each take the active slot's place. */
const MASKED = partSelector("line-series", "area-series", "dots");

/**
 * Creates the Crosshairs' and Reveals' drawer.
 *
 * @param context - The frame's runtime.
 * @returns The drawer.
 */
export const createFollowerDrawer = (context: DrawContext) => {
  const { figure, motion, followers, state } = context;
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
    const spring = pointerSpring(pointer);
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

  // Each Reveal, a follower of the active slot that writes its place on each series it dims.
  type Reveal = { readonly follower: Follower; remove: () => void; shown: number | null };
  const reveals = new Map<Element, Reveal>();
  /** The series a Reveal's element holds that its mask dims, which take the active slot's place. */
  const masked = (element: Element): SVGElement[] =>
    [...element.children].flatMap((series) =>
      isSVGElement(series) && series.matches(MASKED) ? [series] : []
    );
  const paintReveal = (element: Element, reveal: Reveal, active: ActiveSlot, cause: FollowerCause) => {
    const { derived, plots } = state();
    const frame = frameOf(derived, plots, element.getAttribute(OWNER) ?? ROOT_OWNER);
    const window = derived.model.window;
    const at =
      active === null || frame === null || window === null
        ? null
        : pointAlong(frame, slotCenterAt(frame, active.slot - window.first));
    const from = reveal.shown;
    reveal.shown = at;
    // A pointer step glides the edge from where it rested. Showing, hiding, a key step, a commit and
    // reduced motion place it at once.
    const glides = at !== null && from !== null && cause === "glide-step" && !motion.snaps();
    const pointer = state().pointer;
    const spring = glides ? pointerSpring(pointer) : null;
    for (const series of masked(element)) {
      // The property does not inherit, so it goes on each series the mask dims and no deeper.
      writeStyle(series, "--chart-active-x", at === null ? null : `${String(at)}px`);
      if (at === null || from === null || spring === null) snapGlide(series);
      else glideLength(series, "--chart-active-x", at, from - at, spring);
    }
  };
  /** Follows each Reveal the view draws, and paints a new one at the active slot at once. */
  const syncReveals = (active: ActiveSlot, described: readonly Element[]) => {
    const drawn = described.filter((element) => element.getAttribute(PART) === "reveal");
    for (const element of drawn) {
      if (reveals.has(element)) continue;
      const reveal: Reveal = {
        follower: { paint: () => undefined, stale: false },
        remove: () => undefined,
        shown: null,
      };
      reveal.follower.paint = (next, cause) => {
        paintReveal(element, reveal, next, cause);
      };
      reveal.remove = followers.add(reveal.follower);
      reveals.set(element, reveal);
      paintReveal(element, reveal, active, "commit");
    }
    for (const [element, reveal] of reveals) {
      if (drawn.includes(element)) continue;
      reveal.remove();
      for (const series of masked(element)) snapGlide(series);
      reveals.delete(element);
    }
  };

  return {
    syncCrosses,
    syncReveals,
    dispose: () => {
      for (const [element, reveal] of reveals) {
        reveal.remove();
        for (const series of masked(element)) snapGlide(series);
      }
      for (const cross of crosses) {
        cross.remove();
        const svg = crossElement(crosses.indexOf(cross));
        if (svg !== null) snapGlide(svg);
      }
    },
  };
};
