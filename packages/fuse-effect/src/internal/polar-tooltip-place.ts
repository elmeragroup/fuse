// Where a polar tooltip's popup rests, as React Fuse's polar anchor places it: in a side lane beside
// the dial, outside the labels past the rim and inside the figure, or below or above the dial, and
// inside the viewport where any lane can hold it. `DrawPolar` runs it after each draw and each change
// of the parts it watches. React Fuse hands the lane's corner to Base UI as a virtual anchor; here the
// kit's pure `Positioning.place` puts the positioner's near edge on the corner at once, so the popup's
// placement hold waits on its content alone, not on a positioner catching up.
import * as Positioning from "effect/ui/kit/Positioning";

import type { MotionHost } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import type { PolarModel } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import { slotLabel } from "@elmeragroup/fuse-core/components/chart/chart-text";
import { sweepBox } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import {
  LANE_PAD,
  LANE_WIDEST,
  laneNeed,
  laneRest,
  laneSide,
  laneWidth,
} from "@elmeragroup/fuse-core/components/chart/layout/polar-lane";
import type { LaneRest, LaneSide } from "@elmeragroup/fuse-core/components/chart/layout/polar-lane";
import { chartSurface, writeStyle } from "@elmeragroup/fuse-core/dom/chart/chart-dom";
import type { PolarFollow } from "@elmeragroup/fuse-core/dom/chart/chart-polar-follow";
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
import type {
  KeyItem,
  LaneLabels,
  LaneNow,
  Scene,
  WidestCache,
} from "@elmeragroup/fuse-core/dom/chart/chart-polar-lane";
import { viewportSize, watchOverflow } from "@elmeragroup/fuse-core/dom/chart/chart-tooltip-popup";
import { isNode } from "@elmeragroup/fuse-core/dom/dom-node";

import type { ActiveSource } from "./chart-model";
import { ownPositioner } from "./chart-own";
import { createPopupHost, createViewGate } from "./tooltip-lifecycle";
import { writePlace } from "./tooltip-position";

/** What a place reads of the polar Root's last draw. */
export type PolarTooltipDrawn = {
  readonly polar: PolarModel;
  /** The chart's own id, which names its surface. */
  readonly chart: string;
  /** The option the tooltip shows, which the in-view gate may keep shut, or null. */
  readonly slot: number | null;
  readonly near: number | null;
  readonly source: typeof ActiveSource.Type | null;
  /** Whether a closing popup still holds its option, which its fade ends. */
  readonly held: boolean;
  /** How the in-view gate holds a default option's popup, which watches the surface unless `"none"`. */
  readonly gate: "none" | "shut" | "open";
  /** The ids the Root's `aria-labelledby` names, its title, which the top lane stays above. */
  readonly labelledBy: string | undefined;
  readonly reduced: boolean;
};

/** What the placement reports to the Root. */
export type PolarTooltipReports = {
  /** The closing popup's fade ended. */
  readonly closed: () => void;
  /** The surface came into view or left it, while the in-view gate applies. */
  readonly saw: (seen: boolean) => void;
};

/** What the popup reads of the Root's angle follower: the angle it shows, and whether it leaps. */
export type PolarTooltipFollow = Pick<PolarFollow, "shown" | "leaps" | "subscribe">;

/** The polar tooltip's placement in one Root, which `DrawPolar` drives. */
export type PolarTooltipPlacement = {
  /** Finds the positioner the last draw shows, places it, and runs the popup's entrance or exit. */
  readonly sync: () => void;
  /** Stops every watch, frame and fade. */
  readonly dispose: () => void;
};

/** Each model's labels, which the widest-content measure caches on, made once per model. */
const labelSets = new WeakMap<PolarModel, LaneLabels>();

/** The labels a model's popup prints: a pie's or a radial chart's items, or a series family's slots. */
const labelsOf = (polar: PolarModel): LaneLabels => {
  const known = labelSets.get(polar);
  if (known !== undefined) return known;
  const { reader } = polar;
  const made: LaneLabels =
    reader.kind === "items"
      ? (() => {
          const { items } = reader.source;
          return {
            window: items.length === 0 ? null : { first: 0, last: items.length - 1 },
            activeLabel: (index: number) => items[index]?.label.text ?? "",
          };
        })()
      : {
          window: reader.context.model.window,
          activeLabel: (index: number) => slotLabel(reader.context, index, undefined).text,
        };
  labelSets.set(polar, made);
  return made;
};

/** The positioner options of a lane: its corner on the anchor, never moved to avoid a collision. */
const laneOptions = (side: LaneSide): Positioning.PlaceOptions =>
  Positioning.resolveOptions(
    {
      side,
      align: "start",
      sideOffset: 0,
      alignOffset: 0,
      collisionAvoidance: { side: "none", align: "none", fallbackAxisSide: "none" },
      collisionPadding: 0,
    },
    { side }
  );

/**
 * Creates the polar tooltip's placement for one Root. A step that changes lane fades the popup in
 * over 120 ms, and a key step changes lane at once. A popup that opens stays transparent until its
 * option has been active at two frame checks, or one after a key, and the scene holds its content,
 * or for six frames at most.
 *
 * @param figure - The Root's figure.
 * @param frame - The frame that holds the Root's parts.
 * @param frames - The document's frames.
 * @param drawn - The Root's last draw.
 * @param reports - Reports a fade's end and the surface's view to the Root.
 * @param follow - The Root's angle follower, which a radar's and a clock's popups ride.
 * @returns The placement.
 */
export const createPolarTooltipPlacement = (
  figure: HTMLElement,
  frame: HTMLElement,
  frames: Pick<MotionHost, "requestFrame" | "cancelFrame">,
  drawn: () => PolarTooltipDrawn,
  reports: PolarTooltipReports,
  follow: PolarTooltipFollow
): PolarTooltipPlacement => {
  const doc = figure.ownerDocument;
  const gate = createViewGate(figure, reports.saw);
  // The popup's own hold is the scene watch below, so holding a popup only watches its overflow.
  const host = createPopupHost(frames, reports.closed, (positioner, popup) => {
    const overflow = watchOverflow(popup);
    return { positioner, popup, stop: () => overflow?.() };
  });
  // The scene, and a count that changes with each measure, which the step below runs again on.
  let scene: Scene | null = null;
  let measured = 0;
  // The widest content the popup has shown on this model, so a shorter readout never sends it back to
  // a lane a longer one left. It resets when the model changes.
  let widest = 0;
  const spread: WidestCache = { current: null };
  let model: PolarModel | null = null;
  // The item a key step moved the popup to, while its placement is pending.
  let keyPlacement: KeyItem | null = null;
  let painted: KeyItem | null = null;
  // The side lane the popup keeps across steps, and the side it last showed, both kept across closes.
  let laneKept: "right" | "left" | null = null;
  let shownSide: LaneSide = "right";
  let lane: LaneNow | null = null;
  let before: LaneSide | null = null;
  let stepKey: string | null = null;
  let fade: Animation | null = null;
  let placing: number | null = null;
  let sizing: number | null = null;
  let sizeStep: (() => void) | null = null;
  let watching: { readonly popup: HTMLElement; readonly watch: MutationObserver } | null = null;
  let sceneWatch: (() => void) | null = null;

  const surfaceOf = () => chartSurface(figure, drawn().chart);

  const measure = () => {
    const { polar, labelledBy } = drawn();
    const dial = laneDialOf(surfaceOf(), sweepBox(polar.sweep));
    if (dial === null) return;
    const node = host.held()?.positioner ?? null;
    const size = { width: node?.offsetWidth ?? 0, height: node?.offsetHeight ?? 0 };
    widest = Math.max(widest, widestContent(popupOf(node), labelsOf(polar), spread));
    scene = measureLaneScene({
      figure,
      dial,
      pops: polar.drawing.kind === "pie",
      labelledBy,
      size,
      content: widest,
    });
    measured += 1;
  };

  /**
   * Measures the scene while the popup shows: on a resize of the figure or the positioner, and on any
   * scroll or viewport resize, once per frame however many arrive.
   */
  const watchScene = (): (() => void) => {
    const view = doc.defaultView;
    let figureSized = false;
    const sizes = new ResizeObserver((entries) => {
      if (entries.some((entry) => entry.target === figure)) {
        if (figureSized) keyPlacement = null;
        figureSized = true;
      }
      measure();
      step();
    });
    sizes.observe(figure);
    const held = host.held();
    if (held !== null) sizes.observe(held.positioner);
    let pending: number | null = null;
    const soon = (event: Event) => {
      if (isNode(event.target) && !event.target.contains(figure)) return;
      keyPlacement = null;
      pending ??= frames.requestFrame(() => {
        pending = null;
        measure();
        step();
      });
    };
    const listening = new AbortController();
    const passive = { passive: true, signal: listening.signal } as const;
    doc.addEventListener("scroll", soon, { ...passive, capture: true });
    view?.addEventListener("resize", soon, passive);
    view?.visualViewport?.addEventListener("resize", soon, passive);
    view?.visualViewport?.addEventListener("scroll", soon, passive);
    return () => {
      sizes.disconnect();
      listening.abort();
      if (pending !== null) frames.cancelFrame(pending);
    };
  };

  const sizeSoon = () => {
    sizing ??= frames.requestFrame(() => {
      sizing = null;
      sizeStep?.();
    });
  };

  /** Watches the open popup's content, which a custom label can change while the item stays. */
  const watchContent = (popup: HTMLElement | null) => {
    if (watching?.popup === popup) return;
    watching?.watch.disconnect();
    watching = null;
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
    watching = { popup, watch };
  };

  const stopSizing = () => {
    watchContent(null);
    if (sizing !== null) frames.cancelFrame(sizing);
    sizing = null;
  };

  /** Whether the scene already holds the popup's content as it is now. */
  const caughtUp = (): boolean => {
    const now = lane;
    const popup = popupOf(host.held()?.positioner ?? null);
    if (now === null || popup === null || popup.textContent === "") return false;
    return widestContent(popup, labelsOf(drawn().polar), spread) <= now.scene.content;
  };

  /**
   * Keeps an opening popup transparent, letting the pointer through, until its option has been active
   * at `needed` frame checks in a row and the scene holds its content, or for `PLACE_FRAMES`.
   */
  const hold = (popup: HTMLElement, needed: number) => {
    if (placing !== null) frames.cancelFrame(placing);
    fade?.cancel();
    fade = null;
    atOnce(popup, () => writeStyle(popup, "opacity", "0"));
    writeStyle(popup, "pointer-events", "none");
    let count = 0;
    let survived = 0;
    const check = () => {
      count += 1;
      if (drawn().slot === null) {
        placing = null;
        writeStyle(popup, "pointer-events", null);
        return;
      }
      survived += 1;
      if (survived >= needed && (caughtUp() || count >= PLACE_FRAMES)) {
        placing = null;
        // A key that took over during a pointer's hold shows the popup at once, with no fade.
        if (drawn().source === "keyboard") atOnce(popup, () => writeStyle(popup, "opacity", null));
        else writeStyle(popup, "opacity", null);
        writeStyle(popup, "pointer-events", null);
        return;
      }
      placing = frames.requestFrame(check);
    };
    placing = frames.requestFrame(check);
  };

  /** Puts the positioner's near edge on the lane's corner, as Base UI puts it on the virtual anchor. */
  const position = (positioner: HTMLElement, popup: HTMLElement, placed: LaneRest) => {
    const { polar } = drawn();
    const dial = laneDialOf(surfaceOf(), sweepBox(polar.sweep));
    if (dial === null) return;
    const corner = laneCorner(placed);
    const viewport = { x: 0, y: 0, ...viewportSize() };
    const bounds = figure.getBoundingClientRect();
    const result = Positioning.place({
      anchor: { x: dial.center.x + corner.x, y: dial.center.y + corner.y, width: 0, height: 0 },
      popup: { width: positioner.offsetWidth, height: positioner.offsetHeight },
      arrow: null,
      boundary: { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height },
      anchorClip: viewport,
      rtl: getComputedStyle(positioner).direction === "rtl",
      options: laneOptions(placed.side),
    });
    writePlace(positioner, popup, result);
  };

  /** Places the popup for the Root's last draw, as React Fuse's anchor renders and lays out. */
  const step = () => {
    const now = drawn();
    const { polar } = now;
    const positioner = host.held()?.positioner ?? null;
    const popup = host.held()?.popup ?? null;
    if (polar !== model) {
      const changed = model !== null;
      model = polar;
      widest = 0;
      keyPlacement = null;
      if (changed && sceneWatch !== null) measure();
    }
    const angle = now.slot === null ? null : (polar.ray(now.slot, now.near)?.angle ?? null);
    const open = angle !== null && positioner !== null;
    if (open && sceneWatch === null) {
      sceneWatch = watchScene();
      measure();
    } else if (!open && sceneWatch !== null) {
      sceneWatch();
      sceneWatch = null;
    }
    // A radial chart's ray jumps between unrelated angles as the pointer crosses rings, so its popup
    // keeps the lane it opened in. A clock's and a radar's popups turn with the hand.
    const kind = polar.drawing.kind;
    const keepsLane = kind === "radial";
    const turns = kind === "clock" || kind === "radar";
    const preferred =
      angle === null ? null : keepsLane && laneKept !== null ? laneKept : laneSide(angle, laneKept);
    if (preferred !== null) laneKept = preferred;
    const box = sweepBox(polar.sweep);
    // A scene measured before the positioner had a box holds no size for the popup. A lane chosen
    // from it would lay the popup out at its 128 px floor, and `keep` could then hold the lane that
    // taller layout fits. So the popup takes no lane until a measure sees the positioner laid out
    // with its content, as React Fuse's first measure does.
    const placed =
      angle === null || preferred === null || scene === null || scene.size.height === 0
        ? null
        : laneRest({
            angle,
            side: preferred,
            dial: laneOrigin(scene, box),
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
    if (placed !== null) shownSide = placed.side;
    const side: LaneSide = placed?.side ?? shownSide;
    const room = placed?.room ?? null;
    const width = placed === null ? null : placed.box.right - placed.box.left;
    const key = [
      angle,
      side,
      room,
      width,
      placed?.bounds.top,
      placed?.bounds.bottom,
      placed?.bounds.left,
      placed?.bounds.right,
      measured,
      positioner === null,
    ].join(" ");
    if (key === stepKey) return;
    stepKey = key;
    // A closing popup keeps its place, its width and its lane while it fades out.
    if (angle === null) {
      before = null;
      stopSizing();
      const running = fade;
      fade = null;
      if (running !== null) handOver(running, popup);
      return;
    }
    const was = before;
    // A popup that opens before it has a lane counts as opening when it takes its first lane, so
    // it gets the opening hold and no lane fade.
    before = was === null && placed === null ? null : side;
    const opening = was === null;
    const switched = was !== null && was !== side;
    const last = lane;
    // Only a side lane's popup rides the follower, so only there does a leap fade it in.
    const leaped =
      turns &&
      (side === "right" || side === "left") &&
      (last === null || last.angle !== angle) &&
      follow.leaps();
    const holds =
      switched || leaped || (last !== null && last.holds && (last.angle === angle || follow.leaps()));
    if (scene !== null)
      lane = {
        angle,
        side,
        scene,
        bounds: placed === null ? scene.bounds : placed.bounds,
        holds,
        turns,
        size: lane?.size ?? scene.size,
      };
    // The positioner takes the popup's one width in its lane, so new text never changes its width.
    if (positioner !== null && width !== null) writeStyle(positioner, "width", `${width.toFixed(2)}px`);
    if (positioner !== null && popup !== null && placed !== null) position(positioner, popup, placed);
    shiftPopup(positioner, lane, follow.shown());
    // The step's new content is measured in the next frame, before it paints.
    sizeStep = () => {
      const node = host.held()?.positioner ?? null;
      const resting = lane;
      if (node === null || resting === null) return;
      lane = { ...resting, size: { width: node.offsetWidth, height: node.offsetHeight } };
      shiftPopup(node, lane, follow.shown());
      const shown = popupOf(node);
      widest = Math.max(widest, widestContent(shown, labelsOf(drawn().polar), spread));
      const content = widest;
      const across = resting.side === "bottom" || resting.side === "top";
      const outgrows = !across && room !== null && laneNeed(content + LANE_PAD) > room;
      // A row wider than any the popup has shown widens it before this frame paints.
      if (room !== null && width !== null && content > width)
        writeStyle(node, "width", `${laneWidth(room, content, across ? room : LANE_WIDEST).toFixed(2)}px`);
      if (outgrows || (width !== null && content > width)) {
        if (scene !== null && scene.content < content) {
          scene = { ...scene, content };
          measured += 1;
          step();
        }
      } else if (room !== null && width !== null && shown !== null && shown.textContent !== "")
        keyPlacement = null;
    };
    sizeSoon();
    watchContent(popup);
    // A key step's lane change lands at once, with no fade.
    if ((switched || leaped) && popup !== null && !now.reduced && keyPlacement === null) {
      fade?.cancel();
      fade = popup.animate([{ opacity: LANE_FADE_FROM }, { opacity: 1 }], LANE_FADE);
    }
    if (opening && popup !== null) hold(popup, now.source === "keyboard" ? 1 : 2);
  };

  /** Notes a step of the shown option: a key step's placement is pending until a measure settles it. */
  const stepped = () => {
    const { slot, near, source } = drawn();
    const item = slot === null ? null : { slot, near };
    const last = painted;
    painted = item;
    if (item === null || (item.slot === last?.slot && item.near === last.near)) return;
    if (source === "pointer") keyPlacement = null;
    if (source !== "keyboard") return;
    keyPlacement = item;
    fade?.cancel();
    fade = null;
  };

  const unfollow = follow.subscribe((shown) => shiftPopup(host.held()?.positioner ?? null, lane, shown));

  return {
    sync: () => {
      const now = drawn();
      gate.sync(now.gate, now.chart);
      stepped();
      if (host.bind(ownPositioner(figure, frame), now.held)) {
        // A new positioner starts a fresh scene watch and a fresh open.
        sceneWatch?.();
        sceneWatch = null;
        before = null;
        stepKey = null;
      }
      if (host.held() === null) return;
      host.transition();
      step();
    },
    dispose: () => {
      unfollow();
      gate.dispose();
      sceneWatch?.();
      stopSizing();
      if (placing !== null) frames.cancelFrame(placing);
      fade?.cancel();
      host.dispose();
    },
  };
};
