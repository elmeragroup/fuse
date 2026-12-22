/**
 * A live line Root's pointer and keyboard state, and the rules that keep its active reading on what
 * each frame shows and place its readout. Both renderers' surfaces and readout parts run them.
 */
import type { LiveFrame } from "./layout/live-clock";
import {
  indexAt,
  lineValueAt,
  liveValueAt,
  liveX,
  liveY,
  nearestIndex,
  stepIndex,
  walkRange,
} from "./layout/live-window";
import type { LiveGeometry, LivePoint, LiveStep } from "./layout/live-window";

/** The plot's client box along x, as `getBoundingClientRect` reads it. */
export type LivePlotBox = { readonly left: number; readonly width: number };

/** Where a pointer rests: its client x, and the plot's client box it fell on. */
export type LivePointerAt = { readonly clientX: number; readonly box: LivePlotBox };

/** A pointer's share across a plot box, 0 to 1, or 1 for a box with no width. */
function shareOf(clientX: number, box: LivePlotBox): number {
  return box.width <= 0 ? 1 : Math.max(0, Math.min(1, (clientX - box.left) / box.width));
}

/** The reading the readout shows, by its instant, and what made it active. */
export type LiveActive = { readonly time: number; readonly source: "pointer" | "keyboard" };

/** The pointer and keyboard state of a live line Root. */
export type LiveStore = {
  /** The active reading, or null. */
  readonly active: () => LiveActive | null;
  readonly subscribe: (listener: () => void) => () => void;
  /** Shows a reading, or none. */
  readonly activate: (active: LiveActive | null) => void;
  /** Where the pointer rests across the plot, 0 to 1, or null while it is away. */
  readonly pointer: () => number | null;
  /**
   * Records where the pointer rests, by its client x over the plot's client box, or null when it
   * leaves, and tells every subscriber, so the crosshair follows a pointer that stays nearest one
   * reading. Either ends a dismissal.
   */
  readonly point: (at: LivePointerAt | null) => void;
  /**
   * Places a resting pointer again over the plot's new client box, as after the plot resizes under
   * it, and tells every subscriber when its share changes. It ends no dismissal.
   */
  readonly reproject: (box: LivePlotBox) => void;
  /**
   * Whether Escape dismissed the readout. A pointer resting on the plot does not undo it. Only a
   * pointer that moves or leaves, a key step, or focus that enters the chart ends it.
   */
  readonly dismissed: () => boolean;
  /**
   * Lets go of the active reading until the pointer moves or leaves, a key steps, or focus enters the
   * chart.
   */
  readonly dismiss: () => void;
};

/**
 * Creates a Root's store.
 *
 * @returns The store, with no reading active and no pointer.
 */
export function createLiveStore(): LiveStore {
  let active: LiveActive | null = null;
  // The pointer's share across the plot and its client x, which a new plot box reprojects.
  let pointer: { readonly share: number; readonly clientX: number } | null = null;
  let dismissed = false;
  const listeners = new Set<() => void>();
  const tell = (): void => {
    for (const listener of listeners) listener();
  };
  const activate = (next: LiveActive | null): void => {
    if (next !== null) dismissed = false;
    if (next?.time === active?.time && next?.source === active?.source) return;
    active = next;
    tell();
  };
  return {
    active: () => active,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    activate,
    pointer: () => pointer?.share ?? null,
    point(at) {
      dismissed = false;
      const next = at === null ? null : { share: shareOf(at.clientX, at.box), clientX: at.clientX };
      if (next?.share === pointer?.share && next?.clientX === pointer?.clientX) return;
      pointer = next;
      tell();
    },
    reproject(box) {
      if (pointer === null) return;
      const share = shareOf(pointer.clientX, box);
      if (share === pointer.share) return;
      pointer = { share, clientX: pointer.clientX };
      tell();
    },
    dismissed: () => dismissed,
    dismiss() {
      activate(null);
      dismissed = true;
    },
  };
}

/**
 * Makes the reading nearest a place across the plot active, as the pointer picks it.
 *
 * @param frame - The frame the plot shows.
 * @param store - Root's store.
 * @param share - The place across the plot, 0 to 1.
 */
export function pickLiveAt(frame: LiveFrame, store: LiveStore, share: number): void {
  const { start, end } = frame.window;
  const { points } = frame.feed;
  const point = points[nearestIndex(points, frame.span, start + share * (end - start))];
  store.activate(point === undefined ? null : { time: point.time, source: "pointer" });
}

/**
 * Makes the latest reading active as focus enters the plot from outside. A keyboard reading stays.
 * A blur that leaves the plot ends it, so one that is still active means the window lost focus and
 * gave it back, and the reader returns to the reading they left.
 *
 * @param frame - The frame the plot shows.
 * @param store - Root's store.
 */
export function enterLive(frame: LiveFrame, store: LiveStore): void {
  if (store.active()?.source === "keyboard") return;
  const newest = frame.feed.points.at(-1);
  if (newest !== undefined) store.activate({ time: newest.time, source: "keyboard" });
}

/**
 * The reading the option names. It is the keyboard's reading, or the latest one when no key has
 * picked one or the feed has dropped it.
 *
 * @param points - The readings in time order.
 * @param active - The active reading.
 * @returns The index, or -1 with no reading.
 */
export function liveNamedIndex(points: readonly LivePoint[], active: LiveActive | null): number {
  const walked = active?.source === "keyboard" ? indexAt(points, active.time) : -1;
  return walked === -1 ? points.length - 1 : walked;
}

/**
 * Keeps the active reading on what a frame shows. A resting pointer picks the reading nearest it as
 * the readings scroll under it, unless Escape dismissed the readout. A keyboard reading stays while
 * its instant is in the window or the walk, even once the feed drops it, so the option names the
 * latest reading. One that scrolls out at the left edge moves on to the oldest reading the walk
 * still reaches. A feed with no reading leaves neither an active reading nor a pointer. The surface
 * leaves the page with the last reading, so it never hears the pointer leave.
 *
 * @param frame - The frame.
 * @param store - Root's store.
 */
export function followLiveFrame(frame: LiveFrame, store: LiveStore): void {
  const { points } = frame.feed;
  const oldest = points[walkRange(points, frame.span).first];
  if (oldest === undefined) {
    store.point(null);
    store.activate(null);
    return;
  }
  const share = store.pointer();
  const active = store.active();
  if (share !== null && active?.source !== "keyboard") {
    if (!store.dismissed()) pickLiveAt(frame, store, share);
    return;
  }
  if (active?.source !== "keyboard") return;
  if (active.time >= Math.min(frame.window.start, oldest.time)) return;
  store.activate({ time: oldest.time, source: "keyboard" });
}

/**
 * Where the readout stands in a frame, in plot pixels: the crosshair's x, and the ring's height on
 * the line there, or null where no line is drawn.
 */
export type LiveReadout = { readonly x: number; readonly y: number | null };

/**
 * A reading's place in a frame, at the value the line draws it at, by the line's own rule.
 *
 * @param frame - The frame.
 * @param geometry - The frame in the plot's pixels.
 * @param time - The reading's instant.
 * @returns The place, or null when the window no longer shows the reading.
 */
export function livePlaceOf(
  frame: LiveFrame,
  geometry: LiveGeometry,
  time: number
): { readonly x: number; readonly y: number } | null {
  const { points } = frame.feed;
  const index = indexAt(points, time);
  const point = points[index];
  if (point === undefined || index < frame.span.first || index >= frame.span.end) return null;
  const value = liveValueAt(points, index, frame.now, frame.tip, frame.held);
  return { x: liveX(geometry, point.time), y: liveY(geometry, value) };
}

/**
 * Where the readout stands in a frame. A pointer puts the crosshair at its own x, with the ring on
 * the line there, so a resting pointer holds the crosshair still as the line scrolls under it,
 * while the words name the reading nearest it. Left of where the line starts, or right of where it
 * ends, the crosshair has no ring. A key puts both on the active reading.
 *
 * @param frame - The frame.
 * @param geometry - The frame in the plot's pixels.
 * @param store - Root's store.
 * @returns The readout's place, or null while no reading is active or the window no longer shows it.
 */
export function liveReadoutOf(
  frame: LiveFrame,
  geometry: LiveGeometry,
  store: LiveStore
): LiveReadout | null {
  const active = store.active();
  if (active === null) return null;
  const share = store.pointer();
  if (active.source === "pointer" && share !== null) {
    const { start, end } = frame.window;
    const value = lineValueAt(frame.vertices, start + share * (end - start));
    return { x: share * geometry.width, y: value === null ? null : liveY(geometry, value) };
  }
  return livePlaceOf(frame, geometry, active.time);
}

/**
 * The reading a key step lands on: from the keyboard's reading, or from none, through the readings
 * the walk reaches.
 *
 * @param frame - The frame the plot shows.
 * @param store - Root's store.
 * @param to - The step.
 * @returns The reading's instant, or null when the step lands where the keyboard already is or the
 *   feed holds no reading.
 */
export function liveStepTime(frame: LiveFrame, store: LiveStore, to: LiveStep): number | null {
  const { points } = frame.feed;
  const now = store.active();
  const from = now?.source === "keyboard" ? now.time : null;
  const point = points[stepIndex(points, frame.span, from, to)];
  if (point === undefined || from === point.time) return null;
  return point.time;
}
