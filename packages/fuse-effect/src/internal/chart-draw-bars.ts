// Each Bar's marks, missing ticks and active overlay, as `DrawPlot` places them.

import {
  barAnchor,
  barAxes,
  barPlacement,
  overlayFills,
} from "@elmeragroup/fuse-core/components/chart/chart-bar-draw";
import type { SideFills } from "@elmeragroup/fuse-core/components/chart/chart-bar-draw";
import type { ChartUpdate } from "@elmeragroup/fuse-core/components/chart/chart-commit";
import type { Placement } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import { commitOf, placementOf } from "@elmeragroup/fuse-core/components/chart/chart-motion-mark";
import type { DrawnCommit } from "@elmeragroup/fuse-core/components/chart/chart-motion-mark";
import { readingPaint } from "@elmeragroup/fuse-core/components/chart/chart-paint";
import { introFor } from "@elmeragroup/fuse-core/components/chart/chart-store";
import { barCellAt, barForm, barGeometry } from "@elmeragroup/fuse-core/components/chart/layout/bar-geometry";
import type { StackPlace } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { valueAt } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { slotIds } from "@elmeragroup/fuse-core/components/chart/layout/slot-keys";
import { overlayJoin } from "@elmeragroup/fuse-core/dom/chart/chart-bar-paths";
import { drawBar, drawOverlay, drawTick } from "@elmeragroup/fuse-core/dom/chart/chart-bar-writers";
import type { BarWriterLook, OverlayLook } from "@elmeragroup/fuse-core/dom/chart/chart-bar-writers";
import { writeAttribute, writeAttributes, writeStyle } from "@elmeragroup/fuse-core/dom/chart/chart-dom";
import type { ActiveSlot, Follower, FollowerCause } from "@elmeragroup/fuse-core/dom/chart/chart-followers";
import { partSelector } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import { stackFloorsOf } from "@elmeragroup/fuse-core/dom/chart/chart-stack-floors";
import { isSVGElement, isSVGElementNamed } from "@elmeragroup/fuse-core/dom/dom-node";

import type { DrawContext } from "./chart-draw-context";
import { seriesElement, writeIntro } from "./chart-draw-context";
import { MARK } from "./chart-marks";
import type { BarPart } from "./chart-parts";
import { markId } from "./chart-parts";
import { barPlace, columnsPlace, fillPrefix, frameOf, plotOf } from "./chart-place";

/**
 * Creates the Bars' drawer: each Bar's marks and missing ticks at each commit, and its active
 * overlay, a follower of the active slot, as React Fuse's `ActiveBar` follows it.
 *
 * @param context - The frame's runtime.
 * @returns The drawer.
 */
export const createBarDrawer = (context: DrawContext) => {
  const { figure, motion, followers, paths, state, commit, ownerToken, memory, writer, forget, intros } =
    context;
  // Each Bar's active overlay, as React Fuse's `ActiveBar` follows the active slot.
  type Overlay = {
    readonly follower: Follower;
    remove: () => void;
    readonly fills: { current: SideFills };
    readonly rest: { current: StackPlace };
    readonly drawn: { current: DrawnCommit | null };
    bar: BarPart;
    /** The look it drew in last, which a move of its stack's floors redraws it in. */
    look: OverlayLook | null;
    /** The stack whose floors it watches, and how it stops watching them. */
    watching: { readonly stack: string; readonly stop: () => void } | null;
  };
  const overlays = new Map<string, Overlay>();
  const overlayId = (bar: Pick<BarPart, "key" | "owner">) => markId("bar-active", bar.owner, bar.key);
  const paintOverlay = (overlay: Overlay, active: ActiveSlot, cause: FollowerCause) => {
    const { bar } = overlay;
    const { derived, plots, phase: drawnPhase } = state();
    const frame = frameOf(derived, plots, bar.owner);
    const element = seriesElement(figure, "bar", bar.owner, bar.key);
    const node = element?.querySelector(partSelector("bar-active")) ?? null;
    if (frame === null || !isSVGElementNamed(node, "polygon")) return;
    const entering = derived.intro !== "none" && !state().reduced && drawnPhase === "waiting";
    const { model } = derived;
    const form = barForm(model, derived.orientation);
    const place =
      form === "path"
        ? columnsPlace(derived, frame, bar, state().chart)
        : barPlace(derived, frame, bar, entering, state().chart);
    if (place === null) return;
    const { series, paint, variant } = place;
    const cell = active === null ? null : barCellAt(model, series, active.slot);
    const target = cell === null ? null : barGeometry(frame, cell, bar.metrics, place.sub, "whole");
    const update = commit()?.update;
    let placement: Placement = { kind: "snap" };
    if (update !== undefined) {
      const next: DrawnCommit = {
        update,
        plot: plotOf(plots, bar.owner),
        frame,
        space: frame.orientation,
      };
      const decidedCommit = commitOf(overlay.drawn.current, next);
      overlay.drawn.current = next;
      if (cause === "commit") placement = placementOf(decidedCommit);
    }
    // The overlay joins what draws its slot: in the element form the bar, its whole geometry with no
    // seam, and in the path form the column, whose base and tip it takes.
    const join =
      cell === null || target === null
        ? undefined
        : overlayJoin(paths, series.seriesIndex, cell.slot, update?.keys[cell.slot] ?? "", target, form);
    if (join !== undefined) placement = { kind: "join", leads: join.leads };
    if (cell === null) {
      writeAttribute(node, "visibility", "hidden");
      return;
    }
    const reading = series.readings[cell.slot];
    const own = readingPaint(paint, reading);
    const projected = cell.slot >= series.projectedFrom;
    const quality = reading?.kind === "reading" && reading.quality !== "measured" ? reading.quality : null;
    writeAttributes(node, {
      visibility: "visible",
      "data-stack-top": cell.stackTop ? "" : null,
      "data-projected": projected ? "" : null,
      "data-quality": quality,
    });
    overlay.fills.current = overlayFills(fillPrefix(state().chart, bar), form, variant, paint, {
      own,
      projected,
    });
    overlay.rest.current = cell.place;
    writeStyle(node, "--chart-bar-paint", own ?? null);
    if (target === null) return;
    const id = overlayId(bar);
    const look: OverlayLook = {
      frame,
      fills: overlay.fills,
      rest: overlay.rest,
      seat:
        series.stack === undefined
          ? null
          : { floors: stackFloorsOf(motion), stack: series.stack, series: series.key },
    };
    overlay.look = look;
    watchFloors(overlay, look);
    motion.place(
      id,
      target,
      writer(
        id,
        () => {
          const found = seriesElement(figure, "bar", bar.owner, bar.key)?.querySelector(
            partSelector("bar-active")
          );
          return isSVGElement(found) ? found : null;
        },
        (shown: SVGElement, drawnLook: OverlayLook, values) => {
          if (isSVGElementNamed(shown, "polygon")) drawOverlay(shown, drawnLook, values);
        },
        () => look
      ),
      placement,
      { axes: barAxes(frame.orientation), owner: ownerToken(bar.owner) }
    );
  };
  /**
   * Redraws the overlay where it rests when its stack's floors change, even while its own numbers
   * rest, as React Fuse's `ActiveBar` watches them.
   */
  const watchFloors = (overlay: Overlay, look: OverlayLook) => {
    const stack = look.seat?.stack ?? null;
    if (overlay.watching?.stack === stack) return;
    overlay.watching?.stop();
    overlay.watching = null;
    if (look.seat === null || stack === null) return;
    const id = overlayId(overlay.bar);
    const stop = look.seat.floors.watch(stack, () => {
      const node = seriesElement(figure, "bar", overlay.bar.owner, overlay.bar.key)?.querySelector(
        partSelector("bar-active")
      );
      const values = motion.drawn(id);
      if (isSVGElementNamed(node, "polygon") && values !== null && overlay.look !== null)
        drawOverlay(node, overlay.look, values);
    });
    overlay.watching = { stack, stop };
  };
  const release = (overlay: Overlay) => {
    overlay.remove();
    overlay.watching?.stop();
    overlay.watching = null;
  };
  const syncOverlays = (bars: readonly BarPart[]) => {
    const keep = new Set(bars.map(overlayId));
    for (const [id, overlay] of overlays) {
      if (keep.has(id)) continue;
      release(overlay);
      forget(id);
      overlays.delete(id);
    }
    for (const bar of bars) {
      const id = overlayId(bar);
      const found = overlays.get(id);
      if (found !== undefined) {
        found.bar = bar;
        continue;
      }
      const overlay: Overlay = {
        follower: { paint: () => undefined, stale: false },
        remove: () => undefined,
        fills: { current: { positive: undefined, negative: undefined } },
        rest: { current: "outer" },
        drawn: { current: null },
        bar,
        look: null,
        watching: null,
      };
      overlay.follower.paint = (active, cause) => {
        paintOverlay(overlay, active, cause);
      };
      overlay.remove = followers.add(overlay.follower);
      overlays.set(id, overlay);
    }
  };

  /** Places each Bar's marks and missing ticks at the commit's numbers. */
  const place = (update: ChartUpdate, placed: Set<string>) => {
    const { derived, parts, plots, chart } = state();
    const entering = derived.intro !== "none" && !state().reduced && state().phase === "waiting";
    const ids = slotIds(derived.model.domain);
    const paired = new Map(ids.map((id, slot) => [id, update.keys[slot] ?? id]));
    // Above 100 slots the columns drawer draws the Bars.
    if (barForm(derived.model, derived.orientation) === "path") return;
    for (const bar of parts.bars) {
      const frame = frameOf(derived, plots, bar.owner);
      if (frame === null) continue;
      const place = barPlace(derived, frame, bar, entering, chart);
      const element = seriesElement(figure, "bar", bar.owner, bar.key);
      if (place === null || element === null) continue;
      const { series, variant } = place;
      const next: DrawnCommit = {
        update,
        plot: plotOf(plots, bar.owner),
        frame,
        space: frame.orientation,
      };
      const owner = ownerToken(bar.owner);
      const axes = barAxes(frame.orientation);
      const intro = introFor(state().phase, update.kind, true);
      for (const drawn of place.bars) {
        const id = markId("bar", bar.owner, bar.key, paired.get(drawn.key) ?? drawn.key);
        placed.add(id);
        const mark = memory(id);
        const decided = commitOf(mark.drawn, next);
        mark.drawn = next;
        if (series.stack !== undefined && mark.seat === null)
          mark.seat = {
            floors: stackFloorsOf(motion),
            mark: id,
            stack: series.stack,
            series: series.key,
          };
        const look: BarWriterLook = { frame, variant, fills: drawn.fills, seat: mark.seat };
        const resolve = () => {
          const found = seriesElement(figure, "bar", bar.owner, bar.key)?.querySelector(
            `[${MARK}="${CSS.escape(drawn.key)}"]`
          );
          return isSVGElement(found) ? found : null;
        };
        if (!intros.has(id)) {
          intros.set(id, intro);
          writeIntro(resolve(), intro);
        }
        motion.place(
          id,
          drawn.geometry,
          writer(id, resolve, drawBar, () => look),
          barPlacement(drawn, decided),
          {
            axes,
            anchor: barAnchor(series.seriesIndex, drawn.cell.slot),
            owner,
          }
        );
      }
      const zero = valueAt(frame, 0);
      const vertical = frame.orientation === "vertical";
      for (const tick of place.missing) {
        const id = markId("missing", bar.owner, bar.key, paired.get(tick.key) ?? tick.key);
        placed.add(id);
        const mark = memory(id);
        const decided = commitOf(mark.drawn, next);
        mark.drawn = next;
        const look = { frame };
        const resolve = () => {
          const found = seriesElement(figure, "bar", bar.owner, bar.key)?.querySelector(
            `[${MARK}="${CSS.escape(`missing:${tick.key}`)}"]`
          );
          return isSVGElement(found) ? found : null;
        };
        motion.place(
          id,
          [tick.span[0], tick.span[1], zero],
          writer(
            id,
            resolve,
            (shown: SVGElement, drawnLook: { frame: typeof frame }, values) => {
              if (isSVGElementNamed(shown, "line")) drawTick(shown, drawnLook, values);
            },
            () => look
          ),
          placementOf(decided),
          { axes: vertical ? ["x", "x", "y"] : ["y", "y", "x"], owner }
        );
      }
    }
  };

  return {
    place,
    syncOverlays,
    dispose: () => {
      for (const overlay of overlays.values()) release(overlay);
    },
  };
};
