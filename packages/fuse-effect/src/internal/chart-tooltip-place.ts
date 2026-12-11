// Where the cartesian tooltip's popup rests, as React Fuse's Tooltip places it through Base UI: the
// kit's pure `Positioning.place` against core's anchor measure, core's glide between slots, and the
// popup's entrance and exit. `DrawPlot` runs it as one of the active slot's followers.
import * as Positioning from "effect/ui/kit/Positioning";

import type { ChartMotion, MotionHost } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import { tooltipSideOffset } from "@elmeragroup/fuse-core/components/chart/layout/tooltip-place";
import { clientScale } from "@elmeragroup/fuse-core/dom/chart/chart-dom";
import type { ActiveSlot, Follower, FollowerCause } from "@elmeragroup/fuse-core/dom/chart/chart-followers";
import { createChartRiders } from "@elmeragroup/fuse-core/dom/chart/chart-riders";
import type { ChartRiders } from "@elmeragroup/fuse-core/dom/chart/chart-riders";
import {
  createRestMemory,
  measureCartesianAnchor,
  watchRoof,
} from "@elmeragroup/fuse-core/dom/chart/chart-tooltip-anchor";
import type { AnchorMeasure } from "@elmeragroup/fuse-core/dom/chart/chart-tooltip-anchor";
import { createTooltipGlider } from "@elmeragroup/fuse-core/dom/chart/chart-tooltip-glide";
import type { TooltipGlider } from "@elmeragroup/fuse-core/dom/chart/chart-tooltip-glide";
import { viewportSize } from "@elmeragroup/fuse-core/dom/chart/chart-tooltip-popup";
import { createChartRoof } from "@elmeragroup/fuse-core/dom/chart/chart-tooltip-roof";
import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";

import type { Derived } from "./chart-derive";
import { ownPositioner } from "./chart-own";
import { ROOT_OWNER } from "./chart-parts";
import { frameOf, plotOf } from "./chart-place";
import type { Plots } from "./chart-place";
import { createPopupHost, createViewGate } from "./tooltip-lifecycle";
import type { HeldPopup } from "./tooltip-lifecycle";
import { holdPopup, TOOLTIP_PLACE, writePlace } from "./tooltip-position";

/** What a place reads of the chart's last draw. */
export type TooltipDrawn = {
  readonly derived: Derived;
  readonly plots: Plots;
  /** The chart's own id, which names its surface. */
  readonly chart: string;
  /** Whether a closing popup still holds its point, which its fade ends. */
  readonly held: boolean;
  /** How the in-view gate holds a default point's popup, which watches the surface unless `"none"`. */
  readonly gate: "none" | "shut" | "open";
};

/** What the placement reports to the chart. */
export type TooltipReports = {
  /** The closing popup's fade ended. */
  readonly closed: () => void;
  /** The surface came into view or left it, while the in-view gate applies. */
  readonly saw: (seen: boolean) => void;
};

/** The tooltip's placement in one chart, which `DrawPlot` drives. */
export type TooltipPlacement = {
  /** The follower that places the popup at each commit and slot step. */
  readonly follower: Follower;
  /** Finds the positioner the last draw shows, and runs the popup's entrance or exit. */
  readonly sync: () => void;
  /** The active dots' bar tracks, which the roof holds. */
  readonly riders: ChartRiders;
  /** Stops every watch and glide. */
  readonly dispose: () => void;
};

/** The node the placement holds, with its glider and watches, while the view draws it. */
type Held = HeldPopup & { readonly glider: TooltipGlider };

/**
 * Creates the tooltip's placement for one chart.
 *
 * @param figure - The chart's figure.
 * @param motion - The chart's loop, which tells a tween's frames from a new drawing.
 * @param frames - The document's frames.
 * @param drawn - The chart's last draw.
 * @param reports - Reports a fade's end and the surface's view to the chart.
 * @returns The placement.
 */
export const createTooltipPlacement = (
  figure: HTMLElement,
  motion: ChartMotion,
  frames: Pick<MotionHost, "requestFrame" | "cancelFrame">,
  drawn: () => TooltipDrawn,
  reports: TooltipReports
): TooltipPlacement => {
  const { closed, saw } = reports;
  // Where the popup rested, which closing forgets, and the marks' roof, read at most once per commit.
  const memory = createRestMemory();
  const roofs = createChartRoof();
  const riders = createChartRiders();
  let active: ActiveSlot = null;
  let latest: AnchorMeasure | null = null;
  let unwatchRoof: (() => void) | null = null;
  const gate = createViewGate(figure, saw);

  /** Places the popup at the active slot, gliding it there on a pointer step. */
  const place = (cause: FollowerCause | "again") => {
    const node = host.held();
    if (node === null || active === null) return;
    const { positioner, popup, glider } = node;
    const { derived, plots, chart } = drawn();
    const window = derived.model.window;
    const frame = frameOf(derived, plots, ROOT_OWNER);
    const plot = plotOf(plots, ROOT_OWNER);
    const box = positioner.getBoundingClientRect();
    if (window === null || frame === null || plot === null) return;
    // The popup has no size until the host shows it at the commit that follows this draw, so the
    // place runs again once that commit has run, before the next frame. Its size observer places a
    // popup that shows later, or grows.
    if (box.width === 0) {
      if (cause !== "again") queueMicrotask(() => place("again"));
      return;
    }
    const roofed =
      positioner.getAttribute("data-anchor") !== "top" &&
      derived.orientation === "vertical" &&
      derived.panels.length === 0;
    const surface = figure.ownerDocument.getElementById(`${chart}-surface`);
    const measure = measureCartesianAnchor({
      slot: active.slot,
      position: active.slot - window.first,
      frame,
      metrics: plot.metrics,
      orientation: derived.orientation,
      surface: isHTMLElement(surface) ? surface : null,
      roofed: roofed ? figure : null,
      positioner,
      memory,
      roofs,
      motion,
      riders,
    });
    latest = measure;
    const viewport = viewportSize();
    const size = { width: box.width, height: box.height };
    const rtl = getComputedStyle(positioner).direction === "rtl";
    const mirror = rtl ? -1 : 1;
    const scale = clientScale(positioner).x;
    // The side offset depends on the side, as React Fuse's does, and the popup moves along x above
    // or below the column only, scaled and mirrored as the kit applies it.
    const optionsFor = (side: Positioning.Side): Positioning.PlaceOptions => ({
      ...TOOLTIP_PLACE,
      side,
      sideOffset: tooltipSideOffset(side, measure.box, size, viewport),
      alignOffset: side === "top" || side === "bottom" ? (measure.shift / scale) * mirror : 0,
    });
    const bounds = { x: 0, y: 0, width: viewport.width, height: viewport.height };
    const input = {
      anchor: { x: measure.box.x, y: measure.box.y, width: measure.box.width, height: measure.box.height },
      popup: size,
      arrow: null,
      boundary: bounds,
      anchorClip: bounds,
      rtl,
    };
    const first = Positioning.place({ ...input, options: optionsFor(TOOLTIP_PLACE.side) });
    // A flip judged each side with the top's offsets, so the popup is placed again on the side the
    // kit chose, with that side's offsets and the side held.
    const result =
      first.side === TOOLTIP_PLACE.side
        ? first
        : Positioning.place({
            ...input,
            options: {
              ...optionsFor(first.side),
              collisionAvoidance: {
                ...TOOLTIP_PLACE.collisionAvoidance,
                side: "none",
                fallbackAxisSide: "none",
              },
            },
          });
    // A pointer step glides from where the popup shows. Arming reads the side it showed on, so the
    // new side is written after it.
    if (cause === "glide-step") glider.arm(() => latest?.route ?? { kind: "straight" });
    else if (cause !== "again") glider.stop();
    writePlace(positioner, popup, result);
  };

  const again = () => {
    host.held()?.glider.stop();
    place("again");
  };

  /** Watches the marks under a roofed popup while it shows, as React Fuse's anchor does. */
  const watch = () => {
    unwatchRoof?.();
    unwatchRoof =
      host.held() === null || active === null ? null : watchRoof(figure, roofs, motion, frames, again);
  };

  const host = createPopupHost(frames, closed, (positioner, popup): Held => {
    const glider = createTooltipGlider(positioner, figure);
    const release = holdPopup(popup, () => place("again"), again);
    return {
      positioner,
      popup,
      glider,
      stop: () => {
        glider.dispose();
        release();
      },
    };
  });

  const follower: Follower = {
    stale: false,
    paint: (next, cause) => {
      const opened = active === null && next !== null;
      active = next;
      if (next === null) {
        memory.clear();
        roofs.forget();
        host.held()?.glider.stop();
        watch();
        return;
      }
      // The roof reads the marks again when the popup opens and after every commit.
      if (opened || cause === "commit") roofs.forget();
      place(opened ? "commit" : cause);
      if (opened || cause === "commit") watch();
    },
  };

  return {
    follower,
    riders,
    sync: () => {
      gate.sync(drawn().gate, drawn().chart);
      if (host.bind(ownPositioner(figure), drawn().held)) {
        if (host.held() !== null) place("commit");
        watch();
      }
      host.transition();
    },
    dispose: () => {
      host.dispose();
      gate.dispose();
      unwatchRoof?.();
    },
  };
};
