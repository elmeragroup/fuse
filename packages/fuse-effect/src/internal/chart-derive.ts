// What React Fuse's `Chart.Root` derives from its data props, built once per input and kept by the
// consumer's `data` array. The wrapper derives inside its locale reader, so a re-render that changes
// nothing the chart reads costs one key build and a map hit, and `ChartCore`'s props compare the
// result by identity.
import * as Equal from "effect/Equal";

import { keyDomains } from "@elmeragroup/fuse-core/components/chart/chart-commit";
import type { PanelLayout } from "@elmeragroup/fuse-core/components/chart/chart-commit";
import { colorFamilyError, nonFiniteThresholds } from "@elmeragroup/fuse-core/components/chart/chart-paint";
import { chartDescription } from "@elmeragroup/fuse-core/components/chart/chart-text";
import type { LinearXText, TextContext } from "@elmeragroup/fuse-core/components/chart/chart-text";
import type {
  ChartConfig,
  ChartIntro,
  ChartRow,
  ChartScalar,
  ValueFormat,
  XFormat,
} from "@elmeragroup/fuse-core/components/chart/chart-types";
import type { Interval } from "@elmeragroup/fuse-core/components/chart/format/time-format";
import { coarsestAxisStep } from "@elmeragroup/fuse-core/components/chart/layout/axis-step";
import {
  axisLayoutDomain,
  buildCartesianModel,
  layoutDomain,
} from "@elmeragroup/fuse-core/components/chart/layout/cartesian-model";
import type {
  CartesianModel,
  LayoutInput,
} from "@elmeragroup/fuse-core/components/chart/layout/cartesian-model";
import {
  assertKnownKey,
  ChartCompositionError,
  ChartDataError,
  DATA_MESSAGES,
  dataMessage,
  isChartDevelopment,
  issueRecords,
} from "@elmeragroup/fuse-core/components/chart/layout/errors";
import type { IssueRecord } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import {
  assertConfigAxis,
  assertConfigFits,
  assertLinearAxis,
  scalarKey,
} from "@elmeragroup/fuse-core/components/chart/layout/root-rules";
import { linearSlots, windowLinearSlots } from "@elmeragroup/fuse-core/components/chart/layout/slot-scale";
import type { SlotScale } from "@elmeragroup/fuse-core/components/chart/layout/slot-scale";
import { EMPTY_DOMAIN } from "@elmeragroup/fuse-core/components/chart/layout/value-domain";
import type { ValueDomain } from "@elmeragroup/fuse-core/components/chart/layout/value-domain";
import { instantOf } from "@elmeragroup/fuse-core/components/chart/layout/x-domain";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import { createKept } from "./chart-kept";
import type { KeptEntries } from "./chart-kept";
import { panelOwner, ROOT_OWNER } from "./chart-parts";
import type { AxisPart } from "./chart-parts";

/** One Panel as the consumer lists it: its key, its series and its value layout. */
export type ChartPanelSpec = {
  readonly key: string;
  readonly series: readonly string[];
  readonly yBaseline?: "zero" | "none" | undefined;
  readonly yInclude?: readonly number[] | undefined;
};

/** What the chart derives from: Root's data props, the Panels, the locale and the time zone. */
export type DeriveInput = {
  readonly data: readonly ChartRow[];
  readonly config: ChartConfig;
  readonly xKey: string;
  readonly xScale?: "band" | "point" | "linear" | undefined;
  readonly orientation?: "vertical" | "horizontal" | undefined;
  readonly stackOffset?: "diverging" | "expand" | undefined;
  readonly yBaseline?: "zero" | "none" | undefined;
  readonly yInclude?: readonly number[] | undefined;
  readonly xRange?: readonly [ChartScalar, ChartScalar] | undefined;
  readonly defaultXRange?: readonly [ChartScalar, ChartScalar] | undefined;
  readonly interval?: Interval | undefined;
  readonly period?: readonly [ChartScalar, ChartScalar] | undefined;
  readonly now?: ChartScalar;
  /** Root's own `timeZone`, which a linear axis rejects. */
  readonly timeZone?: string | undefined;
  /** The `LocaleProvider`'s zone, which a time axis reads when Root names none. */
  readonly providerTimeZone?: string | undefined;
  /** `xFormat` on a time or category axis: a time format. */
  readonly timeFormat?: XFormat | undefined;
  /** `xFormat` on a linear axis: a number format. */
  readonly valueFormat?: ValueFormat | undefined;
  readonly xLabel?: string | undefined;
  readonly xInclude?: readonly number[] | undefined;
  readonly description?: string | undefined;
  readonly intro?: ChartIntro | undefined;
  readonly fade?: "past" | undefined;
  readonly panels?: readonly ChartPanelSpec[] | undefined;
  readonly locale: SupportedLocale;
};

/** One Panel's layout, ready to draw. */
export type PanelLayoutOf = PanelLayout & {
  readonly key: string;
  /** The owner its plot parts draw in. */
  readonly owner: string;
  readonly y: ValueDomain;
};

/** The chart, derived. Every field is what React Fuse's Root computes from the same props. */
export type Derived = {
  readonly data: readonly ChartRow[];
  readonly config: ChartConfig;
  readonly model: CartesianModel;
  readonly text: TextContext;
  readonly xScale: SlotScale;
  readonly xScaleName: "band" | "point" | "linear";
  readonly orientation: "vertical" | "horizontal";
  readonly stackOffset: "diverging" | "expand";
  /** Root's own layout: every config key, Root's baseline and `yInclude`. */
  readonly root: LayoutInput;
  /** Root's own layout's value domain: the model's, or wider for a YAxis that prints coarser. */
  readonly y: ValueDomain;
  /** The Panels in the consumer's order, empty without Panels. */
  readonly panels: readonly PanelLayoutOf[];
  /** Each key's layout value domain. */
  readonly domains: ReadonlyMap<string, readonly [number, number]>;
  /** The color rule a plot part outside every Panel breaks, as React Fuse's Root reports it. */
  readonly colorRule: ChartCompositionError | null;
  readonly description: string;
  readonly issues: readonly IssueRecord[];
  readonly intro: ChartIntro | undefined;
  readonly fade: "past" | undefined;
  readonly now: number | undefined;
  /** The config's values without its icons, so two equal configs keep one commit. */
  readonly configKey: string;
  /** The window's range by value, so two equal ranges keep one commit. */
  readonly rangeKey: string;
};

/**
 * Throws the Panel rules React Fuse's Panels throw: horizontal Panels, an unknown key, a color
 * family across one Panel, a stack split across Panels, a key in two Panels and a key in none.
 */
const assertPanels = (
  config: ChartConfig,
  panels: readonly ChartPanelSpec[],
  orientation: "vertical" | "horizontal"
): void => {
  if (panels.length === 0) return;
  if (orientation === "horizontal") {
    throw new ChartCompositionError(
      "Chart.Panel",
      "horizontal-panels",
      'sits under orientation="horizontal", where the categories already fill the rows. Draw horizontal bars in one Root with no Panel.'
    );
  }
  const owners = new Set<string>();
  for (const panel of panels) {
    for (const key of panel.series) assertKnownKey("Chart.Panel", config, key);
    const colorRule = colorFamilyError("Chart.Panel", config, panel.series);
    if (colorRule !== null) throw colorRule;
    const listed = new Set(panel.series);
    for (const key of panel.series) {
      const stack = config[key]?.stack;
      if (stack === undefined) continue;
      const missing = Object.keys(config).find(
        (other) => config[other]?.stack === stack && !listed.has(other)
      );
      if (missing !== undefined) {
        throw new ChartCompositionError(
          "Chart.Panel",
          "stack-across-panels",
          `lists ${JSON.stringify(key)} without ${JSON.stringify(missing)}, which share stack ${JSON.stringify(stack)}. List every key of a stack in one Panel.`
        );
      }
    }
    for (const key of panel.series) {
      if (owners.has(key)) {
        throw new ChartCompositionError(
          "Chart.Panel",
          "series-in-two-panels",
          `lists ${JSON.stringify(key)}, which another Chart.Panel lists too, so it would have two y domains. List each config key in one Panel.`
        );
      }
      owners.add(key);
    }
  }
  const outside = Object.keys(config).find((key) => !owners.has(key));
  if (outside !== undefined) {
    throw new ChartCompositionError(
      "Chart.Root",
      "key-outside-panels",
      `has config key ${JSON.stringify(outside)}, which no Chart.Panel lists, so it has no y domain. Add it to one Panel's series.`
    );
  }
};

const pairKey = (pair: readonly [ChartScalar, ChartScalar] | undefined): string =>
  pair === undefined ? "" : JSON.stringify([scalarKey(pair[0]), scalarKey(pair[1])]);

/** The config's values as text, its icons left out: each is a function, which the text drops. */
const configKeyOf = (config: ChartConfig): string => JSON.stringify(config);

/** Every input but `data` and the icons, as text. */
const inputKeyOf = (input: DeriveInput): string =>
  JSON.stringify([
    configKeyOf(input.config),
    input.xKey,
    input.xScale,
    input.orientation,
    input.stackOffset,
    input.yBaseline,
    input.yInclude,
    pairKey(input.xRange),
    pairKey(input.defaultXRange),
    input.interval,
    pairKey(input.period),
    input.now === undefined ? "" : scalarKey(input.now),
    input.timeZone,
    input.providerTimeZone,
    input.timeFormat,
    input.valueFormat,
    input.xLabel,
    input.xInclude,
    input.description,
    input.intro,
    input.fade,
    input.panels,
    input.locale,
  ]);

/** Each config entry's icon, compared by identity beside the value key. */
const iconsOf = (config: ChartConfig): readonly unknown[] => Object.values(config).map((entry) => entry.icon);

const kept = createKept(new WeakMap<readonly ChartRow[], KeptEntries<Derived>>());

/** Builds the chart from its inputs, throwing what React Fuse's Root throws while it renders. */
const build = (input: DeriveInput, configKey: string): Derived => {
  const { data, config, xKey, locale } = input;
  const orientation = input.orientation ?? "vertical";
  const stackOffset = input.stackOffset ?? "diverging";
  const baseline = input.yBaseline ?? "zero";
  const scaleName = input.xScale ?? "band";
  const linear = scaleName === "linear";
  if (linear) assertLinearAxis(input, orientation);
  // A linear axis reads no zone, so the provider's never makes it a time axis.
  const timeZone = linear ? undefined : (input.timeZone ?? input.providerTimeZone);
  const { interval } = input;
  if (interval !== undefined && timeZone === undefined) {
    throw new ChartCompositionError(
      "Chart.Root",
      "time-axis-without-zone",
      'draws a time axis with no time zone. Pass timeZone on the Root or on LocaleProvider, the IANA zone of the data\'s market, such as "Europe/Oslo".'
    );
  }
  assertConfigFits(config, data);
  assertConfigAxis(config, interval, linear);
  const panels = input.panels ?? [];
  assertPanels(config, panels, orientation);
  const now = input.now === undefined ? undefined : instantOf(input.now);
  const range = input.xRange ?? input.defaultXRange;
  const model = buildCartesianModel({
    rows: data,
    series: Object.entries(config),
    xKey,
    ...(linear
      ? { linear: { include: input.xInclude ?? [] } }
      : {
          time:
            interval === undefined || timeZone === undefined
              ? undefined
              : {
                  interval,
                  timeZone,
                  period:
                    input.period === undefined
                      ? undefined
                      : [instantOf(input.period[0]), instantOf(input.period[1])],
                  now,
                },
        }),
    stackOffset,
    baseline,
    include: input.yInclude ?? [],
    xRange: range,
  });
  const thresholdKeys = nonFiniteThresholds(config);
  const issues = issueRecords("Chart.Root", model.issues, (issue, count) =>
    dataMessage(issue, model.rowAt, count)
  );
  for (const key of thresholdKeys) {
    const message = `${DATA_MESSAGES["non-finite-threshold"]} Series ${JSON.stringify(key)}.`;
    if (isChartDevelopment()) throw new ChartDataError("Chart.Root", "non-finite-threshold", message);
    issues.push({ rule: "non-finite-threshold", subject: key, message: `Chart.Root ${message}` });
  }
  const layouts = panels.map((panel): PanelLayoutOf => {
    const layout: LayoutInput = {
      keys: panel.series,
      baseline: panel.yBaseline ?? "zero",
      include: panel.yInclude ?? [],
    };
    return {
      key: panel.key,
      owner: panelOwner(panel.key),
      layout,
      y: layoutDomain({ ...model, stackOffset }, layout),
    };
  });
  const xValue: LinearXText | undefined = linear
    ? { format: input.valueFormat ?? {}, label: input.xLabel }
    : undefined;
  const text: TextContext = {
    config,
    locale,
    model,
    xFormat: linear ? undefined : input.timeFormat,
    xValue,
    now,
  };
  return {
    data,
    config,
    model,
    text,
    xScale: linear ? (windowLinearSlots(model) ?? linearSlots([], EMPTY_DOMAIN.domain)) : scaleName,
    xScaleName: scaleName,
    orientation,
    stackOffset,
    root: { keys: Object.keys(config), baseline, include: input.yInclude ?? [] },
    y: model.y,
    panels: layouts,
    domains: keyDomains(model, stackOffset, layouts),
    colorRule: colorFamilyError("Chart.Root", config, Object.keys(config)),
    description: input.description ?? chartDescription(text),
    issues,
    intro: input.intro,
    fade: input.fade,
    now,
    configKey,
    rangeKey: pairKey(range),
  };
};

/**
 * The chart derived from its inputs. The same `data` array and equal other inputs, icons compared
 * by identity, return the same object.
 *
 * @param input - Root's data props, the Panels, the locale and the time zone.
 * @returns The derived chart.
 * @throws ChartCompositionError for every composition rule React Fuse's Root and Panels throw for.
 */
export const deriveChart = (input: DeriveInput): Derived => {
  const key = inputKeyOf(input);
  // Marked by reference, so the core's props comparison never walks the rows.
  return kept(input.data, key, iconsOf(input.config), () =>
    Equal.byReferenceUnsafe(build(input, configKeyOf(input.config)))
  );
};

const withAxes = new WeakMap<Derived, Map<string, Derived>>();

/**
 * The chart with each layout's domain leaving room for the coarsest YAxis drawn in it, as React
 * Fuse's YAxis registers its step with its layout. The model stays the same object, so the commit
 * reads the new domains as the axes' registration, not as an update that moves the marks. With no
 * axis coarser than its series it returns `derived` itself.
 *
 * @param derived - The chart its props derive.
 * @param axes - The YAxes the figure's scan found, by layout and step.
 * @returns The chart its axes print on.
 */
export const withAxisSteps = (derived: Derived, axes: readonly AxisPart[]): Derived => {
  if (axes.length === 0) return derived;
  const key = axes.map(({ owner, step }) => `${owner} ${String(step)}`).join("\n");
  const known = withAxes.get(derived)?.get(key);
  if (known !== undefined) return known;
  const stepOf = (owner: string) =>
    coarsestAxisStep(axes.filter((axis) => axis.owner === owner).map(({ step }) => step));
  const drawn = { ...derived.model, stackOffset: derived.stackOffset };
  const root = { ...derived.root, axisStep: stepOf(ROOT_OWNER) };
  const y = axisLayoutDomain(drawn, root, derived.y);
  let moved = y !== derived.y;
  const panels = derived.panels.map((panel): PanelLayoutOf => {
    const layout = { ...panel.layout, axisStep: stepOf(panel.owner) };
    const next = axisLayoutDomain(drawn, layout, panel.y);
    if (next === panel.y) return panel;
    moved = true;
    return { ...panel, layout, y: next };
  });
  const result = moved
    ? Equal.byReferenceUnsafe({
        ...derived,
        root,
        y,
        panels,
        domains: keyDomains(derived.model, derived.stackOffset, panels, y),
      })
    : derived;
  const entries = withAxes.get(derived) ?? new Map<string, Derived>();
  entries.set(key, result);
  withAxes.set(derived, entries);
  return result;
};
