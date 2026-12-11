/**
 * Where a polar tooltip rests, the parts both renderers share: what a lane stays clear of, the scene
 * it is measured against, the popup's widest content and its place inside the lane. A renderer
 * places the positioner on the lane's corner and runs these on its own schedule: React Fuse through
 * Base UI's virtual anchor, Fuse for Effect UI from the polar Root's runtime.
 */
import { laneY } from "../../components/chart/layout/polar-lane";
import type {
  LaneBox,
  LaneDial,
  LanePoint,
  LaneRest,
  LaneSide,
} from "../../components/chart/layout/polar-lane";
import type { SlotWindow } from "../../components/chart/layout/slot-window";
import { isText } from "../dom-node";
import { writeStyle } from "./chart-dom";
import { defaultLabelText, partSelector } from "./chart-part-marker";

/**
 * The labels the popup can print, which its widest-content measure swaps in: one per index of the
 * window, in the Root's format. A renderer keeps one object per model, since the measure caches on it.
 */
export type LaneLabels = {
  /** The indexes the readout steps through, or null when there are none. */
  readonly window: SlotWindow | null;
  /** An index's label in the Root's format. */
  readonly activeLabel: (index: number, format: undefined) => string;
};

/**
 * The labels a lane stays outside of, past the rim: angle, outside pie, Now, reference, value and
 * ring-value labels, such as a radar's "200" hanging below the rim at 6 o'clock.
 */
export const LANE_LABELS = [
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
export const LANE_CONTROLS = partSelector("legend", "legend-toggle-group", "table-toggle");

/** How a lane switch fades the popup in. */
export const LANE_FADE = { duration: 120, easing: "cubic-bezier(0.23, 1, 0.32, 1)" } as const;

/**
 * The opacity a lane change or a leap fades the popup in from: never blank, so the readout never
 * blinks out between two items.
 */
export const LANE_FADE_FROM = 0.5;

/** The most frames a popup waits, transparent, for Base UI to place it in its lane. */
export const PLACE_FRAMES = 6;

/** The popup inside a positioner. */
export function popupOf(positioner: HTMLElement | null): HTMLElement | null {
  return positioner?.querySelector<HTMLElement>(partSelector("tooltip")) ?? null;
}

/** The item a key step moved the popup to: its slot and its focused series. */
export type KeyItem = { readonly slot: number; readonly near: number | null };

/**
 * Applies a write to the popup's inline opacity at once. The helper reads the computed `opacity` to
 * flush the style change. It then cancels any running CSS `opacity` transition, including an exit
 * already heading to 0, so the next frame shows the written value. The popup's other transitions keep running, and the next change, such as the release of
 * the inline value, transitions from the value written. Canceling the transition, instead of
 * overriding the transition properties inline, keeps clear of the reduced-motion rule, which forces
 * them with `!important`.
 */
export function atOnce(popup: HTMLElement, write: () => void): void {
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
export function handOver(fade: Animation, popup: HTMLElement | null): void {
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
export type WidestLabel = {
  readonly readout: LaneLabels;
  readonly font: string;
  readonly text: string;
};

/** Where a Root keeps the labels it measured last, which a new readout or font measures again. */
export type WidestCache = { current: WidestLabel | null };

/**
 * The widest label the items print in Root's format in the popup's label font, measured once per
 * readout and font, or null for a readout with no window or a page with no canvas.
 */
function widestLabel(label: HTMLElement, readout: LaneLabels, cache: WidestCache): WidestLabel | null {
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
 * @param readout - The Root's labels, whose items' labels the popup prints.
 * @param cache - The labels measured last.
 * @returns The width in CSS pixels.
 */
export function widestContent(popup: HTMLElement | null, readout: LaneLabels, cache: WidestCache): number {
  const label = popup?.querySelector<HTMLElement>(partSelector("tooltip-label"));
  const now = label == null ? null : defaultLabelText(label);
  if (popup == null || label == null || now === null || label.textContent !== now)
    return contentWidth(popup ?? null);
  const widest = widestLabel(label, readout, cache);
  if (widest === null || now === "" || widest.text === now) return contentWidth(popup);
  const swapped: Text[] = [];
  const walker = popup.ownerDocument.createTreeWalker(popup, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode())
    if (isText(node) && node.data === now) swapped.push(node);
  for (const node of swapped) node.data = widest.text;
  const width = contentWidth(popup);
  for (const node of swapped) node.data = now;
  return width;
}

/**
 * Whether a batch of mutation records changes the popup's text, and not only swaps a text out and
 * back as `widestContent` does. A node's first record holds its text before the batch.
 */
export function changesContent(records: readonly MutationRecord[]): boolean {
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
export function contentWidth(popup: HTMLElement | null): number {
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
export type Scene = {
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
export type LaneNow = {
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
export function shiftPopup(positioner: HTMLElement | null, lane: LaneNow | null, shown: number | null): void {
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
export function shifted(box: LaneBox, x: number, y: number): LaneBox {
  return { left: box.left + x, top: box.top + y, right: box.right + x, bottom: box.bottom + y };
}

/** Whether a box reaches past a circle about the origin. */
export function pastRim(box: LaneBox, radius: number): boolean {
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
export function unionOf(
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

/** The dial's center in client pixels and CSS pixels per unit of the outer radius. */
export type LaneDialAt = {
  readonly center: { readonly x: number; readonly y: number };
  readonly scale: number;
};

/**
 * The dial's center and scale, read from the surface's box against the sweep's box in units of the
 * outer radius.
 *
 * @param surface - The Root's surface.
 * @param box - The sweep's box, in units of the outer radius about the center.
 * @returns The dial, or null while the surface draws no box.
 */
export function laneDialOf(surface: Element | null, box: LaneBox): LaneDialAt | null {
  const rect = surface?.getBoundingClientRect();
  const width = box.right - box.left;
  if (rect === undefined || !(width > 0)) return null;
  const scale = rect.width / width;
  return { center: { x: rect.left - box.left * scale, y: rect.top - box.top * scale }, scale };
}

/** What a scene measure reads besides the figure and the dial. */
export type LaneSceneInput = {
  /** The Root's figure. */
  readonly figure: HTMLElement;
  readonly dial: LaneDialAt;
  /** Whether the dial is a pie's, whose active slice pops out past the rim. */
  readonly pops: boolean;
  /** The ids the Root's `aria-labelledby` names, its title. */
  readonly labelledBy: string | undefined;
  /** The positioner's size. */
  readonly size: { readonly width: number; readonly height: number };
  /** The widest content the popup has shown on this model. */
  readonly content: number;
};

/**
 * Measures the scene a lane reads, relative to the dial's center: the labels past the rim, the
 * Root's own controls, its title and its Headline, the figure's box and the visible area.
 *
 * @param input - The figure, the dial, the popup's size and its widest content.
 * @returns The scene.
 */
export function measureLaneScene(input: LaneSceneInput): Scene {
  const { figure, dial, size, content } = input;
  const { x, y } = dial.center;
  // A pie's active slice pops out past the rim, so its side lane keeps its gap from the slice.
  const pop = input.pops
    ? Number.parseFloat(getComputedStyle(figure).getPropertyValue("--chart-slice-pop")) || 0
    : 0;
  const radius = dial.scale + pop;
  const labels = unionOf(figure.querySelectorAll(LANE_LABELS), -x, -y, (own) => pastRim(own, dial.scale));
  const controls = unionOf(figure.querySelectorAll(LANE_CONTROLS), -x, -y);
  // The chart's title: what the Root's `aria-labelledby` names, and its Headline.
  const named = (input.labelledBy ?? "").split(/\s+/u).filter((id) => id !== "");
  const doc = figure.ownerDocument;
  const title = unionOf(
    [...named.map((id) => doc.getElementById(id)), ...figure.querySelectorAll(partSelector("headline"))],
    -x,
    -y
  );
  // The visible area is the visual viewport, which a pinch zoom shrinks and moves inside the layout
  // viewport; client coordinates, which the scene uses, are the layout viewport's.
  const view = doc.defaultView ?? window;
  const visual = view.visualViewport;
  const visibleTop = visual?.offsetTop ?? 0;
  const visibleBottom = visual == null ? view.innerHeight : visual.offsetTop + visual.height;
  const visibleLeft = visual?.offsetLeft ?? 0;
  const visibleRight = visual == null ? view.innerWidth : visual.offsetLeft + visual.width;
  return {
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
  };
}

/**
 * The lane's corner relative to the dial's center, where the positioner's near edge rests: a side
 * lane's inner edge at the dial's own height, the bottom lane's top or the top lane's bottom, at
 * its bounds' left. It never moves on a step, so the positioner moves only when its lane changes.
 *
 * @param placed - The lane the popup rests in.
 * @returns The corner.
 */
export function laneCorner(placed: LaneRest): LanePoint {
  const x =
    placed.side === "right"
      ? placed.box.left
      : placed.side === "left"
        ? placed.box.right
        : placed.bounds.left;
  const y = placed.side === "bottom" ? placed.box.top : placed.side === "top" ? placed.box.bottom : 0;
  return { x, y };
}

/** A lane dial at the origin for a scene, with the sweep's bottom in its units. */
export function laneOrigin(scene: Scene, box: LaneBox): LaneDial {
  return { center: { x: 0, y: 0 }, radius: scene.radius, bottom: box.bottom * scene.radius };
}
