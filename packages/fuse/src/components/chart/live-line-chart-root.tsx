"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { LIVE_STRINGS } from "@elmeragroup/fuse-core/components/chart/format/live-strings";
import { valueTickStep } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import { ChartCompositionError, issueRecords } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import { createLiveClock } from "@elmeragroup/fuse-core/components/chart/layout/live-clock";
import type {
  LiveClockHost,
  LiveFeed,
  LiveMode,
} from "@elmeragroup/fuse-core/components/chart/layout/live-clock";
import {
  liveMessage,
  parseLiveLatest,
  parseLiveSeries,
} from "@elmeragroup/fuse-core/components/chart/layout/live-window";
import { liveDescription } from "@elmeragroup/fuse-core/components/chart/live-line-chart-text";
import type {
  LiveLineChartTimeFormat,
  LiveText,
} from "@elmeragroup/fuse-core/components/chart/live-line-chart-text";
import { createLiveStore } from "@elmeragroup/fuse-core/components/chart/live-line-store";

import { useMergedRefs } from "../../hooks/use-merged-refs";
import { useReducedMotion } from "../../hooks/use-reduced-motion";
import { definedProps } from "../../internal/defined-props";
import { useLocale } from "../../intl/locale-context";
import type { SkeletonPart } from "../../theme/tokens/skeleton-roles";
import { useAxisSteps } from "./chart-axis-steps";
import { BROWSER_FRAMES } from "./chart-browser-frames";
import { createDrawGate, useOpenDrawing } from "./chart-draw-gate";
import { useIssueWarnings } from "./chart-issue-warnings";
import { StatusRegion } from "./chart-listbox";
import { ChartOwnScope, useChartDepth } from "./chart-own-scope";
import { useMeasuredPlot } from "./chart-plot-measure";
import { LiveLinePlotContext, LiveLineRootContext, PlotReadsContext } from "./chart-scope-contexts";
import { PlotLoader } from "./chart-skeleton";
import { sameShallow, useSteady } from "./chart-steady";
import type {
  ChartAccessibleName,
  ChartCategoricalRole,
  ChartFigureProps,
  ChartInstant,
  ValueFormat,
} from "./chart-types";
import { useShownFeed } from "./live-line-chart-context";
import type { LiveLineRootContextValue } from "./live-line-chart-context";
import { LiveSurface, useActiveFollowsFrame } from "./live-line-chart-surface";

/**
 * One reading of a live line chart.
 *
 * @public
 */
export type LiveLineChartPoint = {
  /** When the reading was taken, as a `Date` or epoch milliseconds. */
  readonly time: ChartInstant;
  /** The reading's value. */
  readonly value: number;
};

/**
 * Props for `LiveLineChart.Root`, the root of a line over a scrolling time window.
 *
 * @public
 */
export type LiveLineChartRootProps = ChartAccessibleName &
  ChartFigureProps & {
    /**
     * The readings, oldest first. Append each reading as it arrives, and drop older ones as the feed
     * grows, keeping at least the window's worth. The chart draws only the window, and the table and
     * the description cover one window back from the latest reading. A reading out of order sorts by
     * time. Of readings that share a time the last wins, so a feed corrects its latest reading by
     * sending it again. Readings stamped ahead of the browser's clock move the window's end ahead
     * with them. Under reduced motion the window does not scroll, and each new reading redraws it
     * once, ending at the clock. Every cell is serializable, so a server component can pass it.
     */
    data: readonly LiveLineChartPoint[];
    /**
     * The latest value, which the line runs to at the window's right edge, the live dot marks and the
     * badge prints. Defaults to the latest reading's value. Pass it when the value ticks faster than
     * readings arrive. It takes the readings' bound, a finite number within ±1e15. The badge rolls
     * its digits to each new value, and under reduced motion changes them at once.
     */
    value?: number;
    /**
     * The window's length in milliseconds, which scrolls with the clock so its right edge is always
     * now. Defaults to `30_000`.
     */
    windowMs?: number;
    /** How values print on the axis, the badge, in the tooltip, the options, the table and the description. */
    valueFormat?: ValueFormat;
    /**
     * How a reading's time prints in the tooltip, the options, the table and the description, such as
     * `13:42:04` under `"time-seconds"`. The axis picks its own format from its tick step.
     */
    timeFormat?: LiveLineChartTimeFormat;
    /**
     * The value's name, such as `"Spotpris"`, which the tooltip, the options and the table print. The
     * plot's option reads the active reading's time, then its value after this name.
     */
    label?: string;
    /** The line's paint. The badge prints in its on-color role. */
    color?: ChartCategoricalRole | "chart-other";
    /**
     * The IANA zone of the market the readings describe, such as `"Europe/Oslo"`, which every time
     * prints in. The time axis puts its ticks on round times in this zone. Defaults to
     * `LocaleProvider`'s `timeZone`.
     */
    timeZone?: string;
    /**
     * Holds the window where it is while the readings keep arriving, so a reader can study it, and
     * stops the live dot's ping. A Root paused from its first render holds the readings it mounted
     * with, so mount it with readings. When it runs again, the window jumps to the clock's window
     * with the readings it held back. The window also stops scrolling while the chart is out of
     * view or its tab is hidden, and moves to the clock's window at once on the chart's return. Out
     * of view, the table and the description of a chart that is not paused still take each new
     * reading.
     */
    paused?: boolean;
    /**
     * Replaces the generated description verbatim. The generated one states the window's span, its
     * lowest and highest readings and the latest value.
     */
    description?: string;
    /**
     * The chart's parts. Root never inspects them. The plot is one tab stop. Its current option
     * enters the tab order once the browser measures and draws the plot. Focus starts at the latest
     * reading. ArrowLeft and ArrowRight step through the window's readings, Home and End go to the
     * oldest and the latest, and Escape hides the tooltip until the pointer moves or a key steps.
     * When the active reading scrolls out at the left edge, the oldest reading the window still
     * shows becomes active.
     */
    children?: ReactNode;
  };

/** The default window: 30 seconds. */
const DEFAULT_WINDOW_MS = 30_000;

/**
 * The browser's frames and the wall clock. The window ends at `Date.now()`, the clock the
 * consumer's feed stamps its readings with, so the two agree. The frame clock, `performance.now()`,
 * stops while a computer sleeps, so a wall clock read from it falls behind the readings' stamps,
 * and a window held at the latest reading would stop scrolling. Glides and frames keep the frame
 * clock.
 */
const LIVE_FRAMES: LiveClockHost = {
  ...BROWSER_FRAMES,
  epoch: () => Date.now(),
};

/**
 * The root of a live line chart: one value over a time window that scrolls with the clock, its
 * right edge always now, as a feed of readings arrives. It reads the readings from `data` and the
 * latest value from `value`, never from its children, and renders a named `figure` that holds the
 * description, the instructions, the plot's single tab stop, the parts and the status region, in
 * that order. The consumer owns the feed, and the chart only draws it.
 *
 * The window moves every frame at the pace of time, ahead of the browser's clock by as much as the
 * readings' stamps run ahead of it, and a new reading grows out of the last one on an ease-out
 * curve while the value axis eases to fit, inward more slowly than outward, so nothing jumps. The
 * loop stops while the chart is out of view or its tab is hidden, and on its return, as after a
 * pause or a new `windowMs`, draws the clock's window at once. The pointer moves the crosshair with
 * no glide, and a key step lands at once. Under reduced motion the chart moves nothing. Each new
 * reading redraws the window once, ending at the clock.
 * The server renders the final HTML around the plot, and the marks draw once the browser measures
 * it.
 *
 * @throws A `ChartCompositionError` of rule `time-axis-without-zone` with no zone, or
 *   `invalid-window` for a `windowMs` that is not a positive finite number. A `ChartDataError` of
 *   rule `invalid-x` or `non-finite-value` in development, for the first reading whose time or
 *   value is not a finite number within ±1e15, or `non-finite-live-value` for such a `value`.
 *   Production skips such readings, shows the latest reading's value for such a `value`, and warns
 *   once per rule.
 * @public
 */
export function LiveLineChartRoot({
  data,
  value,
  windowMs = DEFAULT_WINDOW_MS,
  valueFormat,
  timeFormat = "time-seconds",
  label,
  color = "chart-1",
  timeZone: ownZone,
  paused = false,
  description,
  children,
  style,
  ref,
  ...figure
}: LiveLineChartRootProps): ReactElement {
  const { locale, timeZone: providerZone } = useLocale();
  const timeZone = ownZone ?? providerZone;
  if (timeZone === undefined) {
    throw new ChartCompositionError(
      "LiveLineChart.Root",
      "time-axis-without-zone",
      'draws a time axis with no time zone. Pass timeZone on the Root or on LocaleProvider, the IANA zone of the data\'s market, such as "Europe/Oslo".'
    );
  }
  if (!Number.isFinite(windowMs) || windowMs <= 0) {
    throw new ChartCompositionError(
      "LiveLineChart.Root",
      "invalid-window",
      `received windowMs ${String(windowMs)}. Pass the window's length in milliseconds, such as 30_000.`
    );
  }
  // A value that ticks on its own re-reads no reading.
  const series = useMemo(() => parseLiveSeries(data), [data]);
  const { points } = series;
  const { latest: tip, issues: valueIssues } = useMemo(() => parseLiveLatest(points, value), [points, value]);
  const issues = useMemo(
    () => issueRecords("LiveLineChart.Root", [...series.issues, ...valueIssues], liveMessage),
    [series.issues, valueIssues]
  );
  useIssueWarnings(issues);

  const steadyValueFormat = useSteady(valueFormat ?? {}, sameShallow);
  // Each YAxis registers its own format's step, and the clock's domain leaves room for the coarsest.
  const [axisStep, registerAxisStep] = useAxisSteps();
  const finestStep = useMemo(
    () => Math.max(valueTickStep(steadyValueFormat), axisStep),
    [steadyValueFormat, axisStep]
  );
  const feed = useMemo(
    (): LiveFeed => ({ points, tip, duration: windowMs, finestStep }),
    [points, tip, windowMs, finestStep]
  );
  const [initialFeed] = useState(feed);
  const [clock] = useState(() => createLiveClock(LIVE_FRAMES, initialFeed));
  const [store] = useState(createLiveStore);
  const [drawing] = useState(createDrawGate);
  const id = useId();
  const rootRef = useRef<HTMLElement>(null);
  const figureRef = useMergedRefs(rootRef, ref);
  const plotRef = useRef<HTMLDivElement>(null);
  const { plot, probe, reads } = useMeasuredPlot(plotRef);
  useOpenDrawing(drawing);
  const reduced = useReducedMotion();
  const mode: LiveMode = paused ? "paused" : reduced ? "still" : "live";
  // The mode goes first, so a Root that mounts paused holds the first frame, at the latest reading.
  useLayoutEffect(() => {
    clock.setMode(mode);
  }, [clock, mode]);
  useLayoutEffect(() => {
    clock.feed(feed);
  }, [clock, feed]);
  // The loop runs only while some of the plot is in view, and starts 100 px before it scrolls in,
  // so its first visible frame is already the clock's.
  useEffect(() => {
    const element = plotRef.current;
    if (element === null) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        clock.setVisible(entries.some((entry) => entry.isIntersecting));
      },
      { rootMargin: "100px 0px" }
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [clock]);
  useActiveFollowsFrame(clock, store);

  const figureProps = definedProps(figure);
  const name = "aria-label" in figureProps ? figureProps["aria-label"] : undefined;
  const labelledBy = "aria-labelledby" in figureProps ? figureProps["aria-labelledby"] : undefined;
  // Inline format objects that name the same options are no change.
  const steadyTimeFormat = useSteady(timeFormat, sameShallow);
  const text = useMemo(
    (): LiveText => ({
      locale,
      timeZone,
      timeFormat: steadyTimeFormat,
      valueFormat: steadyValueFormat,
      label,
    }),
    [locale, timeZone, steadyTimeFormat, steadyValueFormat, label]
  );
  const [announcement, setAnnouncement] = useState({ text: "", count: 0 });
  const announce = useCallback((next: string) => {
    setAnnouncement((previous) => ({ text: next, count: previous.count + 1 }));
  }, []);
  const context = useMemo(
    (): LiveLineRootContextValue => ({
      text,
      clock,
      initialFeed,
      store,
      id,
      name,
      drawing,
      mode,
      announce,
      registerAxisStep,
      finestStep,
    }),
    [text, clock, initialFeed, store, id, name, drawing, mode, announce, registerAxisStep, finestStep]
  );
  // The description reads the feed the plot shows, as every readout does, so a paused chart's
  // description holds still with it.
  const shown = useShownFeed(context);
  const spokenDescription = useMemo(
    () => description ?? liveDescription(text, shown.points, shown.duration, shown.tip),
    [description, text, shown]
  );
  const depth = useChartDepth();
  return (
    <ChartOwnScope>
      <LiveLineRootContext value={context}>
        <figure
          ref={figureRef}
          data-slot="chart"
          data-chart="live-line"
          data-chart-depth={depth}
          style={{
            "--chart-series-paint": `var(--${color})`,
            "--_badge-ink": `var(--${color}-foreground)`,
            ...style,
          }}
          {...figureProps}>
          <p id={`${id}-description`} data-slot="chart-description">
            {spokenDescription}
          </p>
          <p id={`${id}-instructions`} data-slot="chart-instructions">
            {LIVE_STRINGS[locale].instructionsLive}
          </p>
          <div data-slot="chart-frame">
            <div
              ref={plotRef}
              data-slot="chart-plot"
              data-skeleton-part={"chart-plot" satisfies SkeletonPart}
              aria-hidden="true">
              {probe}
              {plot === null && points.length > 0 ? <PlotLoader /> : null}
            </div>
            <LiveLinePlotContext value={plot}>
              <PlotReadsContext value={reads}>
                <LiveSurface labelledBy={labelledBy} />
                {children}
              </PlotReadsContext>
            </LiveLinePlotContext>
          </div>
          <StatusRegion text={announcement.text} count={announcement.count} />
        </figure>
      </LiveLineRootContext>
    </ChartOwnScope>
  );
}

Object.assign(LiveLineChartRoot, { displayName: "LiveLineChart.Root" });
