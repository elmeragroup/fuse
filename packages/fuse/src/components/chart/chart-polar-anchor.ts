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
  laneY,
  nearEdge,
} from "@elmeragroup/fuse-core/components/chart/layout/polar-lane";
import type { LaneBox, LaneDial, LaneSide } from "@elmeragroup/fuse-core/components/chart/layout/polar-lane";
import { writeStyle } from "@elmeragroup/fuse-core/dom/chart/chart-dom";
import { defaultLabelText, partSelector } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import type { AnchorMeasure, ClientPoint } from "@elmeragroup/fuse-core/dom/chart/chart-tooltip-anchor";
import type { GlideRoute } from "@elmeragroup/fuse-core/dom/chart/chart-tooltip-glide";

import { useChartFollower } from "./chart-followers";
import { PolarContext } from "./chart-polar-context";
import { useChartReadout } from "./chart-readout";
import type { AnchorInput, ChartReadout, TooltipAnchor } from "./chart-readout-port";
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
 * The labels a lane stays outside of, past the rim: angle, outside pie, Now, reference, value and
 * ring-value labels, such as a radar's "200" hanging below the rim at 6 o'clock.
 */
const LABELS = [
  partSelector(
    "clock-angle-label",
    "radar-angle-label",
    "pie-label",
    "value-label",
    "clock-value-label",
    "reference-label",
    "clock-radius-label",
    "radar-radius-label"
  ),
  `${partSelector("clock-now")} [data-part="label"]`,
  `${partSelector("clock-reference-line")} [data-part="label"]`,
  `${partSelector("clock-reference-area")} [data-part="label"]`,
].join(", ");

/**
 * The Root's own controls, which the bottom lane rests below and a side lane above, so the popup
 * never covers the control a pointer reaches for next.
 */
const CONTROLS = partSelector("legend", "legend-toggle-group", "table-toggle");

/** How a lane switch fades the popup in. */
const LANE_FADE = { duration: 120, easing: "cubic-bezier(0.23, 1, 0.32, 1)" } as const;

/**
 * The opacity a lane change or a leap fades the popup in from: never blank, so the readout never
 * blinks out between two items.
 */
const LANE_FADE_FROM = 0.5;

/** The most frames a popup waits, transparent, for Base UI to place it in its lane. */
const PLACE_FRAMES = 6;

/** The popup inside a positioner. */
function popupOf(positioner: HTMLElement | null): HTMLElement | null {
  return positioner?.querySelector<HTMLElement>(partSelector("tooltip")) ?? null;
}

/** The item a key step moved the popup to: its slot and its focused series. */
type KeyItem = { readonly slot: number; readonly near: number | null };

/**
 * Applies a write to the popup's inline opacity at once. The helper reads the computed `opacity` to
 * flush the style change. It then cancels any running CSS `opacity` transition, including an exit
 * already heading to 0, so the next frame shows the written value. The popup's other transitions keep running, and the next change, such as the release of
 * the inline value, transitions from the value written. Canceling the transition, instead of
 * overriding the transition properties inline, keeps clear of the reduced-motion rule, which forces
 * them with `!important`.
 */
function atOnce(popup: HTMLElement, write: () => void): void {
  write();
  // Reading the computed opacity flushes the style change and starts any transition it causes.
  void getComputedStyle(popup).opacity;
  for (const running of popup.getAnimations())
    if (running instanceof CSSTransition && running.transitionProperty === "opacity") running.cancel();
}

/**
 * Hands a lane fade that a close interrupts over to the popup's CSS exit, so the exit runs from the
 * opacity the fade reached. Chromium starts no transition when a script cancels an animation in the
 * same style change as the close, and canceling the fade first jumps the popup to full opacity. So
 * the helper writes the fade's value inline at once, and clearing it lets the overlay's opacity
 * transition run from there to the close's 0. In WebKit, a value written while its transition runs
 * would transition from full opacity, and the exit would start there. A popup still in its placement
 * hold was never shown, so it keeps the hold's inline 0.
 */
function handOver(fade: Animation, popup: HTMLElement | null): void {
  if (popup === null || fade.playState !== "running" || popup.style.opacity !== "") {
    fade.cancel();
    return;
  }
  atOnce(popup, () => {
    fade.commitStyles();
    fade.cancel();
  });
  writeStyle(popup, "opacity", null);
}

/** One canvas the label measures share, made on first use. */
let measuring: CanvasRenderingContext2D | null | undefined;

/** The widest label a readout prints in Root's format in one font, measured once. */
type WidestLabel = {
  readonly readout: ChartReadout;
  readonly font: string;
  readonly text: string;
};

/**
 * The widest label the items print in Root's format in the popup's label font, measured once per
 * readout and font, or null for a readout with no window or a page with no canvas.
 */
function widestLabel(
  label: HTMLElement,
  readout: ChartReadout,
  cache: { current: WidestLabel | null }
): WidestLabel | null {
  if (readout.window === null) return null;
  if (measuring === undefined) measuring = document.createElement("canvas").getContext("2d");
  if (measuring === null) return null;
  const style = getComputedStyle(label);
  const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  if (cache.current?.readout !== readout || cache.current.font !== font) {
    measuring.font = font;
    let text = "";
    let width = -1;
    for (let index = readout.window.first; index <= readout.window.last; index += 1) {
      const next = readout.activeLabel(index, undefined);
      const measured = measuring.measureText(next).width;
      if (measured > width) {
        width = measured;
        text = next;
      }
    }
    cache.current = { readout, font, text };
  }
  return cache.current;
}

/**
 * The popup's content width, measured one of two ways. While the label line carries the
 * TooltipLabel's default-label marker, Fuse prints the label, so the measure covers every step: the
 * popup's max-content width with the widest item label in place of the current one, wherever the
 * popup prints it, in the label line and in the rows that name the item, each in its own font. A
 * lane chosen for that width never has to change for a longer label later. The text goes back
 * before the measure returns, in the same task, so nothing paints it and React's text nodes end as
 * they were. Without the marker, the measure is the popup's max-content width as it reads on this
 * step, and a later step that prints wider content widens the popup then. The TooltipLabel decides
 * when it writes the marker. A host element that carries the marker but shows other text through
 * its own props, such as a `<textarea>`'s `value`, is also measured as it reads.
 *
 * @param popup - The popup.
 * @param readout - The Root's readout, whose items' labels the popup prints.
 * @param cache - The labels measured last.
 * @returns The width in CSS pixels.
 */
function widestContent(
  popup: HTMLElement | null,
  readout: ChartReadout,
  cache: { current: WidestLabel | null }
): number {
  const label = popup?.querySelector<HTMLElement>(partSelector("tooltip-label"));
  const now = label == null ? null : defaultLabelText(label);
  if (popup == null || label == null || now === null || label.textContent !== now)
    return contentWidth(popup ?? null);
  const widest = widestLabel(label, readout, cache);
  if (widest === null || now === "" || widest.text === now) return contentWidth(popup);
  const swapped: Text[] = [];
  const walker = document.createTreeWalker(popup, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode())
    if (node instanceof Text && node.data === now) swapped.push(node);
  for (const node of swapped) node.data = widest.text;
  const width = contentWidth(popup);
  for (const node of swapped) node.data = now;
  return width;
}

/**
 * Whether a batch of mutation records changes the popup's text, and not only swaps a text out and
 * back as `widestContent` does. A node's first record holds its text before the batch.
 */
function changesContent(records: readonly MutationRecord[]): boolean {
  const before = new Map<Node, string | null>();
  for (const record of records) {
    if (record.type !== "characterData") return true;
    if (!before.has(record.target)) before.set(record.target, record.oldValue);
  }
  for (const [node, text] of before) if (node.textContent !== text) return true;
  return false;
}

/**
 * The popup's max-content width, its widest unwrapped line with its padding, measured by lifting its
 * width for one forced layout and putting it back.
 */
function contentWidth(popup: HTMLElement | null): number {
  if (popup === null) return 0;
  // The popup's own floor, its `min-width`, comes off too, so a narrow readout measures as narrow
  // and the lane's room is asked for what the text needs.
  const { width, maxWidth, minWidth } = popup.style;
  popup.style.setProperty("width", "max-content");
  popup.style.setProperty("max-width", "none");
  popup.style.setProperty("min-width", "0");
  // The used width, rounded up: offsetWidth rounds to the nearest pixel, and a lane cut to the
  // widest content wraps a label rounded down. The box's rect would carry the popup's entry
  // transform.
  const style = getComputedStyle(popup);
  const sides =
    style.boxSizing === "border-box"
      ? 0
      : Number.parseFloat(style.paddingLeft) +
        Number.parseFloat(style.paddingRight) +
        Number.parseFloat(style.borderLeftWidth) +
        Number.parseFloat(style.borderRightWidth);
  // A popup with no box, closed or not yet laid out, has no used width, only `max-content`, and
  // measures 0 as offsetWidth does.
  const used = Number.parseFloat(style.width);
  const measured = Number.isFinite(used) ? Math.ceil(used + sides - 0.001) : popup.offsetWidth;
  popup.style.setProperty("width", width);
  popup.style.setProperty("max-width", maxWidth);
  popup.style.setProperty("min-width", minWidth);
  return measured;
}

/**
 * The scene a lane reads, measured on resize ticks and never per pointer move, relative to the
 * dial's center: the outer radius, a pie's popped slice included, the labels past the rim, the
 * Root's own controls, the figure's box, the viewport's top and bottom, the chart's title, the
 * popup's size and its widest content's max-content width.
 */
type Scene = {
  readonly radius: number;
  readonly labels: LaneBox | null;
  readonly controls: LaneBox | null;
  readonly bounds: LaneBox;
  readonly viewportBottom: number;
  readonly viewportTop: number;
  readonly viewportLeft: number;
  readonly viewportRight: number;
  /** The chart's title, which the top lane stays above, or null for none. */
  readonly title: LaneBox | null;
  readonly size: { readonly width: number; readonly height: number };
  readonly content: number;
};

/**
 * The lane the popup rests in: the target ray's angle, its side, the scene it was placed in, and
 * whether it holds the target's height, as it does from a lane switch to the next step, since a
 * switch fades the popup in where it rests instead of carrying it there.
 */
type LaneNow = {
  readonly angle: number;
  readonly side: LaneSide;
  readonly scene: Scene;
  /**
   * The box the popup's middle stays inside in its lane: the figure, less any controls below it, cut
   * to the viewport.
   */
  readonly bounds: LaneBox;
  readonly holds: boolean;
  /** Whether the popup follows the ray's height, as a clock's and a radar's do. */
  readonly turns: boolean;
  /**
   * The popup's size, read once per step in that frame's animation callback, when its content has
   * changed, and reused on every other frame of the glide, so no frame forces a style or layout.
   */
  readonly size: { readonly width: number; readonly height: number };
};

/**
 * Places the popup in its lane. Base UI puts the popup's corner at the lane's anchor: a side lane's
 * top at the dial's height, the bottom or top lane's left at its bounds' left, the figure cut to
 * the visible area. The positioner's own `translate`, which composes with the `transform` Base UI
 * writes and which no open or close animation touches, then centers it by its own size in CSS, so
 * new text keeps it centered in the same frame: a side lane's popup on the height of the ray at the
 * follower's angle, so it moves with the hand and the dots, and the bottom lane's on the dial, each
 * clamped into the figure by the size measured last. A pie's or a radial chart's side lane rests at
 * the dial's height. Reduced motion snaps the follower, so the popup shows the target's height at
 * once.
 */
function shiftPopup(positioner: HTMLElement | null, lane: LaneNow | null, shown: number | null): void {
  if (positioner === null || lane === null) return;
  const { radius } = lane.scene;
  const { bounds } = lane;
  const { width, height } = lane.size;
  if (lane.side === "bottom" || lane.side === "top") {
    // CSS centers it on the dial by its own width, so a change of text keeps it centered in the
    // same frame. The width measured last clamps it to the figure's edge.
    const left = Math.min(bounds.right - width, Math.max(bounds.left, -width / 2));
    const x =
      left === -width / 2
        ? `calc(${(-bounds.left).toFixed(2)}px - 50%)`
        : `${(left - bounds.left).toFixed(2)}px`;
    writeStyle(positioner, "translate", `${x} 0px`);
    return;
  }
  const dial = { center: { x: 0, y: 0 }, radius };
  const angle = !lane.turns ? 90 : lane.holds ? lane.angle : (shown ?? lane.angle);
  const middle = laneY(angle, dial, height, bounds);
  // CSS centers it on the ray's height by its own height, so a change of text keeps it centered in
  // the same frame. The height measured last clamps it into the figure.
  writeStyle(positioner, "translate", `0px calc(${middle.toFixed(2)}px - 50%)`);
}

/** The smallest box holding a box and another, or the box alone. */
function union(into: LaneBox | null, box: LaneBox): LaneBox {
  return into === null
    ? box
    : {
        left: Math.min(into.left, box.left),
        top: Math.min(into.top, box.top),
        right: Math.max(into.right, box.right),
        bottom: Math.max(into.bottom, box.bottom),
      };
}

/** A box moved by an offset. */
function shifted(box: LaneBox, x: number, y: number): LaneBox {
  return { left: box.left + x, top: box.top + y, right: box.right + x, bottom: box.bottom + y };
}

/** Whether a box reaches past a circle about the origin. */
function pastRim(box: LaneBox, radius: number): boolean {
  return [box.left, box.right].some((x) => [box.top, box.bottom].some((y) => Math.hypot(x, y) > radius));
}

/**
 * The union of the boxes of some elements, each moved by an offset, skipping an element that is
 * missing or draws no box, and one `keep` turns down.
 *
 * @param nodes - The elements, null where one is missing.
 * @param x - The offset to the right.
 * @param y - The offset down.
 * @param keep - Whether a moved box counts, every one by default.
 * @returns The union, or null when no box counts.
 */
function unionOf(
  nodes: Iterable<Element | null>,
  x: number,
  y: number,
  keep: (box: LaneBox) => boolean = () => true
): LaneBox | null {
  let into: LaneBox | null = null;
  for (const element of nodes) {
    const rect = element?.getBoundingClientRect();
    if (rect === undefined || rect.width === 0 || rect.height === 0) continue;
    const own = shifted(rect, x, y);
    if (keep(own)) into = union(into, own);
  }
  return into;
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
  const surfaceOf = useCallback(() => document.getElementById(`${kernel.id}-surface`), [kernel.id]);
  /** The dial's center and CSS pixels per unit of the outer radius, in client pixels. */
  const dialOf = useCallback((): { readonly center: ClientPoint; readonly scale: number } | null => {
    const rect = surfaceOf()?.getBoundingClientRect();
    const width = box.right - box.left;
    if (rect === undefined || !(width > 0)) return null;
    const scale = rect.width / width;
    return { center: { x: rect.left - box.left * scale, y: rect.top - box.top * scale }, scale };
  }, [surfaceOf, box]);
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
    // A default active item opens the tooltip before React attaches the figure ref, so the figure is
    // the dial's figure ancestor. While a chart's container is detached, the document lookup finds no
    // dial, and a later measure finds the figure once the container is attached.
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
        figure = surfaceOf()?.closest("figure") ?? null;
        if (figure !== null) sizes.observe(figure);
      }
      const dial = dialOf();
      const node = positioner.current;
      if (dial === null || figure === null) return;
      const { x, y } = dial.center;
      // A pie's active slice pops out past the rim, so its side lane keeps its gap from the slice.
      const pop =
        model.drawing.kind === "pie"
          ? Number.parseFloat(getComputedStyle(figure).getPropertyValue("--chart-slice-pop")) || 0
          : 0;
      const radius = dial.scale + pop;
      const labels = unionOf(figure.querySelectorAll(LABELS), -x, -y, (own) => pastRim(own, dial.scale));
      const controls = unionOf(figure.querySelectorAll(CONTROLS), -x, -y);
      // The chart's title: what the Root's `aria-labelledby` names, and its Headline.
      const named = (labelledBy ?? "").split(/\s+/u).filter((id) => id !== "");
      const title = unionOf(
        [
          ...named.map((id) => document.getElementById(id)),
          ...figure.querySelectorAll(partSelector("headline")),
        ],
        -x,
        -y
      );
      // The visible area is the visual viewport, which a pinch zoom shrinks and moves inside the
      // layout viewport; client coordinates, which the scene uses, are the layout viewport's.
      const visual = window.visualViewport;
      const visibleTop = visual?.offsetTop ?? 0;
      const visibleBottom = visual == null ? window.innerHeight : visual.offsetTop + visual.height;
      const visibleLeft = visual?.offsetLeft ?? 0;
      const visibleRight = visual == null ? window.innerWidth : visual.offsetLeft + visual.width;
      const size = { width: node?.offsetWidth ?? 0, height: node?.offsetHeight ?? 0 };
      const popup = popupOf(node);
      widest.current = Math.max(widest.current, widestContent(popup, readout, spread));
      const content = widest.current;
      setScene({
        radius,
        labels,
        controls,
        bounds: shifted(figure.getBoundingClientRect(), -x, -y),
        viewportBottom: visibleBottom - y,
        viewportTop: visibleTop - y,
        viewportLeft: visibleLeft - x,
        viewportRight: visibleRight - x,
        title,
        size,
        content,
      });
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
  }, [open, measures, dialOf, surfaceOf, positioner, readout, model, labelledBy]);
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
  const origin: LaneDial | null =
    scene === null
      ? null
      : { center: { x: 0, y: 0 }, radius: scene.radius, bottom: box.bottom * scene.radius };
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
  const anchorX =
    placed === null
      ? null
      : placed.side === "right"
        ? placed.box.left
        : placed.side === "left"
          ? placed.box.right
          : (leftEdge ?? 0);
  const anchorY =
    placed === null
      ? null
      : placed.side === "bottom"
        ? placed.box.top
        : placed.side === "top"
          ? placed.box.bottom
          : 0;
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
      if (placing.current !== null) cancelAnimationFrame(placing.current);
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
  // The watch for a popup that an open is waiting on. Base UI mounts the popup in a commit of its
  // own, and the watch's callback runs in the microtask after it, so the hold starts before the
  // popup first paints.
  const mounting = useRef<MutationObserver | null>(null);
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
  useLayoutEffect(() => () => mounting.current?.disconnect(), []);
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
