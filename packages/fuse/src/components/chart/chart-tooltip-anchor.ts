"use client";

/**
 * Where a cartesian tooltip rests, as Base UI places it: the hook shell around core's measure,
 * `measureCartesianAnchor`, which holds the rules.
 */
import { useCallback, useMemo, useState } from "react";

import { tooltipSideOffset } from "@elmeragroup/fuse-core/components/chart/layout/tooltip-place";
import { chartSurface, clientScale } from "@elmeragroup/fuse-core/dom/chart/chart-dom";
import {
  createRestMemory,
  entersToward,
  measureCartesianAnchor,
  watchRoof,
} from "@elmeragroup/fuse-core/dom/chart/chart-tooltip-anchor";
import type { AnchorMeasure, ClientPoint } from "@elmeragroup/fuse-core/dom/chart/chart-tooltip-anchor";
import { viewportSize } from "@elmeragroup/fuse-core/dom/chart/chart-tooltip-popup";
import { createChartRoof } from "@elmeragroup/fuse-core/dom/chart/chart-tooltip-roof";

import { useChartRoot } from "./chart-context";
import { useCartesianPick } from "./chart-pick";
import { useRootFrame } from "./chart-plot";
import type { AnchorInput, TooltipAnchor, TooltipPlacer, TooltipVirtualAnchor } from "./chart-readout-port";

/** The browser's frames, which the landing check after a tween counts. */
const FRAMES = {
  requestFrame: (callback: (time: number) => void) => requestAnimationFrame(callback),
  cancelFrame: (handle: number) => cancelAnimationFrame(handle),
};

/**
 * Base UI's anchor for the active slot. Each bounding-box read measures the slot afresh and
 * replaces the measure that `placed()` returns, so the offsets Base UI reads as it places the popup
 * and the glide route share the measure it placed the popup against.
 */
function createVirtualAnchor(
  measure: () => AnchorMeasure,
  surfaceOf: () => HTMLElement | null
): TooltipVirtualAnchor {
  let latest: AnchorMeasure | null = null;
  return {
    getBoundingClientRect: () => {
      latest = measure();
      return latest.box;
    },
    get contextElement() {
      return surfaceOf() ?? undefined;
    },
    placed: () => latest ?? measure(),
  };
}

/**
 * The cartesian tooltip's anchor over the active slot, measured from the plot surface at position
 * time.
 *
 * @param input - The tooltip's active slot, positioner and measure count.
 * @param placement - Where the popup rests, from `Chart.Tooltip`'s `anchor` prop.
 * @returns The anchor.
 */
function useCartesianTooltipAnchor(input: AnchorInput, placement: "point" | "top"): TooltipAnchor {
  const { active: slot, positioner, measures } = input;
  const context = useChartRoot("Chart.Tooltip");
  const { store, model, id, orientation, root: rootOf, motion, riders } = context;
  const window = model.window;
  const drawn = useRootFrame("Chart.Tooltip");
  const pick = useCartesianPick(context, "Chart.Tooltip");
  // Where the popup rested, which closing forgets.
  const [memory] = useState(createRestMemory);
  // The marks' roof, which the anchor reads at most once per commit.
  const [roofs] = useState(createChartRoof);
  // With Panels each Panel has a value axis of its own, so the popup keeps the plot's top lane.
  const roofed = placement === "point" && orientation === "vertical" && context.panels.length === 0;
  const virtual = useMemo(() => {
    if (slot === null || window === null || drawn === null) return null;
    const surfaceOf = () => chartSurface(rootOf(), id);
    const measure = (): AnchorMeasure =>
      measureCartesianAnchor({
        slot,
        position: slot - window.first,
        frame: drawn.frame,
        metrics: drawn.metrics,
        orientation,
        surface: surfaceOf(),
        roofed: roofed ? rootOf() : null,
        positioner: positioner.current,
        memory,
        roofs,
        motion,
        riders,
      });
    return createVirtualAnchor(measure, surfaceOf);
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- a new `measures` count asks Base UI to place the popup again over marks that drew something new
  }, [slot, window, model, roofed, id, orientation, drawn, rootOf, motion, roofs, measures]);
  // A data update or a resize of the plot moves the popup at once.
  const revision = useMemo(() => ({ model, drawn }), [model, drawn]);
  const forget = useCallback(
    (reason: "moved" | "closed") => {
      // The roof reads the marks again when the popup opens and after every commit.
      roofs.forget();
      if (reason === "closed") memory.clear();
    },
    [roofs, memory]
  );
  // While the popup shows, marks that draw something new, such as a new curve, style or transform,
  // place it again before the browser paints. A tween's frames change the marks too, and its
  // commit already read where they land, so they place the popup again only once the tween ends.
  const watch = useCallback(
    (again: () => void) => {
      const root = rootOf();
      if (!roofed || root === null) return undefined;
      return watchRoof(root, roofs, motion, FRAMES, again);
    },
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- a new model or plot is a new revision, which the tooltip watches again
    [roofed, motion, model, drawn, roofs, rootOf]
  );
  // Whether the pointer entered the popup by moving straight toward it from the active slot. Only
  // that entry freezes the slot, so a scrub that crosses the popup keeps following x. The surface
  // records the last plot position.
  const freezes = (from: ClientPoint, to: ClientPoint, side: string | null): boolean =>
    entersToward(pick(from.x, from.y)?.slot ?? null, store.get().active, from, to, side);
  // The popup touches its anchor, so a pointer that crosses to it never leaves both. Its height
  // stops at the viewport's, where it scrolls.
  const sideOffset = (placed: string, size: { readonly width: number; readonly height: number }) =>
    virtual === null ? 0 : tooltipSideOffset(placed, virtual.placed().box, size, viewportSize());
  // Above or below, the popup moves along x to stay inside the chart Root's box. Base UI applies the
  // offset in the positioner's own pixels, and Floating UI mirrors it in a right-to-left popup, so
  // the client shift is scaled and mirrored back.
  const alignOffset = (placed: string, node: HTMLElement) => {
    if (virtual === null || (placed !== "top" && placed !== "bottom")) return 0;
    const mirror = getComputedStyle(node).direction === "rtl" ? -1 : 1;
    return (virtual.placed().shift / clientScale(node).x) * mirror;
  };
  return { virtual, side: "top", bridge: roofed, revision, forget, watch, freezes, sideOffset, alignOffset };
}

/** Creates a cartesian placer with the given placement preference. */
function cartesianPlacer(placement: "point" | "top"): TooltipPlacer {
  return { useAnchor: (input) => useCartesianTooltipAnchor(input, placement) };
}

/**
 * The cartesian placers, one per `Chart.Tooltip` `anchor`. Both call the same hook, so a change of
 * `anchor` keeps the anchor's state.
 */
export const CARTESIAN_PLACERS = {
  point: cartesianPlacer("point"),
  top: cartesianPlacer("top"),
} as const satisfies Record<"point" | "top", TooltipPlacer>;
