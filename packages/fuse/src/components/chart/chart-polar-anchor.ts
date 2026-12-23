"use client";

/**
 * Where a polar tooltip rests. The popup sits in a side lane beside the dial, outside the labels
 * past the rim and inside the Root's figure, centered on the active ray's height at the rim, or
 * below or above the dial, and every lane stays inside the viewport where any lane can hold it
 * (`laneRest`). The scene is measured again on a resize of the figure, the popup or the viewport
 * and on any scroll, once per frame, so a scroll or a resize moves the popup to a lane that fits. A
 * step moves it with the Root's angle follower: the popup rests at the target ray's height and
 * shows the follower's height through a vertical `translate`, so the popup, the hand and the dots
 * move as one. A pointer step that changes lane fades the popup in over 120 ms instead of
 * traveling, and so does one that leaps across the dial faster than the pointer's pace. A key step
 * changes lane at once. A side lane takes the popup only when its room holds the popup's content,
 * so no value is cut; the positioner takes the lane's width, and the popup fills it, so new text
 * never makes Base UI place it again. A popup stays transparent until Base UI has placed it in its
 * lane and its item has been active at two frame checks, or one after a key opened it, so its first
 * frame never paints elsewhere. A pointer that moves toward the popup past the rim, inside the
 * triangle from where it left the plot to the popup's near edge, keeps the active part.
 */
import { use, useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";

import {
  inTriangle,
  LANE_PAD,
  LANE_WIDEST,
  laneNeed,
  laneRest,
  laneSide,
  laneWidth,
  nearEdge,
} from "@elmeragroup/fuse-core/components/chart/layout/polar-lane";
import type { LaneSide } from "@elmeragroup/fuse-core/components/chart/layout/polar-lane";
import { chartSurface, writeStyle } from "@elmeragroup/fuse-core/dom/chart/chart-dom";
import {
  atOnce,
  changesContent,
  handOver,
  LANE_FADE,
  LANE_FADE_FROM,
  laneCorner,
  laneDialOf,
  laneOrigin,
  measureLaneScene,
  PLACE_FRAMES,
  popupOf,
  shiftPopup,
  widestContent,
} from "@elmeragroup/fuse-core/dom/chart/chart-polar-lane";
import type { KeyItem, LaneNow, Scene, WidestLabel } from "@elmeragroup/fuse-core/dom/chart/chart-polar-lane";
import type { AnchorMeasure, ClientPoint } from "@elmeragroup/fuse-core/dom/chart/chart-tooltip-anchor";
import type { GlideRoute } from "@elmeragroup/fuse-core/dom/chart/chart-tooltip-glide";

import { useChartFollower } from "./chart-followers";
import { PolarContext } from "./chart-polar-context";
import { useChartReadout } from "./chart-readout";
import type { AnchorInput, TooltipAnchor } from "./chart-readout-port";
import { useChartStore } from "./chart-store";

const STRAIGHT: GlideRoute = { kind: "straight" };

/**
 * Base UI's virtual anchor for a measure. `placed` returns the measure Base UI read last, or a fresh
 * one before Base UI has read any. It lives outside the component because it keeps that measure
 * between calls, which runs after render.
 */
function measuredAnchor(measure: () => AnchorMeasure, contextElement: () => HTMLElement | null) {
  let latest: AnchorMeasure | null = null;
  return {
    getBoundingClientRect: () => {
      latest = measure();
      return latest.box;
    },
    get contextElement() {
      return contextElement() ?? undefined;
    },
    placed: () => latest ?? measure(),
  };
}

/**
 * A polar Root's tooltip anchor in a side lane.
 *
 * @param input - The tooltip's active option, positioner and measure count.
 * @returns The anchor.
 */
export function usePolarTooltipAnchor(input: AnchorInput): TooltipAnchor {
  const polar = use(PolarContext);
  if (polar === null)
    throw new Error("A polar Tooltip renders inside its polar Root, which provides the context.");
  const { model, kernel, box, motion, labelledBy } = polar;
  const readout = useChartReadout("Chart.Tooltip");
  const spread = useRef<WidestLabel | null>(null);
  const { active, positioner, measures } = input;
  const near = useChartStore(kernel.store, (snapshot) => snapshot.near);
  const ray = active === null ? null : model.ray(active, near);
  const angle = ray?.angle ?? null;
  const { root, id } = kernel;
  const surfaceOf = useCallback(() => chartSurface(root(), id), [root, id]);
  /** The dial's center and CSS pixels per unit of the outer radius, in client pixels. */
  const dialOf = useCallback(() => laneDialOf(surfaceOf(), box), [surfaceOf, box]);
  const [scene, setScene] = useState<Scene | null>(null);
  // The widest content the popup has shown on this model, so a shorter readout never sends it back
  // to a lane a longer one left, and the lane never flips from step to step or between opens. It
  // resets when the model changes.
  const widest = useRef(0);
  // The item a key step moved the popup to, while its placement is pending. The new content may
  // need another lane, which a measure finds a frame or more later, and that lane change lands at
  // once. A settled measure ends it. So do a pointer step, a data update, a scroll, a resize and a
  // change of the visual viewport, whose lane changes fade.
  const keyPlacement = useRef<KeyItem | null>(null);
  useLayoutEffect(() => {
    widest.current = 0;
    keyPlacement.current = null;
  }, [model]);
  const open = angle !== null;
  // The scene is measured when the popup opens, on every measure tick and whenever the figure or
  // the popup changes size.
  useLayoutEffect(() => {
    if (!open) return undefined;
    // The first layout effect can run before the figure ref attaches. Read it again when the
    // positioner reports its size.
    let figure: HTMLElement | null = null;
    // The observer reports each target once as it starts; the figure's later reports are resizes.
    let figureSized = false;
    const sizes = new ResizeObserver((entries) => {
      if (entries.some((entry) => entry.target === figure)) {
        if (figureSized) keyPlacement.current = null;
        figureSized = true;
      }
      measure();
    });
    const measure = (): void => {
      if (figure === null) {
        figure = root();
        if (figure !== null) sizes.observe(figure);
      }
      const dial = dialOf();
      const node = positioner.current;
      if (dial === null || figure === null) return;
      const size = { width: node?.offsetWidth ?? 0, height: node?.offsetHeight ?? 0 };
      const popup = popupOf(node);
      widest.current = Math.max(widest.current, widestContent(popup, readout, spread));
      setScene(
        measureLaneScene({
          figure,
          dial,
          pops: model.drawing.kind === "pie",
          labelledBy,
          size,
          content: widest.current,
        })
      );
    };
    if (positioner.current !== null) sizes.observe(positioner.current);
    measure();
    // A scroll of any ancestor and a resize of the viewport move the chart against the viewport
    // without resizing it, so they measure again too, once per frame however many arrive. One
    // captured listener on the document hears every scroll container's scroll, and a scroll of an
    // element that does not hold the chart, such as the popup's own overflow, cannot move it. The
    // visual viewport's events target no node, so they always measure.
    let pending: number | null = null;
    const soon = (event: Event): void => {
      if (figure !== null && event.target instanceof Node && !event.target.contains(figure)) return;
      keyPlacement.current = null;
      pending ??= requestAnimationFrame(() => {
        pending = null;
        measure();
      });
    };
    const passive = { passive: true } as const;
    document.addEventListener("scroll", soon, { capture: true, passive: true });
    window.addEventListener("resize", soon, passive);
    window.visualViewport?.addEventListener("resize", soon, passive);
    window.visualViewport?.addEventListener("scroll", soon, passive);
    return () => {
      sizes.disconnect();
      document.removeEventListener("scroll", soon, { capture: true });
      window.removeEventListener("resize", soon);
      window.visualViewport?.removeEventListener("resize", soon);
      window.visualViewport?.removeEventListener("scroll", soon);
      if (pending !== null) cancelAnimationFrame(pending);
    };
  }, [open, measures, dialOf, root, positioner, readout, model, labelledBy]);
  // The lane the popup is in, kept across steps until the ray turns 20° into the other half.
  // A radial chart's ray is a ring's value end, which jumps between unrelated angles as the pointer
  // crosses rings, so its popup keeps the lane it opened in until it closes. A pie's or a radial
  // chart's ray steps from one slice or ring to another rather than turning with the pointer, so
  // their popups rest at the dial's height in their lane, a readout beside the dial, instead of
  // sweeping the lane on every step; a clock's and a radar's turn with the hand.
  const keepsLane = model.drawing.kind === "radial";
  const turns = model.drawing.kind === "clock" || model.drawing.kind === "radar";
  const [held, setHeld] = useState<"right" | "left" | null>(null);
  const preferred = angle === null ? null : keepsLane && held !== null ? held : laneSide(angle, held);
  // The lane outlives a close, so a popup that reopens a moment later, as a pointer crosses from one
  // ring or slice to the next, takes the same side.
  if (preferred !== null && preferred !== held) setHeld(preferred);
  const origin = scene === null ? null : laneOrigin(scene, box);
  // A closing popup keeps the lane it showed in while it fades out, and an open one keeps its bottom
  // or top lane while that lane still fits, so a scroll or a resize moves it only when it must.
  const [shownSide, setShownSide] = useState<LaneSide>("right");
  const placed =
    angle === null || preferred === null || scene === null || origin === null
      ? null
      : laneRest({
          angle,
          side: preferred,
          dial: origin,
          labels: scene.labels,
          controls: scene.controls,
          size: scene.size,
          bounds: scene.bounds,
          content: scene.content,
          viewportBottom: scene.viewportBottom,
          viewportTop: scene.viewportTop,
          viewportLeft: scene.viewportLeft,
          viewportRight: scene.viewportRight,
          title: scene.title,
          keep: shownSide,
        });
  if (placed !== null && placed.side !== shownSide) setShownSide(placed.side);
  const side: LaneSide = placed?.side ?? shownSide;
  const room = placed?.room ?? null;
  // The popup's one width in its lane, and the highest and lowest its middle may ride, the lane's
  // bounds cut to the viewport, kept as numbers so the effects below run when they change and not on
  // every render.
  const width = placed === null ? null : placed.box.right - placed.box.left;
  const ceiling = placed?.bounds.top ?? null;
  const floor = placed?.bounds.bottom ?? null;
  const leftEdge = placed?.bounds.left ?? null;
  const rightEdge = placed?.bounds.right ?? null;
  // The anchor is the lane's corner, relative to the dial's center: a side lane's inner edge at the
  // dial's own height, the bottom lane's top or the top lane's bottom, at its bounds' left; Base UI
  // puts a top-lane popup's bottom edge on it. It never moves on a step, so
  // Base UI places the popup again only when its lane changes, and `shiftPopup` places it within.
  const laneAt = placed === null ? null : laneCorner(placed);
  const anchorX = laneAt?.x ?? null;
  const anchorY = laneAt?.y ?? null;
  // Where Base UI should put the positioner's near edge, in client pixels, read by the check that
  // keeps a newly opened popup transparent until it is there.
  const corner = useRef<{ readonly side: LaneSide; readonly x: number; readonly y: number } | null>(null);
  useLayoutEffect(() => {
    corner.current = anchorX === null || anchorY === null ? null : { side, x: anchorX, y: anchorY };
  }, [side, anchorX, anchorY]);
  const virtual = useMemo(() => {
    if (anchorX === null || anchorY === null) return null;
    const measure = (): AnchorMeasure => {
      const dial = dialOf();
      if (dial === null) return { box: new DOMRect(), shift: 0, route: STRAIGHT };
      return {
        box: new DOMRect(dial.center.x + anchorX, dial.center.y + anchorY, 0, 0),
        shift: 0,
        route: STRAIGHT,
      };
    };
    return measuredAnchor(measure, surfaceOf);
  }, [anchorX, anchorY, dialOf, surfaceOf]);
  // The follower's angle, shown as the popup's vertical offset from the target ray's height.
  const lane = useRef<LaneNow | null>(null);
  const before = useRef<LaneSide | null>(null);
  const sizing = useRef<number | null>(null);
  /** The latest step's content measure, which runs in the next frame once per frame. */
  const sizeStep = useRef<(() => void) | null>(null);
  const sizeSoon = useCallback((): void => {
    sizing.current ??= requestAnimationFrame(() => {
      sizing.current = null;
      sizeStep.current?.();
    });
  }, []);
  /**
   * The watch on the open popup's content. A custom label can print other content while the active
   * item and the angle stay, such as a series name on a radar spoke as the focus moves between
   * series, and the popup measures that content in the next frame.
   */
  const watching = useRef<{ readonly popup: HTMLElement; readonly watch: MutationObserver } | null>(null);
  const watchContent = useCallback(
    (popup: HTMLElement | null): void => {
      if (watching.current?.popup === popup) return;
      watching.current?.watch.disconnect();
      watching.current = null;
      if (popup === null) return;
      const watch = new MutationObserver((records) => {
        if (changesContent(records)) sizeSoon();
      });
      watch.observe(popup, {
        childList: true,
        subtree: true,
        characterData: true,
        characterDataOldValue: true,
      });
      watching.current = { popup, watch };
    },
    [sizeSoon]
  );
  /**
   * Ends the content watch and drops a queued measure, and clears both, so a popup that opens again
   * starts a fresh watch. A close ends them, and so does the anchor's teardown. A Suspense boundary
   * that hides the Tooltip runs that teardown while the popup stays in the page, and reveals the
   * same popup.
   */
  const stopSizing = useCallback((): void => {
    watchContent(null);
    if (sizing.current !== null) cancelAnimationFrame(sizing.current);
    sizing.current = null;
  }, [watchContent]);
  const placing = useRef<number | null>(null);
  // The watch for a popup that an open is waiting on. Base UI mounts the popup in a commit of its
  // own, and the watch's callback runs in the microtask after it, so the hold starts before the
  // popup first paints.
  const mounting = useRef<MutationObserver | null>(null);
  /**
   * The lane fade that runs, which a close, a new open, the next fade or a key step cancels: a script
   * animation composites above the popup's CSS exit and its hold, so it would run out its 120 ms over
   * either.
   */
  const fade = useRef<Animation | null>(null);
  // The item the follower painted last, so a key step that stays on it moves nothing.
  const painted = useRef<KeyItem | null>(null);
  useChartFollower("Chart.Tooltip", (active, cause) => {
    const item = active === null ? null : { slot: active.slot, near: active.near };
    const last = painted.current;
    if (cause === "glide-step") keyPlacement.current = null;
    if (cause === "snap-step" && item !== null && (item.slot !== last?.slot || item.near !== last.near))
      keyPlacement.current = item;
    painted.current = item;
    // A key step lands at once, so it ends a lane fade a pointer step started, even on the item the
    // pointer already made active, which no layout effect below sees.
    if (cause !== "snap-step") return;
    fade.current?.cancel();
    fade.current = null;
  });
  useLayoutEffect(
    () => () => {
      stopSizing();
      if (placing.current === null && mounting.current === null) return;
      // A Suspense boundary that hides the Tooltip while it opens reveals the same popup, still
      // transparent. The reveal must count as an open again, so a new hold shows it once it is placed.
      if (placing.current !== null) cancelAnimationFrame(placing.current);
      placing.current = null;
      mounting.current?.disconnect();
      mounting.current = null;
      before.current = null;
    },
    [stopSizing]
  );
  /**
   * Whether the scene already holds the popup's content as it is now, so the lane it sits in is the
   * one that content needs. Content that a measure has not caught up with may still send it on.
   */
  const caughtUp = useCallback((): boolean => {
    const now = lane.current;
    const popup = popupOf(positioner.current);
    if (now === null || popup === null || popup.textContent === "") return false;
    return widestContent(popup, readout, spread) <= now.scene.content;
  }, [positioner, readout]);
  /**
   * Whether Base UI has put the positioner's near edge on the lane's corner: a side lane's inner edge,
   * the bottom lane's top or the top lane's bottom, within a pixel.
   */
  const onLane = useCallback((): boolean => {
    const node = positioner.current;
    const want = corner.current;
    const dial = dialOf();
    if (node === null || want === null || dial === null) return false;
    const rect = node.getBoundingClientRect();
    const at =
      want.side === "right"
        ? rect.left - (dial.center.x + want.x)
        : want.side === "left"
          ? rect.right - (dial.center.x + want.x)
          : want.side === "bottom"
            ? rect.top - (dial.center.y + want.y)
            : rect.bottom - (dial.center.y + want.y);
    return Math.abs(at) <= 1;
  }, [positioner, dialOf]);
  // A popup that opens stays transparent, and lets the pointer through, until Base UI has placed
  // it in its lane, so its first frame never paints or takes the pointer elsewhere. It shows only
  // once an item has been active in the Root's store at two frame checks in a row: the store is the
  // live state the pick writes, but the first check can run in the open's own frame, before a
  // flick's close, or before a close that lands after it in the next frame, so one check is not
  // enough. A popup shows once its item has survived a full frame, at most a frame later than it
  // would have; a popup that follows the pointer on to another item is still open, and shows.
  // Every open starts a fresh hold, so a close and a reopen between two checks count again. A key
  // opens no flick, so a popup a key opened shows after one check. Either way the popup shows only
  // once the scene holds the content it shows and Base UI has placed it in the lane that content
  // needs, or after `PLACE_FRAMES`.
  const hold = useCallback(
    (popup: HTMLElement, needed: number): void => {
      if (placing.current !== null) cancelAnimationFrame(placing.current);
      fade.current?.cancel();
      fade.current = null;
      // The hold writes 0 at once, so a reopen during the exit never carries a visible popup to its
      // new lane. The release then fades it in through the overlay's opacity transition, except
      // after a key, which shows it at once.
      atOnce(popup, () => writeStyle(popup, "opacity", "0"));
      writeStyle(popup, "pointer-events", "none");
      let frames = 0;
      let survived = 0;
      const check = (): void => {
        frames += 1;
        // A popup whose item closed during the hold was never shown, so it stays transparent and
        // only lets the pointer through again; the next open's hold writes both.
        if (kernel.store.get().active === null) {
          placing.current = null;
          writeStyle(popup, "pointer-events", null);
          return;
        }
        survived += 1;
        if (survived >= needed && ((caughtUp() && onLane()) || frames >= PLACE_FRAMES)) {
          placing.current = null;
          // A key that took over during a pointer's hold shows the popup at once, with no fade.
          if (kernel.store.get().source === "keyboard")
            atOnce(popup, () => writeStyle(popup, "opacity", null));
          else writeStyle(popup, "opacity", null);
          writeStyle(popup, "pointer-events", null);
          return;
        }
        placing.current = requestAnimationFrame(check);
      };
      placing.current = requestAnimationFrame(check);
    },
    [kernel, caughtUp, onLane]
  );
  const holdOnMount = useCallback(
    (needed: number): void => {
      mounting.current?.disconnect();
      const watch = new MutationObserver(() => {
        const popup = popupOf(positioner.current);
        if (popup === null) return;
        watch.disconnect();
        mounting.current = null;
        watchContent(popup);
        hold(popup, needed);
      });
      watch.observe(document.body, { childList: true, subtree: true });
      mounting.current = watch;
    },
    [positioner, hold, watchContent]
  );
  useLayoutEffect(() => {
    // A closing popup keeps its place, its width and its lane while it fades out, from the opacity it
    // reached. The overlay's opacity transition retargets from wherever an entrance has got to, so a
    // close mid-entrance fades out from there on its own.
    if (angle === null) {
      before.current = null;
      mounting.current?.disconnect();
      mounting.current = null;
      // A measure queued before the close would widen the popup as it fades out.
      stopSizing();
      const running = fade.current;
      fade.current = null;
      if (running !== null) handOver(running, popupOf(positioner.current));
      return;
    }
    // A change of lane fades the popup in where it rests, instead of carrying it across the dial, and
    // it holds there until the next step. So does a step that leaps across the dial, which holds
    // there until the follower stops leaping.
    const was = before.current;
    before.current = side;
    const opening = was === null;
    const switched = was !== null && was !== side;
    const last = lane.current;
    // Only a side lane's popup rides the follower, so only there does a leap fade it in; the bottom
    // and top lanes' never move, and their content swaps in place.
    const leaped =
      turns &&
      (side === "right" || side === "left") &&
      (last === null || last.angle !== angle) &&
      kernel.follow.leaps();
    const holds =
      switched || leaped || (last !== null && last.holds && (last.angle === angle || kernel.follow.leaps()));
    if (scene !== null)
      lane.current = {
        angle,
        side,
        scene,
        bounds:
          ceiling === null || floor === null || leftEdge === null || rightEdge === null
            ? scene.bounds
            : { top: ceiling, bottom: floor, left: leftEdge, right: rightEdge },
        holds,
        turns,
        size: lane.current?.size ?? scene.size,
      };
    shiftPopup(positioner.current, lane.current, kernel.follow.shown());
    // The step's new content is measured in this frame's animation callback, before it paints, with
    // the frame's own style pass instead of a forced one in the pointer's event.
    sizeStep.current = () => {
      const node = positioner.current;
      const now = lane.current;
      if (node === null || now === null) return;
      lane.current = { ...now, size: { width: node.offsetWidth, height: node.offsetHeight } };
      shiftPopup(node, lane.current, kernel.follow.shown());
      // Content wider than any the popup has shown widens it once, and content that outgrows its
      // side lane sends it to a lane that holds it.
      const popup = popupOf(node);
      widest.current = Math.max(widest.current, widestContent(popup, readout, spread));
      const content = widest.current;
      const across = now.side === "bottom" || now.side === "top";
      const outgrows = !across && room !== null && laneNeed(content + LANE_PAD) > room;
      // A row wider than any the popup has shown widens it before this frame paints, so the row
      // never wraps for a frame while the scene catches up.
      if (room !== null && width !== null && content > width)
        writeStyle(node, "width", `${laneWidth(room, content, across ? room : LANE_WIDEST).toFixed(2)}px`);
      if (outgrows || (width !== null && content > width))
        setScene((last) => (last === null || last.content >= content ? last : { ...last, content }));
      // A measure that could move the popup, with its content, its lane's room and its width all
      // known, and keeps the scene settles a key step's placement.
      else if (room !== null && width !== null && popup !== null && popup.textContent !== "")
        keyPlacement.current = null;
    };
    sizeSoon();
    const node = positioner.current;
    const popup = popupOf(node);
    watchContent(popup);
    // The positioner takes the popup's one width in its lane, its widest content within the room,
    // and the popup fills it, so new text never changes its width, its edges never move from step
    // to step, and Base UI never moves it a frame later; a label longer than the lane wraps. A
    // closing popup keeps the width it showed.
    if (node !== null && width !== null) writeStyle(node, "width", `${width.toFixed(2)}px`);
    // A key step's lane change lands at once, with no fade.
    if ((switched || leaped) && popup !== null && !motion.reduced() && keyPlacement.current === null) {
      fade.current?.cancel();
      fade.current = popup.animate([{ opacity: LANE_FADE_FROM }, { opacity: 1 }], LANE_FADE);
    }
    if (opening) {
      // A key's open needs no second check: no flick can close it within the frame.
      const needed = kernel.store.get().source === "keyboard" ? 1 : 2;
      if (popup === null) holdOnMount(needed);
      else hold(popup, needed);
    }
  }, [
    angle,
    side,
    room,
    width,
    ceiling,
    floor,
    leftEdge,
    rightEdge,
    scene,
    turns,
    kernel,
    positioner,
    motion,
    hold,
    holdOnMount,
    readout,
    sizeSoon,
    stopSizing,
    watchContent,
  ]);
  useLayoutEffect(
    () =>
      kernel.follow.subscribe((shown) => {
        shiftPopup(positioner.current, lane.current, shown);
      }),
    [kernel.follow, positioner]
  );
  // New data moves the popup at once.
  const revision = useMemo(() => ({ model }), [model]);
  const forget = useCallback(() => undefined, []);
  const watch = useCallback(() => undefined, []);
  const freezes = (from: ClientPoint, to: ClientPoint): boolean => {
    const node = positioner.current;
    if (node === null) return false;
    const rect = node.getBoundingClientRect();
    const [a, b] = nearEdge(from, rect);
    return inTriangle(to, from, a, b);
  };
  return {
    virtual,
    side,
    bridge: false,
    revision,
    forget,
    watch,
    freezes,
    sideOffset: () => 0,
    alignOffset: () => 0,
  };
}
