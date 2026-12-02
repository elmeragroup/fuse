"use client";

import { useCallback, useId, useInsertionEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { useMergedRefs } from "../../hooks/use-merged-refs";
import { useReducedMotion } from "../../hooks/use-reduced-motion";
import { definedProps } from "../../internal/defined-props";
import { useLocale } from "../../intl/locale-context";
import type { SkeletonPart } from "../../theme/tokens/skeleton-roles";
import { createAxisRecord } from "./chart-axis-format";
import { keyDomains, useChartCommit } from "./chart-commit";
import { partOutsidePanel, useChartRoot } from "./chart-context";
import type { ChartLayoutContextValue, ChartRootContextValue, PanelEntry } from "./chart-context";
import { writeAttribute, writeStyle } from "./chart-dom";
import { useOpenDrawing } from "./chart-draw-gate";
import { useEntrance } from "./chart-entrance";
import { createChartFollowers, stepCause } from "./chart-followers";
import type { ActiveSlot, ChartFollowers } from "./chart-followers";
import { useIssueWarnings } from "./chart-issue-warnings";
import { createChartLabels } from "./chart-labels";
import { BROWSER_FRAMES, createChartMotion, createFrameOwner } from "./chart-motion";
import type { ChartMotion, FrameOwner } from "./chart-motion";
import { ChartOwnScope, useChartDepth } from "./chart-own-scope";
import { colorFamilyError, nonFiniteThresholds } from "./chart-paint";
import { chartPart, partSelector } from "./chart-part-marker";
import { createChartPaths } from "./chart-paths";
import { usePanelSpan } from "./chart-plot";
import { useMeasuredPlot } from "./chart-plot-measure";
import { cartesianReadout } from "./chart-readout-cartesian";
import { ChartReadoutContext, ChartSelectionContext } from "./chart-readout-port";
import { createChartRiders } from "./chart-riders";
import {
  ChartLayoutContext,
  ChartPlotContext,
  ChartRootContext,
  ChartRootPlotContext,
  PlotReadsContext,
} from "./chart-scope-contexts";
import { PlotLoader } from "./chart-skeleton";
import { discardStackFloors, flushStackFloors } from "./chart-stack-floors";
import { sameConfig, sameShallow, useSteady } from "./chart-steady";
import { paintStep } from "./chart-step-snap";
import { applyDefault, createChartStore } from "./chart-store";
import type { ChartSnapshot, EmphasisEntry, PaintedStep } from "./chart-store";
import { ChartStatus, ChartSurface } from "./chart-surface";
import { chartDescription } from "./chart-text";
import type { LinearXText, TextContext } from "./chart-text";
import type {
  ChartAccessibleName,
  ChartConfig,
  ChartFigureProps,
  ChartIntro,
  ChartRow,
  ChartRowOf,
  ChartScalar,
  ChartSelectionChangeReason,
  ChartSelectionProps,
  ChartSeriesConfigCheck,
  ChartXAxisKind,
  ChartXKey,
  ChartXScaleProps,
  ValueFormat,
  XFormat,
} from "./chart-types";
import { CHART_STRINGS } from "./format/chart-strings";
import { seriesLabel } from "./format/series-label";
import { buildCartesianModel } from "./layout/cartesian-model";
import type { CartesianModel } from "./layout/cartesian-model";
import { intervalNests } from "./layout/coarse-slots";
import {
  ChartCompositionError,
  ChartDataError,
  DATA_MESSAGES,
  dataMessage,
  isChartDevelopment,
  issueRecords,
} from "./layout/errors";
import type { IssueRecord } from "./layout/errors";
import { sameItems } from "./layout/same-items";
import { numberOf, stringOf } from "./layout/scalar";
import { linearSlots, sameSlotScale, windowLinearSlots } from "./layout/slot-scale";
import type { SlotScale } from "./layout/slot-scale";
import { keepSlot } from "./layout/slot-window";
import { EMPTY_DOMAIN } from "./layout/value-domain";
import { createRowPlacer, instantOf, slotOf, slotX } from "./layout/x-domain";

/**
 * Props for `Chart.Root`, the root of every cartesian chart. `Chart.Root` takes every kind of x
 * axis. The props type admits a slot axis, a time or category one, by default, which is one object
 * type, so a wrapper can `Omit` or `Pick` its props and forward the rest to `Chart.Root`. A wrapper
 * around a linear axis passes "linear" as `TAxis`, or "slot" | "linear" for both kinds, which is a
 * union that keeps each kind's x props together, so it narrows on `xScale` before it omits any.
 *
 * @template TRow - The row type, inferred from `data`.
 * @template TConfig - The config, inferred with its literal keys.
 * @template TXKey - The x column, inferred from `xKey`.
 * @template TAxis - The kinds of x axis the props admit, "slot" by default.
 * @beta
 */
export type ChartRootProps<
  TRow extends ChartRowOf<TRow> = ChartRow,
  TConfig extends ChartConfig = ChartConfig,
  TXKey extends ChartXKey<TRow> = ChartXKey<TRow>,
  TAxis extends ChartXAxisKind = "slot",
> = ChartAccessibleName &
  ChartFigureProps &
  ChartSelectionProps<keyof TConfig & string> &
  ChartXScaleProps<TRow[TXKey], TAxis> & {
    /**
     * The rows, one per slot or category. Every cell is serializable, so a server component passes
     * it. The plot keeps its height and draws no mark until the browser measures it, and a loading
     * icon fades in at its middle if that takes more than a moment. A new `data` moves the marks
     * over 480 ms. A new `data` that moves the window by whole slots, such as an append that drops
     * the first row, slides the marks over the time since the previous `data` when that is shorter.
     * A feed faster than 480 ms then finishes each slide before the next one starts.
     */
    data: readonly TRow[];
    /**
     * One entry per series, keyed by the number column it reads. Each entry is a `ChartSeriesConfig`
     * with a required `label` and `color` and an optional `format`, `icon`, `barVariant`, `stack`,
     * `missing`, `projectedFrom`, `qualityKey` and `interval`. Write it
     * `as const satisfies ChartConfig`, so a misspelled literal `qualityKey` fails the type.
     *
     * Series that share a `stack` id stack in one column. A series `interval` coarser than Root's,
     * such as hourly usage under quarter-hour prices, draws each value across the Root slots of its
     * own slot, and the option, the tooltip and the table name that slot. Fuse never sums or
     * averages.
     *
     * A `color` is a role, a list of two or more roles, a scale or a threshold. A role list is a
     * decorative gradient that never follows the value. A scale, "chart-seq" or "chart-diverging",
     * bins each value into 7 steps, and the diverging scale centers them on 0, so a negative value
     * takes a mirrored step below the solid zero line. A bar paints its step, and a Line or Area
     * paints a gradient along the value axis. A threshold, `{ threshold, below, above }`, paints
     * `above` on values above `threshold` and `below` on values at or below it, and the legend
     * lists both sides. A line and its fill change color where they cross the threshold, and a
     * bar, the active dot, the markers and the tooltip swatch paint their own side. The tooltip,
     * the table and spoken text keep the series' own label. Fuse computes no threshold, so pass the
     * same number to a `ReferenceLine` to show it. A stacked Line or Area, or one under
     * `stackOffset="expand"`, throws `scale-color-on-stack` for a scale or a threshold. Set
     * `--chart-color-<key>` on Root for a color outside the roles.
     */
    config: TConfig & ChartSeriesConfigCheck<TConfig, TRow>;
    /**
     * The x column. It names a column with no null values. A `Date` or epoch-milliseconds column
     * makes a time axis, which needs `interval`, and a string column makes a category axis in data
     * order. A number column under `xScale="linear"` makes a linear axis instead.
     */
    xKey: TXKey;
    /**
     * How the series of a stack id add up. "diverging" stacks negative values below zero. "expand"
     * scales each column to a total of 1, so each part reads as its share.
     */
    stackOffset?: "diverging" | "expand";
    /**
     * Whether the value axis reaches 0. "none" lets a Line-only layout leave 0 out, and Bar and Area
     * throw `baseline-required` under it. It governs the default layout only. Each Panel takes its
     * own.
     */
    yBaseline?: "zero" | "none";
    /**
     * Values the default layout's y domain must reach, such as a price cap. Root never reads its
     * children, so a `ReferenceLine` or `ReferenceArea` outside the data reaches the axis only
     * through this list. Each Panel takes its own.
     */
    yInclude?: readonly number[];
    /**
     * The entrance wipe origin, physical under `dir="rtl"` too. "none" turns the entrance off. The
     * entrance plays once, the first time a third of the plot's height is in view, or half the
     * height of the viewport or of the scroll container that clips a taller plot, whether the chart
     * hydrated server HTML or mounted in the browser. Until then Root writes
     * `data-entrance="waiting"` and the marks wait at the entrance's first frame: bars at their
     * base, and lines, areas and dots clipped from the origin. The axes, the legend, the table and
     * the chart's name render at once. Root writes `data-entrance="played"` as the entrance starts,
     * and drops it once the wipe of lines, areas and dots has run or is cut short, or at once when
     * no line, area or dots wipe in. Scrolling away and back, hiding the chart and showing it
     * again, even mid-wipe, or a new origin never replays it, and a line or an area added later
     * never wipes in. A data update while the entrance waits plays it with the latest data. Reduced
     * motion, "none" and printing draw the marks at rest at once. A Bar behind its own Suspense
     * boundary that arrives while the entrance waits grows with the rest, and one that arrives
     * after the entrance started draws at rest. A bar that a data update adds after the entrance
     * writes `data-intro="fade"` on itself and fades in. A bar that an `xRange` change adds writes
     * `data-intro="none"` and takes its place at once.
     */
    "data-intro"?: ChartIntro;
    /** "past" fades marks whose slot ended before `now`. */
    "data-fade"?: "past";
    /** Replaces the generated description verbatim. */
    description?: string;
    /**
     * The chart's parts, painted in their source order. Root never inspects them, so a server
     * component can compose them.
     */
    children?: ReactNode;
  };

/**
 * Throws for props a linear axis cannot take. The props type forbids them, and the check also
 * reaches an untyped caller.
 *
 * @throws {ChartCompositionError} `x-type-mismatch` for a time-axis prop, and
 *   `horizontal-linear-axis` under `orientation="horizontal"`.
 */
function assertLinearAxis(props: {
  readonly interval: unknown;
  readonly period: unknown;
  readonly now: unknown;
  readonly timeZone: unknown;
  readonly orientation: "vertical" | "horizontal";
}): void {
  const timeProp = (["interval", "period", "now", "timeZone"] as const).find(
    (name) => props[name] !== undefined
  );
  if (timeProp !== undefined) {
    throw new ChartCompositionError(
      "Chart.Root",
      "x-type-mismatch",
      `received ${timeProp} under xScale="linear", which places numbers and has no time axis. Leave ${timeProp} out, or pass xScale="band" or "point" for a time axis.`
    );
  }
  if (props.orientation === "horizontal") {
    // A horizontal linear axis is open work, tracked in #704.
    throw new ChartCompositionError(
      "Chart.Root",
      "horizontal-linear-axis",
      'draws xScale="linear" under orientation="horizontal", which gives each row a row of its own and has no numeric axis down the side. Pass orientation="vertical", or xScale="band" for horizontal bars.'
    );
  }
}

/** Orders two Panels as their plots sit on the page. */
function inPageOrder(a: PanelEntry, b: PanelEntry): number {
  const [first, second] = [a.plot(), b.plot()];
  if (first === null || second === null || first === second) return 0;
  return first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
}

/**
 * The error of Panels that break the Panel layouts: a key listed by two Panels and a config key
 * that no Panel lists. It reads every Panel of the current tree, so it runs once their effects
 * have registered them all.
 *
 * @returns The error, or null when the Panels cover every key once.
 */
function panelsError(config: ChartConfig, panels: readonly PanelEntry[]): ChartCompositionError | null {
  const owners = new Set<string>();
  for (const { layout } of panels) {
    for (const key of layout.keys) {
      if (owners.has(key)) {
        return new ChartCompositionError(
          "Chart.Panel",
          "series-in-two-panels",
          `lists ${JSON.stringify(key)}, which another Chart.Panel lists too, so it would have two y domains. List each config key in one Panel.`
        );
      }
      owners.add(key);
    }
  }
  const outside = Object.keys(config).find((key) => !owners.has(key));
  return outside === undefined
    ? null
    : new ChartCompositionError(
        "Chart.Root",
        "key-outside-panels",
        `has config key ${JSON.stringify(outside)}, which no Chart.Panel lists, so it has no y domain. Add it to one Panel's series.`
      );
}

/** One end of an x range as a comparable string. */
function rangePart(value: ChartScalar): string {
  if (value instanceof Date) return `t${String(value.getTime())}`;
  return stringOf(value) === undefined ? `n${String(numberOf(value))}` : `s${stringOf(value) ?? ""}`;
}

/** Whether two ranges name the same two values, compared as tuples. */
function sameRange(
  a: readonly [ChartScalar, ChartScalar] | undefined,
  b: readonly [ChartScalar, ChartScalar] | undefined
): boolean {
  if (a === undefined || b === undefined) return a === b;
  return rangePart(a[0]) === rangePart(b[0]) && rangePart(a[1]) === rangePart(b[1]);
}

/** What `non-finite-threshold` says after the part, naming the series. */
function thresholdMessage(key: string): string {
  return `${DATA_MESSAGES["non-finite-threshold"]} Series ${JSON.stringify(key)}.`;
}

/** Throws for config that cannot draw: a key that names no column of any row. */
function assertConfigFits(config: ChartConfig, data: readonly ChartRow[]): void {
  const keys = Object.keys(config);
  if (data.length > 0) {
    const absent = keys.find((key) => data.every((row) => !Object.hasOwn(row, key)));
    if (absent !== undefined) {
      throw new ChartCompositionError(
        "Chart.Root",
        "unknown-key",
        `has config key ${JSON.stringify(absent)}, which names no column of any row. Name a number column of the rows.`
      );
    }
  }
}

/** Whether an animation ends, so `finish()` can jump it to its end. */
function isFinite(animation: Animation): boolean {
  return Number.isFinite(animation.effect?.getComputedTiming().endTime ?? Number.POSITIVE_INFINITY);
}

/** The active slot inside the effective window, which the followers draw. */
function activeSlot(snapshot: ChartSnapshot, model: CartesianModel): ActiveSlot {
  const window = model.window;
  const { active, near } = snapshot;
  if (window === null || active === null || active < window.first || active > window.last) return null;
  return { slot: active, near };
}

/**
 * The slot at `x` inside the model's window, or null while the window holds none. The window rule
 * applies to the default's first activation alone. A pending default outside the window stays
 * pending until a window or data update holds it, so the carry-over never moves a hidden default
 * onto the window's first slot. Once the default is active, a window that narrows past it carries
 * the active slot as it carries any other.
 */
function windowSlot(model: CartesianModel, x: ChartScalar): number | null {
  const window = model.window;
  if (x === undefined || window === null) return null;
  const slot = slotOf(model.domain, x);
  return slot >= window.first && slot <= window.last ? slot : null;
}

/**
 * Writes the active state onto Root, where the dim rules read it. Only these attributes change on
 * enter and leave, so a pointer move restyles no mark.
 */
function markActive(root: HTMLElement, snapshot: ChartSnapshot, active: ActiveSlot): void {
  writeAttribute(root, "data-active", active === null ? null : (snapshot.source ?? ""));
  writeAttribute(root, "data-pinned", snapshot.pinned && active !== null ? "" : null);
  writeAttribute(root, "data-near", active !== null && snapshot.near !== null ? snapshot.near : null);
}

/**
 * Provides the Root's readout, which the shared parts read the Root through. It changes with the
 * Root's context alone, so a pointer move renders no part that reads only the readout.
 */
function ReadoutScope({ children }: { readonly children: ReactNode }): ReactElement {
  const context = useChartRoot("Chart.Root");
  const readout = useMemo(() => cartesianReadout(context), [context]);
  return <ChartReadoutContext value={readout}>{children}</ChartReadoutContext>;
}

/**
 * Root's animation loop on the browser's frame clock. A mark that leaves while followers draw from
 * it repaints them, so each joins what still draws its series.
 */
function browserMotion(reduced: boolean, followers: ChartFollowers): ChartMotion {
  return createChartMotion(BROWSER_FRAMES, reduced, () => {
    followers.refresh();
  });
}

/**
 * The root of every cartesian chart, also exported as `AreaChart.Root`, `BarChart.Root` and
 * `LineChart.Root`. It reads the series from `config`, never from its children, and renders a
 * named `figure` that holds the description, the instructions, the plot's single tab stop, the
 * parts and the status region, in that order.
 *
 * @template TRow - The row type, inferred from `data`.
 * @template TConfig - The config, inferred with its literal keys.
 * @template TXKey - The x column, inferred from `xKey`.
 * @beta
 */
export function ChartRoot<
  TRow extends ChartRowOf<TRow>,
  const TConfig extends ChartConfig,
  TXKey extends ChartXKey<TRow>,
>({
  data,
  config,
  xKey,
  xScale = "band",
  orientation = "vertical",
  stackOffset = "diverging",
  yBaseline = "zero",
  yInclude,
  xRange,
  defaultXRange,
  defaultActiveX,
  selectedKey,
  defaultSelectedKey,
  onSelectedKeyChange,
  interval,
  period,
  now,
  timeZone: ownZone,
  xFormat,
  xLabel,
  xInclude,
  description,
  children,
  style,
  ref,
  ...figure
}: ChartRootProps<TRow, TConfig, TXKey, ChartXAxisKind>): ReactElement {
  const { locale, timeZone: providerZone } = useLocale();
  const linear = xScale === "linear";
  if (linear) assertLinearAxis({ interval, period, now, timeZone: ownZone, orientation });
  // A linear axis reads no zone, so the provider's never makes it a time axis.
  const timeZone = linear ? undefined : (ownZone ?? providerZone);
  if (interval !== undefined && timeZone === undefined) {
    throw new ChartCompositionError(
      "Chart.Root",
      "time-axis-without-zone",
      'draws a time axis with no time zone. Pass timeZone on the Root or on LocaleProvider, the IANA zone of the data\'s market, such as "Europe/Oslo".'
    );
  }
  assertConfigFits(config, data);
  for (const [key, entry] of Object.entries(config)) {
    if (
      entry.interval !== undefined &&
      (interval === undefined || !intervalNests(interval, entry.interval))
    ) {
      throw new ChartCompositionError(
        "Chart.Root",
        "interval-not-nested",
        interval === undefined
          ? `has config ${JSON.stringify(key)} interval ${JSON.stringify(entry.interval)} on a ${linear ? "linear" : "category"} axis. A series interval needs Root's time axis, so pass interval on Chart.Root.`
          : `has config ${JSON.stringify(key)} interval ${JSON.stringify(entry.interval)}, which does not nest Root's ${JSON.stringify(interval)}. Root's interval is the finest in the chart, so give Root the finest one, and give a series an interval that holds whole Root slots.`
      );
    }
    if (entry.projectedFrom === undefined) continue;
    const named = linear
      ? numberOf(entry.projectedFrom) !== undefined
      : (interval !== undefined) !== (stringOf(entry.projectedFrom) !== undefined);
    if (named) continue;
    throw new ChartCompositionError(
      "Chart.Root",
      "x-type-mismatch",
      linear
        ? `received a ${stringOf(entry.projectedFrom) === undefined ? "Date" : "string"} as config ${JSON.stringify(key)} projectedFrom on a linear axis. Pass the x number.`
        : interval === undefined
          ? `received a Date or number as config ${JSON.stringify(key)} projectedFrom on a category axis. Pass the category string.`
          : `received a string as config ${JSON.stringify(key)} projectedFrom on a time axis. Pass a Date or epoch milliseconds, because a date-only string parses as UTC midnight and lands on the wrong day.`
    );
  }
  const nowInstant = now === undefined ? undefined : instantOf(now);
  const range = xRange ?? defaultXRange;
  // A range compares by value, part by part, so an inline xRange array that names the same slots
  // is no change, and no delimiter can make two different ranges look alike. yInclude, period and
  // config compare by value too, so a parent's re-render never reads as a data update that
  // restarts every tween, and never hands the parts a new context.
  const windowRange = useSteady(range, sameRange);
  const include = useSteady(yInclude, sameItems);
  const includeX = useSteady(xInclude, sameItems);
  const modelPeriod = useSteady(period, sameRange);
  const modelConfig = useSteady<ChartConfig>(config, sameConfig);
  // The placer keeps the last placement while every x reads the same, so a value update keeps the
  // domain object, and the axis ticks and slot keys, which read the domain alone, are not recomputed.
  const [placeRows] = useState(createRowPlacer);
  const model = useMemo(
    () =>
      buildCartesianModel(
        {
          rows: data,
          series: Object.entries(modelConfig).map(
            ([key, entry]) =>
              [
                key,
                {
                  stack: entry.stack,
                  qualityKey: entry.qualityKey,
                  projectedFrom: entry.projectedFrom,
                  interval: entry.interval,
                },
              ] as const
          ),
          xKey,
          ...(linear
            ? { linear: { include: includeX ?? [] } }
            : {
                time:
                  interval === undefined || timeZone === undefined
                    ? undefined
                    : {
                        interval,
                        timeZone,
                        period:
                          modelPeriod === undefined
                            ? undefined
                            : [instantOf(modelPeriod[0]), instantOf(modelPeriod[1])],
                        now: nowInstant,
                      },
              }),
          stackOffset,
          baseline: yBaseline,
          include: include ?? [],
          xRange: windowRange,
        },
        placeRows
      ),
    [
      placeRows,
      data,
      modelConfig,
      xKey,
      linear,
      includeX,
      interval,
      timeZone,
      modelPeriod,
      nowInstant,
      stackOffset,
      yBaseline,
      include,
      windowRange,
    ]
  );
  const reduced = useReducedMotion();
  const [followers] = useState(createChartFollowers);
  const [motion] = useState(() => browserMotion(reduced, followers));
  // Every mark a commit renders places itself in a layout effect before Root's own, so Root's
  // first one settles the stack floors they drew once for the commit, before any reader paints.
  useLayoutEffect(() => {
    flushStackFloors(motion);
  });
  // Once Root unmounts, the stack floors its leaving marks invalidate have nothing to paint.
  useLayoutEffect(
    () => () => {
      discardStackFloors(motion);
    },
    [motion]
  );
  // The mounted Panels: the registry their effects write, and its snapshot in Panel order, which
  // renders. A Panel rule breaks only once the whole current tree has registered.
  const [registry] = useState(() => new Set<PanelEntry>());
  const [panels, setPanels] = useState<readonly PanelEntry[]>([]);
  const domains = useMemo(() => keyDomains(model, stackOffset, panels), [model, stackOffset, panels]);
  const colorRule = useMemo(
    () => colorFamilyError("Chart.Root", modelConfig, Object.keys(modelConfig)),
    [modelConfig]
  );
  // The mounted Bars, which register after they mount, so a data update knows which series draw bars.
  const [bars] = useState(
    () =>
      new Map<
        object,
        {
          readonly key: string;
          readonly grouped: boolean;
          readonly layout: FrameOwner;
        }
      >()
  );
  // Which kind of commit produced this model, and the keys its marks render under.
  const commit = useChartCommit(
    { model, data, config: modelConfig, range: windowRange, domains, panels, orientation },
    motion,
    bars
  );
  // An app often computes a threshold from its data, such as the average of an empty period, so a
  // non-finite one is a data rule with a fallback, not a composition error.
  const thresholdKeys = useMemo(() => nonFiniteThresholds(modelConfig), [modelConfig]);
  // A broken cell throws before a broken threshold in development, and warns before it in production.
  const issues = useMemo((): IssueRecord[] => {
    const records = issueRecords("Chart.Root", model.issues, (issue, count) =>
      dataMessage(issue, model.rowAt, count)
    );
    for (const key of thresholdKeys) {
      if (isChartDevelopment()) {
        throw new ChartDataError("Chart.Root", "non-finite-threshold", thresholdMessage(key));
      }
      records.push({
        rule: "non-finite-threshold",
        subject: key,
        message: `Chart.Root ${thresholdMessage(key)}`,
      });
    }
    return records;
  }, [model.issues, model.rowAt, thresholdKeys]);
  // Each rule warns once per subject: a second absent column under the same rule warns too, a
  // thousand broken cells of one column warn once, and a render that repeats a problem stays quiet.
  const warnOnce = useIssueWarnings(issues);

  const id = useId();
  // Root reads `defaultActiveX` at mount alone, as `defaultValue` works, and finds its slot in each
  // model after.
  const [requestedX] = useState(defaultActiveX);
  const defaultSlot = windowSlot(model, requestedX);
  const [store] = useState(() => createChartStore(defaultSlot));
  const rootRef = useRef<HTMLElement>(null);
  // Root reads its own figure for the active state and the entrance, and a consumer ref gets it too.
  const figureRef = useMergedRefs(rootRef, ref);
  const frameRef = useRef<HTMLDivElement>(null);
  const plotRef = useRef<HTMLDivElement>(null);
  // Root's plot spans its Panels' plots, so its probe places their span once per commit, before
  // it measures the plot.
  const span = usePanelSpan(frameRef, panels);
  const placeSpan = span.follow;
  const { plot, probe, reads } = useMeasuredPlot(plotRef, span.place);
  // The marks draw at the entrance's first frame while it waits.
  useOpenDrawing(store.drawing);
  const modelRef = useRef(model);
  useLayoutEffect(() => {
    motion.setReduced(reduced);
    // Each follower repaints as a commit, which ends any glide it runs, so reduced motion that
    // turns on mid-glide shows every follower at rest at once.
    followers.refresh();
  }, [motion, reduced, followers]);
  const [labels] = useState(createChartLabels);
  const [paths] = useState(createChartPaths);
  const [riders] = useState(createChartRiders);
  const [axis] = useState(createAxisRecord);
  // The default layout's frame, which names its marks' tweens to the loop for the Root's life.
  const [owner] = useState(() => createFrameOwner("root"));
  // The active slot, series and source last painted, so a store change that moves none of them
  // paints nothing. A key that takes over the slot a pointer glides to still paints, and lands it.
  const paintedRef = useRef<PaintedStep>([null, null, null]);
  // The store's count of `active` writes when a new model reaches the DOM. Insertion effects run
  // before any ref or layout effect of the commit, so a write after this mark, such as a focus from
  // a ref or a child's layout effect, names a slot of the new model, and the carry-over below
  // leaves it as it is.
  const writesAtModel = useRef(0);
  useInsertionEffect(() => {
    writesAtModel.current = store.activeWrites();
  }, [model, store]);
  useLayoutEffect(() => {
    const previous = modelRef.current;
    modelRef.current = model;
    const { active } = store.get();
    if (previous !== model && active !== null && store.activeWrites() === writesAtModel.current) {
      // The active slot keeps its x across new data, or gives way to the window's first slot.
      const window = model.window;
      const kept = window === null ? null : keepSlot(model.domain, window, slotX(previous.domain, active));
      paintedRef.current = [kept, store.get().near, store.get().source];
      store.set({ active: kept });
    }
    applyDefault(store, paintedRef, defaultSlot, "pending");
    const slot = activeSlot(store.get(), model);
    if (rootRef.current) markActive(rootRef.current, store.get(), slot);
    // Each follower asks its own commit classifier how to reach the carried-over slot.
    followers.paint(slot, "commit");
  }, [model, store, followers, commit.update, plot, orientation, defaultSlot]);
  // Root notes each data update to its loop before any mark's layout effect places for it, as
  // insertion effects all run first, so a slide paced to its feed reads the gap since the `data`
  // before, even one that moved no mark.
  useInsertionEffect(() => {
    if (commit.update.kind === "data") motion.dataUpdated(commit.update);
  }, [commit.update, motion]);
  // A range step applies every mark's geometry at once and cancels a running data update, the
  // tweens of the loop and the opacity fade of a bar that the update added alike. An update that
  // relays the plot ends every tween too, so no mark it leaves alone glides through the new ones.
  useLayoutEffect(() => {
    const root = rootRef.current;
    // While the entrance waits, every mark already snapped or waits at its first frame.
    if (store.get().phase === "waiting") return;
    if (commit.update.relays) motion.finish();
    if (commit.update.kind !== "range" || root === null) return;
    motion.finish();
    for (const animation of root.getAnimations({ subtree: true }))
      if (isFinite(animation)) animation.finish();
  }, [commit.update, motion, store]);
  useLayoutEffect(
    () =>
      store.subscribe(() => {
        const snapshot = store.get();
        const slot = activeSlot(snapshot, modelRef.current);
        if (rootRef.current) markActive(rootRef.current, snapshot, slot);
        const [active, near, source] = paintedRef.current;
        if (snapshot.active === active && snapshot.near === near && snapshot.source === source) return;
        paintedRef.current = [snapshot.active, snapshot.near, snapshot.source];
        // A pointer step may glide its followers, and a key step lands them, and the tick fades it
        // sets off, at once.
        const cause = stepCause(snapshot.source);
        paintStep(rootRef.current, cause === "snap-step" ? "snap" : "glide", () => {
          followers.paint(slot, cause);
        });
      }),
    [store, followers]
  );
  const figureProps = definedProps(figure);
  const name = "aria-label" in figureProps ? figureProps["aria-label"] : undefined;
  const labelledBy = "aria-labelledby" in figureProps ? figureProps["aria-labelledby"] : undefined;
  const [ownSelected, setOwnSelected] = useState<string | null>(defaultSelectedKey ?? null);
  const requested = selectedKey === undefined ? ownSelected : selectedKey;
  // A key that names no config key acts as null, and Root calls no callback for it.
  const selected = requested !== null && Object.hasOwn(modelConfig, requested) ? requested : null;
  const strings = CHART_STRINGS[locale];
  // An inline xFormat object that names the same options is no change either. A linear axis reads
  // it as its numbers' format, and a time axis as its slots'.
  const steadyFormat = useSteady<XFormat | ValueFormat | undefined>(xFormat, sameShallow);
  // A linear axis's x words keep their identity across data updates, so its ticks and slot labels do.
  const xValue = useMemo(
    (): LinearXText | undefined =>
      // SAFETY: under xScale="linear" the props type xFormat as a ValueFormat.
      linear ? { format: (steadyFormat ?? {}) as ValueFormat, label: xLabel } : undefined,
    [linear, steadyFormat, xLabel]
  );
  const text = useMemo(
    (): TextContext => ({
      config: modelConfig,
      locale,
      model,
      // SAFETY: under a band or point scale the props type xFormat as an XFormat.
      xFormat: linear ? undefined : (steadyFormat as XFormat | undefined),
      xValue,
      now: nowInstant,
    }),
    [linear, modelConfig, locale, model, steadyFormat, xValue, nowInstant]
  );
  // Where the window's slots sit along the slot axis. A linear axis's slots keep their identity
  // while they place alike, so a data update that keeps every x keeps every frame.
  const slotScale = useSteady<SlotScale>(
    xScale === "linear" ? (windowLinearSlots(model) ?? linearSlots([], EMPTY_DOMAIN)) : xScale,
    sameSlotScale
  );
  // What a selection reads when it happens, so `select` keeps one identity for the Root's life and
  // an inline `onSelectedKeyChange` never hands the parts a new context.
  const selection = useRef({ selected, onSelectedKeyChange, text });
  useLayoutEffect(() => {
    selection.current = { selected, onSelectedKeyChange, text };
  });
  const select = useCallback(
    (key: string | null, reason: ChartSelectionChangeReason, event: Event | undefined): void => {
      const latest = selection.current;
      if (key === latest.selected) return;
      setOwnSelected(key);
      // SAFETY: key is a config key or null, which is what TConfig's key union holds at runtime.
      latest.onSelectedKeyChange?.(key as (keyof TConfig & string) | null, { reason, event });
      const words = CHART_STRINGS[latest.text.locale];
      store.announce(
        key === null || !Object.hasOwn(latest.text.config, key)
          ? words.selectionCleared
          : words.selected(seriesLabel(latest.text, key).text)
      );
    },
    [store]
  );
  const toggleGroups = useRef(0);
  const registerToggleGroup = useCallback((): (() => void) => {
    toggleGroups.current += 1;
    return () => {
      toggleGroups.current -= 1;
    };
  }, []);
  const getRoot = useCallback((): HTMLElement | null => rootRef.current, []);
  const hasToggles = useCallback((): boolean => toggleGroups.current > 0, []);
  const highlight = useCallback(
    (key: string | null): void => {
      const root = rootRef.current;
      if (root === null) return;
      const seriesIndex = key === null ? -1 : Object.keys(modelConfig).indexOf(key);
      writeAttribute(root, "data-highlight", seriesIndex === -1 ? null : "");
      writeStyle(root, "--chart-highlight", seriesIndex === -1 ? null : String(seriesIndex));
    },
    [modelConfig]
  );
  const registerBar = useCallback(
    (key: string, grouped: boolean, layout: FrameOwner): (() => void) => {
      const token = {};
      bars.set(token, { key, grouped, layout });
      if (isChartDevelopment()) {
        // Bars in two Panels draw in two plots, so only loose Bars of one layout overlap.
        const loose = [...bars.values()]
          .filter((bar) => !bar.grouped && bar.layout === layout)
          .map((bar) => bar.key);
        const stackOf = new Map(Object.entries(modelConfig).map(([name, entry]) => [name, entry.stack]));
        const pair = loose.flatMap((first, index) =>
          loose
            .slice(index + 1)
            .filter((second) => second !== first)
            .filter(
              (second) => stackOf.get(first) === undefined || stackOf.get(first) !== stackOf.get(second)
            )
            .map((second) => [first, second] as const)
        )[0];
        if (pair !== undefined) {
          warnOnce(
            "bars-overlap",
            pair.join(" "),
            `Chart.Bar draws ${JSON.stringify(pair[0])} and ${JSON.stringify(pair[1])} over each other, because they sit outside a Chart.BarGroup and share no stack id. Wrap them in <Chart.BarGroup series={[…]}> to draw them side by side.`
          );
        }
      }
      return () => {
        bars.delete(token);
      };
    },
    [bars, modelConfig, warnOnce]
  );
  const drawsBar = useCallback(
    (key: string): boolean => [...bars.values()].some((bar) => bar.key === key),
    [bars]
  );
  const registerEmphasis = useCallback(
    (key: string, entry: EmphasisEntry): (() => void) => {
      store.set({ emphasis: { ...store.get().emphasis, [key]: entry } });
      return () => {
        store.set({
          emphasis: Object.fromEntries(Object.entries(store.get().emphasis).filter(([name]) => name !== key)),
        });
      };
    },
    [store]
  );
  // The plot parts that draw in the default layout. One beside a Panel breaks the Panel rules, and
  // a registration while Panels exist renders Root again, so its check below runs.
  const [rootParts] = useState(() => new Map<object, string>());
  const [rootPartsSeen, setRootPartsSeen] = useState(0);
  const registerRootPart = useCallback(
    (part: string): (() => void) => {
      const token = {};
      rootParts.set(token, part);
      if (registry.size > 0) setRootPartsSeen((count) => count + 1);
      return () => {
        rootParts.delete(token);
      };
    },
    [registry, rootParts]
  );
  const registerPanel = useCallback(
    (panel: PanelEntry): (() => void) => {
      // A Panel whose layout changes registers anew, so the list keeps the Panels' order on the page.
      registry.add(panel);
      setPanels([...registry].sort(inPageOrder));
      return () => {
        registry.delete(panel);
        setPanels([...registry].sort(inPageOrder));
      };
    },
    [registry, setPanels]
  );
  // Root's layout effects run after its Panels' in every commit, so the registry holds the current
  // tree's Panels, and an error thrown here reaches the error boundary as one thrown in render
  // does. A Panel whose server HTML hydrates later is on the page but not yet registered, and its
  // keys are unknown, so the rules wait for it.
  useLayoutEffect(() => {
    if (registry.size === 0) return;
    const [stray] = rootParts.values();
    if (stray !== undefined) throw partOutsidePanel(stray);
    const onPage = frameRef.current?.querySelectorAll(`:scope > ${partSelector("panel")}`).length ?? 0;
    if (onPage > registry.size) return;
    const error = panelsError(modelConfig, [...registry]);
    if (error !== null) throw error;
  }, [modelConfig, panels, registry, rootParts, rootPartsSeen]);
  const intro = figureProps["data-intro"];
  const fade = figureProps["data-fade"];
  // The server and a hydrating Root read no reduced motion, as the media query's server snapshot
  // says, and a hydrated Root that finds it draws at rest in the commit after.
  const entrance = intro !== "none" && !reduced;
  useEntrance(store, motion, rootRef, plotRef, entrance);
  const context = useMemo(
    (): ChartRootContextValue => ({
      ...text,
      xScale: slotScale,
      orientation,
      stackOffset,
      baseline: yBaseline,
      store,
      defaultSlot,
      id,
      name,
      select,
      registerToggleGroup,
      hasToggles,
      highlight,
      root: getRoot,
      rows: data,
      warnOnce,
      intro,
      entrance,
      fade,
      update: commit.update,
      motion,
      followers,
      paths,
      riders,
      axis,
      registerBar,
      drawsBar,
      registerEmphasis,
      registerPanel,
      registerRootPart,
      placeSpan,
      panels,
      domains,
      colorRule,
    }),
    [
      colorRule,
      placeSpan,
      registerPanel,
      registerRootPart,
      panels,
      domains,
      data,
      warnOnce,
      intro,
      entrance,
      fade,
      commit.update,
      motion,
      followers,
      paths,
      riders,
      axis,
      registerBar,
      drawsBar,
      registerEmphasis,
      text,
      slotScale,
      orientation,
      stackOffset,
      yBaseline,
      store,
      defaultSlot,
      id,
      name,
      select,
      registerToggleGroup,
      hasToggles,
      highlight,
      getRoot,
    ]
  );
  const layout = useMemo(
    (): ChartLayoutContextValue => ({
      kind: "root",
      keys: Object.keys(modelConfig),
      y: model.y,
      baseline: yBaseline,
      owner,
      labels,
    }),
    [modelConfig, model.y, yBaseline, owner, labels]
  );
  const slots = model.window === null ? 0 : model.window.last - model.window.first + 1;
  // The description reads every series over the window, so it waits for a change of what it says.
  const spokenDescription = useMemo(() => description ?? chartDescription(text), [description, text]);
  const depth = useChartDepth();
  return (
    <ChartOwnScope>
      <ChartRootContext value={context}>
        <ReadoutScope>
          <ChartSelectionContext value={selected}>
            <ChartLayoutContext value={layout}>
              <figure
                ref={figureRef}
                data-slot="chart"
                data-chart-depth={depth}
                data-orientation={orientation}
                data-x-scale={xScale}
                data-selected={selected === null ? undefined : ""}
                style={{
                  "--chart-selected":
                    selected === null ? undefined : Object.keys(modelConfig).indexOf(selected),
                  ...style,
                }}
                {...figureProps}>
                <p id={`${id}-description`} data-slot="chart-description">
                  {spokenDescription}
                </p>
                <p id={`${id}-instructions`} data-slot="chart-instructions">
                  {strings.instructionsCartesian}
                </p>
                <div ref={frameRef} {...chartPart("frame")} style={{ "--chart-slots": slots }}>
                  <div
                    ref={plotRef}
                    data-slot="chart-plot"
                    data-skeleton-part={"chart-plot" satisfies SkeletonPart}
                    aria-hidden="true">
                    {probe}
                    {plot === null && !model.empty ? <PlotLoader /> : null}
                  </div>
                  <ChartRootPlotContext value={plot}>
                    <ChartPlotContext value={plot}>
                      <PlotReadsContext value={reads}>
                        <ChartSurface name={name} labelledBy={labelledBy} />
                        {children}
                      </PlotReadsContext>
                    </ChartPlotContext>
                  </ChartRootPlotContext>
                </div>
                <ChartStatus />
              </figure>
            </ChartLayoutContext>
          </ChartSelectionContext>
        </ReadoutScope>
      </ChartRootContext>
    </ChartOwnScope>
  );
}

Object.assign(ChartRoot, { displayName: "Chart.Root" });
