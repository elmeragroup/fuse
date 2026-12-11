"use client";

/**
 * A live line Root's plot surface: the plot's single tab stop and its one pointer target, and the
 * subscription that keeps the active reading on what each frame shows. The readout parts, the
 * Crosshair and the Tooltip, only read the active reading the surface sets.
 */
import { useLayoutEffect, useRef } from "react";
import type { FocusEvent, KeyboardEvent, PointerEvent, ReactElement } from "react";

import type { LiveClock, LiveFrame } from "@elmeragroup/fuse-core/components/chart/layout/live-clock";
import {
  indexAt,
  lineValueAt,
  livePixel,
  liveValueAt,
  liveX,
  liveY,
  nearestIndex,
  stepIndex,
  walkRange,
} from "@elmeragroup/fuse-core/components/chart/layout/live-window";
import type {
  LiveGeometry,
  LivePoint,
  LiveStep,
} from "@elmeragroup/fuse-core/components/chart/layout/live-window";
import { walkStepOf } from "@elmeragroup/fuse-core/components/chart/layout/walk-step";
import { writeAttribute, writeStyle } from "@elmeragroup/fuse-core/dom/chart/chart-dom";

import { listboxProps, SurfaceName, useOptionHandoff } from "./chart-listbox";
import {
  useLiveActive,
  useLiveFrame,
  useLivePlot,
  useLiveRoot,
  useShownFeed,
} from "./live-line-chart-context";
import type { LiveActive, LiveStore } from "./live-line-chart-context";
import { liveOptionName } from "./live-line-chart-text";

/** Makes the reading nearest a place across the plot active, as the pointer picks it. */
function pickAt(frame: LiveFrame, store: LiveStore, share: number): void {
  const { start, end } = frame.window;
  const { points } = frame.feed;
  const point = points[nearestIndex(points, frame.span, start + share * (end - start))];
  store.activate(point === undefined ? null : { time: point.time, source: "pointer" });
}

/**
 * The reading the option names. It is the keyboard's reading, or the latest one when no key has
 * picked one or the feed has dropped it.
 *
 * @param points - The readings in time order.
 * @param active - The active reading.
 * @returns The index, or -1 with no reading.
 */
function namedIndex(points: readonly LivePoint[], active: LiveActive | null): number {
  const walked = active?.source === "keyboard" ? indexAt(points, active.time) : -1;
  return walked === -1 ? points.length - 1 : walked;
}

/**
 * Keeps the active reading on what a frame shows. A resting pointer picks the reading nearest it as
 * the readings scroll under it, unless Escape dismissed the readout. A keyboard reading stays while
 * its instant is in the window or the walk, even once the feed drops it, so the option names the
 * latest reading. One that scrolls out at the left edge moves on to the oldest reading the walk
 * still reaches, and none is left when the feed holds no reading.
 *
 * @param frame - The frame.
 * @param store - Root's store.
 */
function follow(frame: LiveFrame, store: LiveStore): void {
  const share = store.pointer();
  const active = store.active();
  if (share !== null && active?.source !== "keyboard") {
    if (!store.dismissed()) pickAt(frame, store, share);
    return;
  }
  if (active?.source !== "keyboard") return;
  const { points } = frame.feed;
  const oldest = points[walkRange(points, frame.span).first];
  if (oldest === undefined) {
    store.activate(null);
    return;
  }
  if (active.time >= Math.min(frame.window.start, oldest.time)) return;
  store.activate({ time: oldest.time, source: "keyboard" });
}

/**
 * Root's subscription that keeps the active reading on every frame the clock shows, through
 * `follow`.
 *
 * @param clock - Root's clock.
 * @param store - Root's store.
 */
export function useActiveFollowsFrame(clock: LiveClock, store: LiveStore): void {
  useLayoutEffect(
    () =>
      clock.subscribe(() => {
        follow(clock.get(), store);
      }),
    [clock, store]
  );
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
function placeOf(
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
export function readoutOf(frame: LiveFrame, geometry: LiveGeometry, store: LiveStore): LiveReadout | null {
  const active = store.active();
  if (active === null) return null;
  const share = store.pointer();
  if (active.source === "pointer" && share !== null) {
    const { start, end } = frame.window;
    const value = lineValueAt(frame.vertices, start + share * (end - start));
    return { x: share * geometry.width, y: value === null ? null : liveY(geometry, value) };
  }
  return placeOf(frame, geometry, active.time);
}

/**
 * The plot's single tab stop, the listbox of `chart-listbox.tsx`, whose one option names the
 * active reading, or the latest one before the reader steps. Left and Right step through the
 * readings the window shows, Home and End go to the oldest and the latest, and Escape lets go until
 * the pointer moves or a key steps. A reading that scrolls out at the left edge hands the option
 * to the oldest one the window still shows. The option's position and set size count the readings
 * the walk can reach, which each frame writes as the window scrolls. The surface is also the
 * plot's one pointer target. A pointer picks the nearest reading and never moves focus.
 */
export function LiveSurface({
  labelledBy,
}: {
  readonly labelledBy: string | undefined;
}): ReactElement | null {
  const context = useLiveRoot("LiveLineChart.Root");
  const { store, clock, id, name, text } = context;
  // The option names what the plot shows, which a paused chart holds while the feed moves on.
  const { points } = useShownFeed(context);
  const plot = useLivePlot(context);
  const listbox = useRef<HTMLDivElement>(null);
  const currentOption = useRef<HTMLDivElement>(null);
  const handoff = useOptionHandoff(id, listbox, () => ({}));
  const active = useLiveActive(context);
  // A plot that resizes under a resting pointer, as when a column beside it grows, keeps the
  // crosshair under the pointer: its share is read again from its client x over the new box, once
  // per measure and never per frame, and the reading nearest it picked again, as `follow` does.
  useLayoutEffect(() => {
    const node = listbox.current;
    if (plot === null || node === null || store.pointer() === null) return;
    store.reproject(node.getBoundingClientRect());
    const share = store.pointer();
    if (share !== null && store.active()?.source !== "keyboard" && !store.dismissed()) {
      pickAt(clock.get(), store, share);
    }
  }, [plot, store, clock]);
  useLiveFrame(context, plot, (frame, geometry) => {
    const option = currentOption.current;
    if (option === null) return;
    const { points: framed } = frame.feed;
    const named = namedIndex(framed, store.active());
    // The option counts the readings the keys can reach, as the walk does.
    const { first, end } = walkRange(framed, frame.span);
    writeAttribute(option, "aria-posinset", named - first + 1);
    writeAttribute(option, "aria-setsize", end - first);
    // The option sits over its reading, a 24 px target where a touch reader's double tap lands. It
    // moves from the plot's middle by a translation, so a frame lays nothing out.
    const place = placeOf(frame, geometry, framed[named]?.time ?? Number.NaN);
    const offset =
      place === null
        ? null
        : `${livePixel(place.x - geometry.width / 2)}px ${livePixel(place.y - geometry.height / 2)}px`;
    writeStyle(option, "translate", offset);
  });
  const current = handoff.current;
  const latest = points.at(-1);
  if (current === undefined || latest === undefined) return null;
  const named = points[namedIndex(points, active)] ?? latest;

  const step = (to: LiveStep): void => {
    const frame = clock.get();
    const { points: shown } = frame.feed;
    const now = store.active();
    const from = now?.source === "keyboard" ? now.time : null;
    const point = shown[stepIndex(shown, frame.span, from, to)];
    if (point === undefined) return;
    if (from === point.time) return;
    handoff.step({});
    store.activate({ time: point.time, source: "keyboard" });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    if (!(event.target instanceof HTMLElement) || event.target.getAttribute("role") !== "option") return;
    const to = walkStepOf(event.key);
    if (to !== undefined) step(to);
    else if (event.key === "Escape") {
      if (store.active() === null) return;
      // Escape dismisses the active reading. A pointer that rests on the plot does not undo the
      // dismissal, and the next step or pointer move does.
      store.dismiss();
      event.stopPropagation();
    } else return;
    event.preventDefault();
  };

  const onFocus = (event: FocusEvent<HTMLDivElement>): void => {
    if (handoff.within(event)) {
      // The old option leaves in the commit after the new one took focus.
      handoff.prune();
      return;
    }
    const newest = clock.get().feed.points.at(-1);
    if (newest !== undefined) store.activate({ time: newest.time, source: "keyboard" });
  };

  const onBlur = (event: FocusEvent<HTMLDivElement>): void => {
    if (handoff.within(event) || handoff.kept(event)) return;
    if (store.active()?.source === "keyboard") store.activate(null);
    // The next entry meets a new option that carries the description again.
    handoff.reset({});
  };

  /** Records where the pointer rests over the plot, and picks the reading nearest it. */
  const track = (event: PointerEvent<HTMLDivElement>): void => {
    store.point({ clientX: event.clientX, box: event.currentTarget.getBoundingClientRect() });
    const share = store.pointer();
    if (share !== null) pickAt(clock.get(), store, share);
  };

  const release = (): void => {
    store.point(null);
    if (store.active()?.source === "pointer") store.activate(null);
  };

  const naming = { id, name, labelledBy, locale: text.locale };
  return (
    // oxlint-disable-next-line jsx-a11y/interactive-supports-focus -- the active option holds the one tab stop
    <div
      ref={listbox}
      role="listbox"
      {...listboxProps(naming, false, "horizontal")}
      onKeyDown={onKeyDown}
      onFocus={onFocus}
      onBlur={onBlur}
      onPointerMove={track}
      onPointerDown={(event) => {
        if (event.pointerType !== "mouse") track(event);
      }}
      onPointerUp={(event) => {
        if (event.pointerType !== "mouse") release();
      }}
      onPointerCancel={release}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") release();
      }}>
      <SurfaceName {...naming} />
      {handoff.options.map((option) => (
        <div
          key={option.id}
          ref={option === current ? currentOption : undefined}
          id={option.id}
          role="option"
          // A plot option is never selected. Without aria-selected, Chromium reports the focused option
          // as selected.
          aria-selected={false}
          data-slot="live-line-chart-option"
          data-focus-ring-control=""
          tabIndex={option === current ? 0 : -1}
          aria-label={liveOptionName(text, named)}
          aria-describedby={option.entry ? `${id}-description ${id}-instructions` : undefined}
        />
      ))}
    </div>
  );
}

Object.assign(LiveSurface, { displayName: "LiveLineChart.Root.Surface" });
