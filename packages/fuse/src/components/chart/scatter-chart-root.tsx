"use client";

import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { createChartMotion } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import { CHART_STRINGS } from "@elmeragroup/fuse-core/components/chart/format/chart-strings";
import { valueTickStep } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import { createDomainGlide } from "@elmeragroup/fuse-core/components/chart/layout/domain-glide";
import type { ScatterDomains } from "@elmeragroup/fuse-core/components/chart/layout/domain-glide";
import { issueMessage, issueRecords } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import { sameItems } from "@elmeragroup/fuse-core/components/chart/layout/same-items";
import {
  SCATTER_DATA_MESSAGES,
  buildScatterModel,
} from "@elmeragroup/fuse-core/components/chart/layout/scatter-model";
import type {
  ScatterIssue,
  ScatterModel,
} from "@elmeragroup/fuse-core/components/chart/layout/scatter-model";
import { scatterGlides } from "@elmeragroup/fuse-core/components/chart/scatter-chart-store";
import { scatterDescription } from "@elmeragroup/fuse-core/components/chart/scatter-chart-text";
import { writeAttribute } from "@elmeragroup/fuse-core/dom/chart/chart-dom";

import { useMergedRefs } from "../../hooks/use-merged-refs";
import { useReducedMotion } from "../../hooks/use-reduced-motion";
import { definedProps } from "../../internal/defined-props";
import { useLocale } from "../../intl/locale-context";
import type { SkeletonPart } from "../../theme/tokens/skeleton-roles";
import { BROWSER_FRAMES } from "./chart-browser-frames";
import { useOpenDrawing } from "./chart-draw-gate";
import { useEntrance } from "./chart-entrance";
import { useIssueWarnings } from "./chart-issue-warnings";
import { ChartOwnScope, useChartDepth } from "./chart-own-scope";
import { useMeasuredPlot } from "./chart-plot-measure";
import { PlotReadsContext, ScatterPlotContext, ScatterRootContext } from "./chart-scope-contexts";
import { PlotLoader } from "./chart-skeleton";
import { sameConfig, sameShallow, useSteady } from "./chart-steady";
import type {
  ChartAccessibleName,
  ChartCategoryKey,
  ChartConfig,
  ChartFigureProps,
  ChartRowOf,
  ChartScatterFieldCheck,
  ChartSeriesKey,
  ValueFormat,
} from "./chart-types";
import { createScatterMarks } from "./scatter-chart-context";
import type { ScatterRootContextValue } from "./scatter-chart-context";
import { createScatterStore } from "./scatter-chart-store";
import type { ScatterStore } from "./scatter-chart-store";
import { ScatterStatus, ScatterSurface } from "./scatter-chart-surface";

/**
 * Props for `ScatterChart.Root`, the root of scatter charts and of curves over a numeric x.
 *
 * @template TRow - The row type, inferred from `data`.
 * @template TConfig - The config, inferred with its literal keys.
 * @template TXKey - The x column, inferred from `xKey`.
 * @template TYKey - The y column, inferred from `yKey`.
 * @template TSeriesKey - The series column, inferred from `seriesKey`.
 * @public
 */
export type ScatterChartRootProps<
  TRow extends ChartRowOf<TRow> = { readonly [key: string]: string | number | null | undefined },
  TConfig extends ChartConfig = ChartConfig,
  TXKey extends ChartSeriesKey<TRow> = ChartSeriesKey<TRow>,
  TYKey extends ChartSeriesKey<TRow> = ChartSeriesKey<TRow>,
  TSeriesKey extends ChartCategoryKey<TRow> = ChartCategoryKey<TRow>,
> = ChartAccessibleName &
  ChartFigureProps & {
    /**
     * Long rows, one per point: an x, a y and the series the point belongs to. Repeated x values
     * and repeated points are valid, and every one draws. A row whose x or y is null or undefined
     * has no point. Every cell is serializable, so a server component passes it. On a data update
     * the axes glide to fit the new points over the chart's update time. They move at once under
     * reduced motion and when the chart holds more than 5,000 points.
     */
    data: readonly TRow[];
    /**
     * One entry per series, keyed by the values of the `seriesKey` column. Each entry is a
     * `ChartSeriesConfig` with `label`, `color` and optionally `format` and `icon`. It takes no
     * `stack`, `projectedFrom`, `interval`, `missing`, `qualityKey` or `barVariant`, and its color
     * is a role, never a scale, a role list or a threshold. Write it
     * `as const satisfies ChartConfig`. The legend lists the keys in config order, and JavaScript
     * orders keys that read as integers, such as "2026", first and ascending, so name a year's
     * series, such as `thisYear`.
     */
    config: TConfig & ChartScatterFieldCheck<TConfig>;
    /** The number column the x axis reads. */
    xKey: TXKey;
    /** The number column the y axis reads. */
    yKey: TYKey;
    /** The string column that names each row's series, one of the config keys. */
    seriesKey: TSeriesKey;
    /**
     * How x values print on the axis, in the tooltip, the options and the table. The x axis steps
     * its ticks no finer than this format prints.
     */
    xFormat?: ValueFormat;
    /**
     * How y values print. A series' config `format` overrides it. The y axis steps its ticks no
     * finer than this format prints.
     */
    valueFormat?: ValueFormat;
    /**
     * The x measure's name, such as "Ukemiddeltemperatur", which the tooltip, the options, the
     * description and the table's header print. The dictionary's "x-verdi" is the default. The axis
     * title is `XAxis`'s own `label`. The plot's one option names the active point's series, then
     * its x and y under `xLabel` and `yLabel`.
     */
    xLabel?: string;
    /** The y measure's name, such as "Ukeforbruk". The dictionary's "y-verdi" is the default. */
    yLabel?: string;
    /**
     * Values the x domain must reach, such as 0 °C. A `ReferenceLine` outside the domains draws
     * nothing, so list its x here to bring it in.
     */
    xInclude?: readonly number[];
    /**
     * Values the y domain must reach. A scatter leaves 0 out unless it is listed here. A
     * `ReferenceLine` outside the domains draws nothing, so list its y here to bring it in.
     */
    yInclude?: readonly number[];
    /**
     * "none" turns the entrance off. By default the marks sweep in from the left, by x, the first
     * time a third of the plot is in view, and reduced motion draws them at rest.
     */
    "data-intro"?: "none";
    /** Replaces the generated description verbatim. */
    description?: string;
    /**
     * The chart's parts. Root never inspects them.
     *
     * The plot is one tab stop. Its current option enters the tab order once the browser measures
     * and draws the plot. ArrowRight and ArrowLeft move to the next and previous point, by x and
     * then y, and Home and End go to the first and last point. ArrowDown and ArrowUp move the
     * series focus, all series first, and the walk then stays in the focused series. Enter and
     * Space pin the tooltip, and Escape hides it.
     */
    children?: ReactNode;
  };

/** A scatter issue names its own row, so no slot maps to one. */
const NO_SLOT_ROWS: readonly number[] = [];

/** What a scatter issue says after the part, through its rule's message in `SCATTER_DATA_MESSAGES`. */
function scatterMessage(issue: ScatterIssue, count?: number): string {
  return issueMessage(SCATTER_DATA_MESSAGES[issue.rule], issue, NO_SLOT_ROWS, count);
}

/** The model Root draws and whether the data update that brought it glides the domains to fit. */
type TakenModel = { readonly model: ScatterModel; readonly glides: boolean };

/** Writes the active state onto Root, where the CSS reads it. A move restyles no mark. */
function markActive(root: HTMLElement, store: ScatterStore): void {
  const { active, source, pinned } = store.get();
  writeAttribute(root, "data-active", active === null ? null : (source ?? ""));
  writeAttribute(root, "data-pinned", pinned && active !== null ? "" : null);
}

/**
 * The root of scatter charts, which also draws curves over a numeric x. It reads the points from
 * `data`, `xKey`, `yKey` and `seriesKey`, never from its children, and renders a named `figure`
 * that holds the description, the instructions, the plot's single tab stop, the parts and the
 * status region, in that order. The server renders the final HTML around the plot, and the marks
 * draw once the browser measures it.
 *
 * @template TRow - The row type, inferred from `data`.
 * @template TConfig - The config, inferred with its literal keys.
 * @template TXKey - The x column, inferred from `xKey`.
 * @template TYKey - The y column, inferred from `yKey`.
 * @template TSeriesKey - The series column, inferred from `seriesKey`.
 * @throws A `ChartDataError` of rule `non-finite-x`, `non-finite-y` or `unknown-series` in
 *   development, for the first row that breaks the rule. Production skips such rows and warns once
 *   per rule and column.
 * @public
 */
export function ScatterChartRoot<
  TRow extends ChartRowOf<TRow>,
  const TConfig extends ChartConfig,
  TXKey extends ChartSeriesKey<TRow>,
  TYKey extends ChartSeriesKey<TRow>,
  TSeriesKey extends ChartCategoryKey<TRow>,
>({
  data,
  config,
  xKey,
  yKey,
  seriesKey,
  xFormat,
  valueFormat,
  xLabel,
  yLabel,
  xInclude,
  yInclude,
  description,
  children,
  ref,
  ...figure
}: ScatterChartRootProps<TRow, TConfig, TXKey, TYKey, TSeriesKey>): ReactElement {
  const { locale } = useLocale();
  const modelConfig = useSteady<ChartConfig>(config, sameConfig);
  const steadyX = useSteady(xInclude, sameItems);
  const steadyY = useSteady(yInclude, sameItems);
  // The model reads the keys and the finest step of each Root format, so a label, color, series
  // format or icon change keeps it, and so does a format change that keeps its digits.
  const keys = useSteady(Object.keys(config), sameItems);
  const xFinestStep = valueTickStep(xFormat ?? {});
  const yFinestStep = valueTickStep(valueFormat ?? {});
  const model = useMemo(
    () =>
      buildScatterModel({
        rows: data,
        xKey,
        yKey,
        seriesKey,
        keys,
        xInclude: steadyX ?? [],
        yInclude: steadyY ?? [],
        xFinestStep,
        yFinestStep,
      }),
    [data, xKey, yKey, seriesKey, keys, steadyX, steadyY, xFinestStep, yFinestStep]
  );
  const issues = useMemo(
    () => issueRecords("ScatterChart.Root", model.issues, scatterMessage),
    [model.issues]
  );
  useIssueWarnings(issues);

  const id = useId();
  const [store] = useState(() => createScatterStore(model));
  const [marks] = useState(createScatterMarks);
  const rootRef = useRef<HTMLElement>(null);
  // Root reads its own figure for the active state and the entrance, and a consumer ref gets it too.
  const figureRef = useMergedRefs(rootRef, ref);
  const plotRef = useRef<HTMLDivElement>(null);
  const { plot, probe, reads } = useMeasuredPlot(plotRef);
  useOpenDrawing(store.drawing);
  const reduced = useReducedMotion();
  // The entrance's loop moves no mark. It only holds and releases the entrance's phase.
  const [motion] = useState(() => createChartMotion(BROWSER_FRAMES, reduced, () => undefined));
  const [glide] = useState(() => createDomainGlide({ x: model.x.domain, y: model.y.domain }, BROWSER_FRAMES));
  useLayoutEffect(() => {
    motion.setReduced(reduced);
  }, [motion, reduced]);
  const figureProps = definedProps(figure);
  const intro = figureProps["data-intro"];
  const entrance = intro !== "none" && !reduced;
  useEntrance(store, motion, rootRef, plotRef, entrance);
  // A data update glides the domains to fit, from where they draw, once the chart has entered.
  // Root decides in the update's first render, so an update that snaps draws under its new domains
  // there and builds each path once.
  const [taken, setTaken] = useState<TakenModel>({ model, glides: false });
  let { glides } = taken;
  if (taken.model !== model) {
    const previous = taken.model;
    glides = scatterGlides(previous, model, { reduced, started: store.get().phase === "started" });
    setTaken({ model, glides });
  }
  const domains = useMemo((): ScatterDomains => ({ x: model.x.domain, y: model.y.domain }), [model]);
  const snapped = glides ? null : domains;
  useLayoutEffect(() => {
    // The store's ids belong to the model it last carried its walk into. A data update carries
    // the whole walk into the new model in one step, through the transition every reader uses.
    const previous = store.get().model;
    store.carry(model);
    if (rootRef.current) markActive(rootRef.current, store);
    glide.to(domains, previous !== model && glides ? "glide" : "snap");
    // A change of the motion preference runs it again, which snaps a running glide.
  }, [model, domains, glides, reduced, store, glide]);
  useLayoutEffect(() => () => glide.stop(), [glide]);
  useLayoutEffect(
    () =>
      store.subscribe(() => {
        if (rootRef.current) markActive(rootRef.current, store);
      }),
    [store]
  );
  const name = "aria-label" in figureProps ? figureProps["aria-label"] : undefined;
  const labelledBy = "aria-labelledby" in figureProps ? figureProps["aria-labelledby"] : undefined;
  const getRoot = useCallback((): HTMLElement | null => rootRef.current, []);
  // Inline format objects that name the same options are no change.
  const steadyXFormat = useSteady(xFormat ?? {}, sameShallow);
  const steadyValueFormat = useSteady(valueFormat ?? {}, sameShallow);
  const context = useMemo(
    (): ScatterRootContextValue => ({
      model,
      config: modelConfig,
      locale,
      xFormat: steadyXFormat,
      valueFormat: steadyValueFormat,
      xLabel,
      yLabel,
      store,
      id,
      name,
      root: getRoot,
      marks,
      entrance,
      glide,
      snapped,
    }),
    [
      model,
      modelConfig,
      locale,
      steadyXFormat,
      steadyValueFormat,
      xLabel,
      yLabel,
      store,
      id,
      name,
      getRoot,
      marks,
      entrance,
      glide,
      snapped,
    ]
  );
  const spokenDescription = useMemo(
    () =>
      description ??
      scatterDescription({
        model,
        config: modelConfig,
        locale,
        xFormat: steadyXFormat,
        valueFormat: steadyValueFormat,
        xLabel,
        yLabel,
      }),
    [description, model, modelConfig, locale, steadyXFormat, steadyValueFormat, xLabel, yLabel]
  );
  const depth = useChartDepth();
  return (
    <ChartOwnScope>
      <ScatterRootContext value={context}>
        <figure
          ref={figureRef}
          data-slot="chart"
          data-chart="scatter"
          data-chart-depth={depth}
          {...figureProps}>
          <p id={`${id}-description`} data-slot="chart-description">
            {spokenDescription}
          </p>
          <p id={`${id}-instructions`} data-slot="chart-instructions">
            {CHART_STRINGS[locale].instructionsCartesian}
          </p>
          <div data-slot="chart-frame">
            <div
              ref={plotRef}
              data-slot="chart-plot"
              data-skeleton-part={"chart-plot" satisfies SkeletonPart}
              aria-hidden="true">
              {probe}
              {plot === null && !model.empty ? <PlotLoader /> : null}
            </div>
            <ScatterPlotContext value={plot}>
              <PlotReadsContext value={reads}>
                <ScatterSurface labelledBy={labelledBy} />
                {children}
              </PlotReadsContext>
            </ScatterPlotContext>
          </div>
          <ScatterStatus />
        </figure>
      </ScatterRootContext>
    </ChartOwnScope>
  );
}

Object.assign(ScatterChartRoot, { displayName: "ScatterChart.Root" });
