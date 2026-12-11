"use client";

/**
 * A live line Root's plot surface: the plot's single tab stop and its one pointer target, and the
 * subscription that keeps the active reading on what each frame shows. The readout parts, the
 * Crosshair and the Tooltip, only read the active reading the surface sets.
 */
import { useLayoutEffect, useRef } from "react";
import type { FocusEvent, KeyboardEvent, PointerEvent, ReactElement } from "react";

import type { LiveClock } from "@elmeragroup/fuse-core/components/chart/layout/live-clock";
import type { LiveStep } from "@elmeragroup/fuse-core/components/chart/layout/live-window";
import { walkStepOf } from "@elmeragroup/fuse-core/components/chart/layout/walk-step";
import { liveOptionName } from "@elmeragroup/fuse-core/components/chart/live-line-chart-text";
import {
  followLiveFrame,
  liveNamedIndex,
  liveStepTime,
  pickLiveAt,
} from "@elmeragroup/fuse-core/components/chart/live-line-store";
import type { LiveStore } from "@elmeragroup/fuse-core/components/chart/live-line-store";
import { drawLiveOption } from "@elmeragroup/fuse-core/dom/chart/live-line-draw";

import { listboxProps, SurfaceName, useOptionHandoff } from "./chart-listbox";
import {
  useLiveActive,
  useLiveFrame,
  useLivePlot,
  useLiveRoot,
  useShownFeed,
} from "./live-line-chart-context";

/**
 * Root's subscription that keeps the active reading on every frame the clock shows, through
 * `followLiveFrame`.
 *
 * @param clock - Root's clock.
 * @param store - Root's store.
 */
export function useActiveFollowsFrame(clock: LiveClock, store: LiveStore): void {
  useLayoutEffect(
    () =>
      clock.subscribe(() => {
        followLiveFrame(clock.get(), store);
      }),
    [clock, store]
  );
}

/**
 * The plot's single tab stop, the listbox of `chart-listbox.tsx`, whose one option names the active
 * reading, or the latest one before the reader steps. The option takes Tab from the first measured
 * draw on, so the server and a chart that has not measured its plot write it with `tabIndex={-1}`.
 * Left and Right step through the readings the window shows, Home and End go to the oldest and the
 * latest, and Escape lets go until the pointer moves or a key steps. A reading that scrolls out at
 * the left edge hands the option to the oldest one the window still shows. The option's position
 * and set size count the readings the walk can reach, which each frame writes as the window
 * scrolls. The surface is also the plot's one pointer target. A pointer picks the nearest reading
 * and never moves focus.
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
      pickLiveAt(clock.get(), store, share);
    }
  }, [plot, store, clock]);
  useLiveFrame(context, plot, (frame, geometry) => {
    const option = currentOption.current;
    if (option !== null) drawLiveOption(option, frame, geometry, store.active());
  });
  const current = handoff.current;
  const latest = points.at(-1);
  if (current === undefined || latest === undefined) return null;
  const named = points[liveNamedIndex(points, active)] ?? latest;

  const step = (to: LiveStep): void => {
    const time = liveStepTime(clock.get(), store, to);
    if (time === null) return;
    handoff.step({});
    store.activate({ time, source: "keyboard" });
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
    if (share !== null) pickLiveAt(clock.get(), store, share);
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
          tabIndex={option === current && plot !== null ? 0 : -1}
          aria-label={liveOptionName(text, named)}
          aria-describedby={option.entry ? `${id}-description ${id}-instructions` : undefined}
        />
      ))}
    </div>
  );
}

Object.assign(LiveSurface, { displayName: "LiveLineChart.Root.Surface" });
