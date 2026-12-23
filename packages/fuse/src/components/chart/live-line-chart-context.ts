"use client";

/**
 * What a live line Root shares with its parts: the words, the clock, the active reading and the
 * measured plot, and the hooks a part reads the shown feed and draws a frame through. The readings
 * reach parts only through the clock, so every part names what the plot shows. The root context
 * changes with the props, never with the clock or the pointer, so a frame renders
 * nothing in React. Each part writes the frame to the DOM itself.
 */
import { use, useLayoutEffect, useRef, useSyncExternalStore } from "react";

import { ChartCompositionError } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import type {
  LiveClock,
  LiveFeed,
  LiveFrame,
  LiveMode,
} from "@elmeragroup/fuse-core/components/chart/layout/live-clock";
import type { LiveGeometry } from "@elmeragroup/fuse-core/components/chart/layout/live-window";
import type { ChartPlot } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import type { LiveText } from "@elmeragroup/fuse-core/components/chart/live-line-chart-text";
import type { LiveActive, LiveStore } from "@elmeragroup/fuse-core/components/chart/live-line-store";
import { liveGeometryOf } from "@elmeragroup/fuse-core/dom/chart/live-line-draw";

import type { RegisterAxisStep } from "./chart-axis-steps";
import { useDrawGateOpen } from "./chart-draw-gate";
import type { DrawGate } from "./chart-draw-gate";
import { LiveLinePlotContext, LiveLineRootContext } from "./chart-scope-contexts";

/** What every live line part reads from Root. */
export type LiveLineRootContextValue = {
  readonly text: LiveText;
  readonly clock: LiveClock;
  /**
   * The feed Root mounted with, which the server rendered. The clock moves on before a part in a
   * Suspense boundary of its own hydrates, so a hydrating part reads this feed to match its HTML.
   */
  readonly initialFeed: LiveFeed;
  readonly store: LiveStore;
  /** The id prefix every generated id of this Root starts with. */
  readonly id: string;
  /** Root's `aria-label`, or undefined when `aria-labelledby` names the chart. */
  readonly name: string | undefined;
  readonly drawing: DrawGate;
  /**
   * How Root runs its clock, from `paused` and reduced motion. The live dot sends out no ping while
   * it is `"paused"`.
   */
  readonly mode: LiveMode;
  /** Says a message through Root's status region, such as the table's page. */
  readonly announce: (text: string) => void;
  /** Registers the step a YAxis's own format prints, which the clock's domain leaves room for. */
  readonly registerAxisStep: RegisterAxisStep;
  /**
   * The domain step of the feed Root gives the clock: the coarsest of Root's step and each YAxis's.
   * A running clock's frame takes it only from its next tick, so the sizers read it here.
   */
  readonly finestStep: number;
};

/**
 * Reads the enclosing live line Root.
 *
 * @param part - The calling part's display name, which the error names.
 * @returns The Root's context.
 * @throws {ChartCompositionError} `part-outside-root` when no `LiveLineChart.Root` encloses the part.
 */
export function useLiveRoot(part: string): LiveLineRootContextValue {
  const value = use(LiveLineRootContext);
  if (value === null) {
    throw new ChartCompositionError(part, "part-outside-root", "must be used within LiveLineChart.Root.");
  }
  return value;
}

/**
 * Root's measured plot once Root opens its draw gate. The server and a hydrating part read the gate
 * closed, so their HTML matches.
 *
 * @param context - The Root.
 * @returns The plot, or null before it is measured and while the part hydrates.
 */
export function useLivePlot(context: LiveLineRootContextValue): ChartPlot | null {
  const open = useDrawGateOpen(context.drawing);
  const measured = use(LiveLinePlotContext);
  return open ? measured : null;
}

/**
 * Draws every frame of the clock into the plot. It draws in every commit of the part once the plot
 * is measured, then on each frame the clock shows, in the order the parts mounted. The drawing writes
 * the DOM directly, so a frame renders nothing in React. A frame carries the readings it was
 * composed from, so a part reads its span from the frame, never from a newer render. A readout
 * part that draws from the store as well passes `"readout"`, and draws the shown frame again on
 * each change of the store, so the pointer moves it at once even while no frame runs.
 *
 * @param context - The Root.
 * @param plot - The measured plot, or null, which draws nothing.
 * @param draw - Writes one frame. The latest one the part rendered runs.
 * @param follows - `"readout"` to draw on each change of the store too.
 */
export function useLiveFrame(
  context: LiveLineRootContextValue,
  plot: ChartPlot | null,
  draw: (frame: LiveFrame, geometry: LiveGeometry) => void,
  follows: "frames" | "readout" = "frames"
): void {
  const latest = useRef(draw);
  const { clock, store } = context;
  useLayoutEffect(() => {
    latest.current = draw;
    if (plot === null) return;
    const frame = clock.get();
    draw(frame, liveGeometryOf(frame, plot));
  });
  useLayoutEffect(() => {
    if (plot === null) return undefined;
    const redraw = (): void => {
      const frame = clock.get();
      latest.current(frame, liveGeometryOf(frame, plot));
    };
    const frames = clock.subscribe(redraw);
    const changes = follows === "readout" ? store.subscribe(redraw) : null;
    return () => {
      frames();
      changes?.();
    };
  }, [clock, store, plot, follows]);
}

/**
 * The feed the plot shows, as a part renders it. It is Root's latest feed once the clock takes it,
 * and the feed it held while paused. Every readout that names a reading, its value or the latest value
 * reads it, so the words never name a reading the plot doesn't show. It changes only when the
 * clock takes a feed, never as the window scrolls. The server and a hydrating part read the feed
 * Root mounted with.
 *
 * @param context - The Root.
 * @returns The shown feed.
 */
export function useShownFeed(context: LiveLineRootContextValue): LiveFeed {
  const { clock, initialFeed } = context;
  return useSyncExternalStore(
    clock.subscribe,
    () => clock.get().feed,
    () => initialFeed
  );
}

/**
 * The active reading, as a part renders it. It changes only when another reading becomes active,
 * never as the window scrolls.
 *
 * @param context - The Root.
 * @returns The active reading, or null.
 */
export function useLiveActive(context: LiveLineRootContextValue): LiveActive | null {
  const { store } = context;
  return useSyncExternalStore(store.subscribe, store.active, noActive);
}

function noActive(): null {
  return null;
}
