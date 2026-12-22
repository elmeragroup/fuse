/**
 * Fuse's LiveLineChart for Effect UI: React Fuse's `LiveLineChart.Root` and its parts, drawn from the
 * same core modules.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: the kit has no chart module, so this is a headless component in the kit's style.
 *   `props` holds Root's data props. A live chart has no selection, so it sends no event.
 * - Runtime: one mount on the frame owns React Fuse's clock and its pointer and keyboard store. It
 *   measures the plot, runs the clock while the plot is in view, and draws every frame into the
 *   parts through core's frame writers, which React Fuse's parts call too. It reports changes to
 *   the shown feed, the active reading and the sizer labels to the core. Its MutationObserver redraws
 *   when the view adds, drops or reconfigures a part, and skips the tick lists the frame writers
 *   keep: over 180 frames of a running 6 s window it saw 2 to 4 tick-list changes and nothing else.
 * - Parts and their `data-slot`: `root` (`chart`), `grid`, `xAxis`, `yAxis`, `area`, `line`,
 *   `liveDot`, `badge`, `crosshair`, `tooltip`, `table`, `headline`, `takeaway` and `background`,
 *   with React Fuse's markup, `data-slot`s and `chart.css`.
 * - Walk: the keys, the pointer, Escape's dismissal and the reading that follows the window run
 *   core's store and its rules, which React Fuse's surface runs.
 * - Server render: the view draws the figure, the description, the parts' layers and the sizers,
 *   and the marks draw once the browser measures the plot, as React Fuse's Root does.
 * - Tab stop: the current option enters the tab order once the browser measures and draws the
 *   plot, as in React Fuse.
 * - Names: the figure is named by the required `label` or `labelledBy`; the plot is one listbox
 *   with one option per keyboard step, named as React Fuse names them. `props.label` is the value's
 *   name, as React Fuse's Root `label` is.
 *
 * **Decided differences from React Fuse**
 *
 * - The table takes the shared chart table's markup, as the other Effect charts' tables do.
 * - A Line or an Area names its curve, an axis its own format, and a hidden sizer its name and
 *   scope, in private `data-chart-*` attributes, which the runtime reads. A sizer's name joins its
 *   part, and a value axis's side, to its scope. The runtime folds the labels each sizer prints now
 *   into its widest label and reports that label to the core, and the view prints it beside them.
 *   A sizer the view stops drawing drops its label. React Fuse's sizer keeps the widest label in its
 *   own state, one per axis. Here two value axes on one side in one format share a name and its
 *   widest label, since they print the same labels.
 * - A thrown `ChartCompositionError` fails the chart's core, which Effect UI logs, and the chart
 *   shows the fallback its caller gives, where React Fuse's reaches the nearest error boundary.
 * - A YAxis whose `format` prints coarser steps than Root's widens the live domain from the draw
 *   after the axis mounts, where React Fuse widens it in the commit the axis mounts in.
 *
 * @module
 */
import * as Equal from "effect/Equal";
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import type { ChartTableModel } from "@elmeragroup/fuse-core/components/chart/chart-series-table";
import { tooltipPopupClass } from "@elmeragroup/fuse-core/components/chart/chart-tooltip-popup";
import type {
  ChartCategoricalRole,
  ChartInstant,
  ValueFormat,
} from "@elmeragroup/fuse-core/components/chart/chart-types";
import { formatValueRun, valueTickStep } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import { ChartCompositionError, issueRecords } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import type { LiveFeed } from "@elmeragroup/fuse-core/components/chart/layout/live-clock";
import {
  indexAt,
  liveMessage,
  parseLiveLatest,
  parseLiveSeries,
} from "@elmeragroup/fuse-core/components/chart/layout/live-window";
import type {
  LiveLineChartCurve,
  LiveSeries,
} from "@elmeragroup/fuse-core/components/chart/layout/live-window";
import {
  liveName,
  liveTimeText,
  liveValueText,
} from "@elmeragroup/fuse-core/components/chart/live-line-chart-text";
import type {
  LiveLineChartTimeFormat,
  LiveText,
} from "@elmeragroup/fuse-core/components/chart/live-line-chart-text";
import {
  createLiveSizer,
  liveSizerScope,
  liveSizerTexts,
} from "@elmeragroup/fuse-core/components/chart/live-line-sizer";
import { liveTable } from "@elmeragroup/fuse-core/components/chart/live-line-table";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import { Loader } from "../loader";
import type { SvgBuilder } from "./bespoke-svg";
import { createKept } from "./chart-kept";
import type { KeptEntries } from "./chart-kept";
import type { ChartName } from "./chart-model";
import { backgroundOf } from "./chart-part-background";
import type { ChartBackgroundOptions } from "./chart-part-background";
import { headlinePart, takeawayPart } from "./chart-part-figure";
import { statusText, surfaceNameOf } from "./chart-spoken";
import { styleOf, withOwnStyle } from "./chart-style";
import { svg } from "./chart-svg";
import { tablePart } from "./chart-table";
import { valueRun } from "./chart-value-run";
import { LiveCore } from "./live-line-core";
import {
  keepTimeFormat,
  keepValueFormat,
  LIVE_CURVE,
  LIVE_FORMAT,
  LIVE_NOW,
  LIVE_SCOPE,
  LIVE_SIZER,
} from "./live-line-model";
import { DEFAULT_LOCALE, makeLocaleReader } from "./locale-reader";
import type { PieChartHeadlineOptions, PieChartTakeawayOptions, PolarLayerOptions } from "./polar-item-parts";
import { attributed, styled } from "./styled";
import type { TagBuilder } from "./styled";

const LocaleReader = makeLocaleReader("LiveLineChart");

/** One reading of a live line chart. */
export type LiveLineChartPoint = {
  /** When the reading was taken, as a `Date` or epoch milliseconds. */
  readonly time: ChartInstant;
  /** The reading's value. */
  readonly value: number;
};

/** Root's props, as React Fuse's `LiveLineChart.Root` takes them. */
export type LiveLineChartProps = {
  /**
   * The readings, oldest first. Append each reading as it arrives, and drop older ones as the feed
   * grows, keeping at least the window's worth. The chart draws only the window, and the table and
   * the description cover one window back from the latest reading. A reading out of order sorts by
   * time. Of readings that share a time the last wins, so a feed corrects its latest reading by
   * sending it again. Readings stamped ahead of the browser's clock move the window's end ahead
   * with them. Under reduced motion the window does not scroll, and each new reading redraws it
   * once, ending at the clock.
   */
  readonly data: readonly LiveLineChartPoint[];
  /**
   * The latest value, which the line runs to at the window's right edge, the live dot marks and the
   * badge prints. Defaults to the latest reading's value. Pass it when the value ticks faster than
   * readings arrive. It takes the readings' bound, a finite number within ±1e15.
   */
  readonly value?: number | undefined;
  /**
   * The window's length in milliseconds, which scrolls with the clock so its right edge is always
   * now. Defaults to `30_000`.
   */
  readonly windowMs?: number | undefined;
  /** How values print on the axis, the badge, in the tooltip, the options, the table and the description. */
  readonly valueFormat?: ValueFormat | undefined;
  /**
   * How a reading's time prints in the tooltip, the options, the table and the description, such as
   * `13:42:04` under `"time-seconds"`. The axis picks its own format from its tick step. Defaults to
   * `"time-seconds"`.
   */
  readonly timeFormat?: LiveLineChartTimeFormat | undefined;
  /**
   * The value's name, such as `"Spotpris"`, which the tooltip, the options and the table print. The
   * plot's option reads the active reading's time, then its value after this name.
   */
  readonly label?: string | undefined;
  /** The line's paint. The badge prints in its on-color role. Defaults to `"chart-1"`. */
  readonly color?: ChartCategoricalRole | "chart-other" | undefined;
  /**
   * The IANA zone of the market the readings describe, such as `"Europe/Oslo"`, which every time
   * prints in. The time axis puts its ticks on round times in this zone. Defaults to
   * `LocaleProvider`'s `timeZone`.
   */
  readonly timeZone?: string | undefined;
  /**
   * Holds the window where it is while the readings keep arriving, so a reader can study it, and
   * stops the live dot's ping. A Root paused from its first render holds the readings it mounted
   * with, so mount it with readings. When it runs again, the window jumps to the clock's window
   * with the readings it held back. The window also stops scrolling while the chart is out of
   * view or its tab is hidden, and moves to the clock's window at once on the chart's return. Out
   * of view, the table and the description of a chart that is not paused still take each new
   * reading.
   */
  readonly paused?: boolean | undefined;
  /**
   * Replaces the generated description verbatim. The generated one states the window's span, its
   * lowest and highest readings and the latest value.
   */
  readonly description?: string | undefined;
  /** The locale. Defaults to the nearest `LocaleProvider`'s, else `en-US`. */
  readonly locale?: SupportedLocale | undefined;
};

/** The chart's name: a label, a heading's id, or both. */
export type LiveLineChartName = ChartName;

/** The Grid's options. */
export type LiveLineChartGridOptions<Msg, R> = PolarLayerOptions<Msg, R> & {
  /** The line style. Defaults to `"solid"`. */
  readonly variant?: "solid" | "dashed" | undefined;
};

/** The XAxis's options. */
export type LiveLineChartXAxisOptions<Msg, R> = {
  /** The axis element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /**
   * The tick label format. By default ticks under a minute apart print `"time-seconds"`, such as
   * `13:42:05`, and wider ones `"time"`, such as `13:42`.
   */
  readonly format?: LiveLineChartTimeFormat | undefined;
};

/** The YAxis's options. */
export type LiveLineChartYAxisOptions<Msg, R> = {
  /** The axis element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /**
   * The tick label format. Defaults to Root's `valueFormat`. A format with coarser steps than Root's,
   * such as whole øre over Root's tenths, widens the value domain to leave room for at least two of
   * its ticks, from the draw after the axis mounts.
   */
  readonly format?: ValueFormat | undefined;
  /**
   * `"start"` draws the axis at the left edge and `"end"` at the right. With a `badge`, keep it at
   * `"start"`, since the badge takes the end column. Defaults to `"start"`.
   */
  readonly side?: "start" | "end" | undefined;
};

/** The Line's options. */
export type LiveLineChartLineOptions<Msg, R> = PolarLayerOptions<Msg, R> & {
  /**
   * The curve through the readings. `"monotone"` never overshoots a reading. Every curve it takes
   * stays between the readings around each segment, so the line stays in the plot. Defaults to
   * `"monotone"`.
   */
  readonly curve?: LiveLineChartCurve | undefined;
};

/** The Area's options. */
export type LiveLineChartAreaOptions<Msg, R> = PolarLayerOptions<Msg, R> & {
  /** The curve through the readings. Pass the Line's curve, so the fill's edge meets the line. */
  readonly curve?: LiveLineChartCurve | undefined;
  /**
   * The fill. `"gradient"` fades from the line's paint to nothing at the plot's bottom edge, and
   * `"solid"` fills at `--chart-area-opacity`. Draw the Area before the Line, so the line paints over
   * the fill. Defaults to `"gradient"`.
   */
  readonly variant?: "gradient" | "solid" | undefined;
};

/** The LiveDot's options. */
export type LiveLineChartLiveDotOptions<Msg, R> = PolarLayerOptions<Msg, R> & {
  /**
   * The dot's look. `"ping"` sends a ring out from the dot once a cycle, which stops while Root is
   * `paused` and under reduced motion. `"default"` draws the dot alone. Defaults to `"ping"`.
   */
  readonly variant?: "ping" | "default" | undefined;
};

/** The Badge's options. */
export type LiveLineChartBadgeOptions<Msg, R> = {
  /** The badge's element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
};

/** The Tooltip's options. */
export type LiveLineChartTooltipOptions<Msg, R> = {
  /** The popup element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /** The popup's surface. `"frosted"` lets the plot show through. Defaults to `"default"`. */
  readonly variant?: "default" | "frosted" | undefined;
};

/** The Table's options. */
export type LiveLineChartTableOptions<Msg, R> = {
  /** The element around the button, the table and the pagination, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /** Replaces the generated caption, the chart's name and its reading count. */
  readonly caption?: string | undefined;
  /**
   * Replaces the dictionary's "Vis som tabell". The button shows the table and moves focus to it.
   * The table lists the window's readings newest first. While collapsed it stays out of the Tab
   * order and stays in the accessibility tree. Past 500 readings it pages by row range.
   */
  readonly showLabel?: string | undefined;
  /** Replaces the dictionary's "Skjul tabell". */
  readonly hideLabel?: string | undefined;
};

/** What a live line chart's `view` receives. */
export type LiveLineChartParts<Msg> = {
  /**
   * The figure: the description, the instructions, the frame with the plot and its listbox, then
   * `body`, the chart's parts, and the status region. The plot is one tab stop. Its current option
   * enters the tab order once the browser measures and draws the plot. Focus starts at the latest
   * reading. ArrowLeft and ArrowRight step through the window's readings, Home and End go to the
   * oldest and the latest, and Escape hides the tooltip until the pointer moves or a key steps.
   * When the active reading scrolls out at the left edge, the oldest reading the window still shows
   * becomes active.
   */
  readonly root: <R = never, const C extends ReadonlyArray<View.Input<Msg, unknown>> = []>(
    element: TagBuilder<Msg, R, "figure">,
    ...body: C
  ) => TagBuilder<Msg, R | View.Requirements<C[number]>, "figure">;
  /**
   * Horizontal lines at the value ticks, behind the marks, which slide as the value axis eases to
   * fit the readings, and fade out over the last 16 px at the plot's top and bottom edges. Every line
   * is a hairline.
   */
  readonly grid: <R = never>(options?: LiveLineChartGridOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /**
   * The time axis along the bottom, whose ticks land on round wall-clock times in the market's zone
   * and scroll with the window. Screen readers skip it and read the times from the option and the
   * table.
   */
  readonly xAxis: <R = never>(options?: LiveLineChartXAxisOptions<Msg, R>) => TagBuilder<Msg, R, "div">;
  /**
   * The value axis at the left edge, or the right under `side: "end"`, whose ticks slide as the
   * domain eases to fit the readings. Its column keeps the width of the widest label it has held, so
   * it only grows.
   */
  readonly yAxis: <R = never>(options?: LiveLineChartYAxisOptions<Msg, R>) => TagBuilder<Msg, R, "div">;
  /** The area under the line, down to the plot's bottom edge, which scrolls with it. */
  readonly area: <R = never>(options?: LiveLineChartAreaOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /**
   * The line through the readings, which runs from the window's left edge on through the latest
   * reading to the right edge, now, at the latest value. It scrolls with the clock, and a new reading
   * grows out of the last one as the value axis eases to fit.
   */
  readonly line: <R = never>(options?: LiveLineChartLineOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /** The live dot on the line's leading edge, at the right edge of the plot and the latest value. */
  readonly liveDot: <R = never>(options?: LiveLineChartLiveDotOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /**
   * A pill at the plot's right edge that prints the latest value and follows the live dot's height,
   * its number's digits rolling to each new value. It sits in the column an end-side `yAxis` would
   * take, so pair it with a start-side axis. When the frame leaves the column less room than the
   * pill takes, the pill covers the plot from its right end, up to the plot's full width, and wraps
   * at a space in the value but never inside its number. Screen readers skip it and read the latest
   * value from the description.
   */
  readonly badge: <R = never>(options?: LiveLineChartBadgeOptions<Msg, R>) => TagBuilder<Msg, R, "div">;
  /**
   * A vertical line across the plot and a ring on the line. Under a pointer the line stands at the
   * pointer's x, and a key puts both on the reading it steps to.
   */
  readonly crosshair: <R = never>(options?: PolarLayerOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /**
   * The active reading's time and value in a popup at the top of the plot, above the crosshair,
   * which stays inside the plot at either edge. Screen readers skip it and read the same reading
   * from the plot's option.
   */
  readonly tooltip: <R = never>(options?: LiveLineChartTooltipOptions<Msg, R>) => TagBuilder<Msg, R, "div">;
  /**
   * A "Vis som tabell" button and the window's readings as a table, newest first, which stays in the
   * accessibility tree while it is visually collapsed. An empty window draws none.
   */
  readonly table: <R = never>(
    options?: LiveLineChartTableOptions<Msg, R>
  ) => TagBuilder<Msg, R, "div"> | null;
  /** The key figure above the chart. Add its children with `.children`. */
  readonly headline: <R = never>(options?: PieChartHeadlineOptions<Msg, R>) => TagBuilder<Msg, R, "div">;
  /** The takeaway in words. Fuse never writes one. */
  readonly takeaway: <R = never>(options: PieChartTakeawayOptions<Msg, R>) => TagBuilder<Msg, R, "p">;
  /** A plot background: dots, a grid, lines or diagonal hatching, behind the marks. */
  readonly background: <R = never>(options?: ChartBackgroundOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /** The active reading's instant, or null while none is active. */
  readonly active: number | null;
};

/** A live line chart's options. */
export type LiveLineChartOptions<Msg, RV> = LiveLineChartName & {
  /** The chart's key, unique among the charts in the same view. One in a view needs none. */
  readonly key?: string | undefined;
  readonly props: LiveLineChartProps;
  readonly view: (live: LiveLineChartParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
  /**
   * Shown in place of the chart while it fails, until its `key` changes, such as for a
   * `ChartCompositionError` its props throw. Without it, the failed chart is blank.
   */
  readonly fallback?: (() => View.Content<NoInfer<Msg>, never>) | undefined;
};

/** The default window: 30 seconds. */
const DEFAULT_WINDOW_MS = 30_000;

/** A parsed feed and the warnings its readings and value give. */
type Parsed = {
  readonly feed: LiveFeed;
  readonly issues: readonly { readonly rule: string; readonly subject: string; readonly message: string }[];
};

const feeds = createKept(new WeakMap<readonly LiveLineChartPoint[], KeptEntries<Parsed>>());

/** Each readings array, parsed once, so a value that ticks on its own re-reads no reading. */
const parsedSeries = new WeakMap<readonly LiveLineChartPoint[], LiveSeries>();

/**
 * The words in use, by key. A chart's core holds its words while it shows them, so every chart on a
 * page keeps one object for its words, however many the page holds, and words no core holds go.
 */
const texts = new Map<string, WeakRef<LiveText>>();
const unheld = new FinalizationRegistry<string>((key) => {
  if (texts.get(key)?.deref() === undefined) texts.delete(key);
});
const tables = new WeakMap<LiveFeed, Map<string, ChartTableModel | null>>();

/**
 * The chart's feed. The clock keeps the same feed while the readings, value, window and tick
 * precision stay the same, even when the active reading changes.
 *
 * @throws {ChartDataError} In development, for the first reading or value that breaks a data rule.
 */
const feedOf = (
  data: readonly LiveLineChartPoint[],
  value: number | undefined,
  duration: number,
  finestStep: number
): Parsed => {
  const key = JSON.stringify([value ?? null, duration, finestStep]);
  return feeds(data, key, [], () => {
    const parsed = parsedSeries.get(data) ?? parseLiveSeries(data);
    parsedSeries.set(data, parsed);
    const { latest, issues: valueIssues } = parseLiveLatest(parsed.points, value);
    const issues = issueRecords("LiveLineChart.Root", [...parsed.issues, ...valueIssues], liveMessage);
    // Marked by reference, so the core's props comparison never walks the readings.
    return {
      feed: Equal.byReferenceUnsafe({ points: parsed.points, tip: latest, duration, finestStep }),
      issues,
    };
  });
};

/** The chart's words, the same object for equal locale, zone, formats and name. */
const textOf = (
  locale: SupportedLocale,
  timeZone: string,
  timeFormat: LiveLineChartTimeFormat,
  valueFormat: ValueFormat,
  label: string | undefined
): LiveText => {
  const key = JSON.stringify([locale, timeZone, timeFormat, valueFormat, label ?? null]);
  const found = texts.get(key)?.deref();
  if (found !== undefined) return found;
  const text: LiveText = Equal.byReferenceUnsafe({ locale, timeZone, timeFormat, valueFormat, label });
  texts.set(key, new WeakRef(text));
  unheld.register(text, key);
  return text;
};

/** The table over the shown feed and the chart's words and name, built once for each. */
const tableOf = (text: LiveText, feed: LiveFeed, name: string | undefined): ChartTableModel | null => {
  const byKey = tables.get(feed) ?? new Map<string, ChartTableModel | null>();
  tables.set(feed, byKey);
  const key = JSON.stringify([
    text.locale,
    text.timeZone,
    text.timeFormat,
    text.valueFormat,
    text.label ?? null,
    name ?? null,
  ]);
  if (byKey.has(key)) return byKey.get(key) ?? null;
  const table = liveTable(text, feed, name);
  byKey.set(key, table);
  return table;
};

/**
 * A live line chart: one value over a time window that scrolls with the clock, its right edge
 * always now, as a feed of readings arrives. It reads the readings from `data` and the latest value
 * from `value`, and the marks draw once the browser measures the plot. The consumer owns the feed,
 * and the chart only draws it.
 *
 * @param h - The view helper.
 * @param options - The data props, the name and the view that draws the parts.
 * @returns The chart's locale reader around its core.
 * @throws {ChartCompositionError} `time-axis-without-zone` with no zone, or `invalid-window` for a
 *   `windowMs` that is not a positive finite number.
 */
export const LiveLineChart = <Msg, RV = never>(h: Html.H<Msg>, options: LiveLineChartOptions<Msg, RV>) => {
  const { key, props, view, label, labelledBy, fallback } = options;
  return LocaleReader<Msg, RV, never>(h, {
    key,
    fallback,
    view: (reader) => {
      const locale = props.locale ?? reader.locale ?? DEFAULT_LOCALE;
      const timeZone = props.timeZone ?? reader.timeZone;
      if (timeZone === undefined) {
        throw new ChartCompositionError(
          "LiveLineChart.Root",
          "time-axis-without-zone",
          'draws a time axis with no time zone. Pass timeZone on the Root or on LocaleProvider, the IANA zone of the data\'s market, such as "Europe/Oslo".'
        );
      }
      const windowMs = props.windowMs ?? DEFAULT_WINDOW_MS;
      if (!Number.isFinite(windowMs) || windowMs <= 0) {
        throw new ChartCompositionError(
          "LiveLineChart.Root",
          "invalid-window",
          `received windowMs ${String(windowMs)}. Pass the window's length in milliseconds, such as 30_000.`
        );
      }
      const valueFormat = props.valueFormat ?? {};
      const { feed, issues } = feedOf(props.data, props.value, windowMs, valueTickStep(valueFormat));
      const text = textOf(locale, timeZone, props.timeFormat ?? "time-seconds", valueFormat, props.label);
      const color = props.color ?? "chart-1";
      return LiveCore<Msg, RV, never>(h, {
        props: {
          text,
          feed,
          issues,
          paused: props.paused ?? false,
          description: props.description,
          label,
          labelledBy,
        },
        fallback,
        view: (core) => {
          const { id, strings, mode } = core;
          const { measured, shown, active } = core.model;
          const status = core.model.announcement;
          const { points } = shown;
          /**
           * A hidden sizer, which prints its labels now and the widest one the core holds under its
           * name. The name joins the sizer's place and its scope, so an axis keeps it while other
           * axes on its side come and go, and two axes on one side in one format share it.
           */
          const sizer = (place: string, now: readonly string[], format: ValueFormat, part?: "pill") => {
            const scope = liveSizerScope(locale, format);
            const name = `${place} ${scope}`;
            return h.span
              .attrs({ "data-slot": "chart-axis-sizer", [LIVE_SIZER]: name, [LIVE_SCOPE]: scope })
              .children(
                ...liveSizerTexts(now, core.model.widest[name] ?? null).map((printed) =>
                  h.span
                    .key(printed)
                    .attrs({ "data-part": part, [LIVE_NOW]: now.includes(printed) ? "" : undefined })
                    .children(printed)
                )
              );
          };
          const surface =
            points.length === 0
              ? null
              : core
                  .surface(h.div)
                  .children(
                    labelledBy === undefined ? null : surfaceNameOf(h, id, strings.surfaceName),
                    ...core.optionViews().map((option) => h.div.key(option.id).attrs(option.attributes))
                  );
          let svgIds = 0;
          const svgId = (part: string) => {
            svgIds += 1;
            return `${id}-${part}-${String(svgIds)}`.replace(/[^\w-]/gu, "_");
          };
          const parts: LiveLineChartParts<Msg> = {
            active: active?.time ?? null,
            root: (element, ...body) =>
              withOwnStyle(
                core.root(element),
                styleOf([
                  ["--chart-series-paint", `var(--${color})`],
                  ["--_badge-ink", `var(--${color}-foreground)`],
                ])
              ).children(
                h.p
                  .attrs({ id: core.description, "data-slot": "chart-description" })
                  .children(core.descriptionText),
                h.p.attrs(core.instructions).children(core.instructionsText),
                core
                  .frame(h.div)
                  .children(
                    core
                      .plot(h.div)
                      .children(
                        measured || feed.points.length === 0
                          ? null
                          : Loader(h, { element: h.div.attr("aria-hidden", "true"), label: "" })
                      ),
                    surface,
                    ...body
                  ),
                core.status(h.div).children(statusText(status))
              ),
            // The runtime keeps each grid line, places it and fades it, so the view draws none.
            grid: <R = never>({ element, variant = "solid" }: LiveLineChartGridOptions<Msg, R> = {}) =>
              attributed(element ?? h.svg, {
                "data-slot": "chart-grid",
                // The live chart's own lines, which its stylesheet fades, are this grid's children.
                "data-live": "",
                "data-variant": variant,
                "data-direction": "horizontal",
                "aria-hidden": "true",
              }),
            // The runtime keeps each label, places it and fades it, so the view draws none.
            xAxis: <R = never>({ element = h.div, format }: LiveLineChartXAxisOptions<Msg, R> = {}) =>
              element.attrs({
                "data-slot": "chart-x-axis",
                "data-live": "",
                "aria-hidden": "true",
                [LIVE_FORMAT]: format === undefined ? undefined : keepTimeFormat(text, format),
              }),
            yAxis: <R = never>({
              element = h.div,
              format,
              side = "start",
            }: LiveLineChartYAxisOptions<Msg, R> = {}) => {
              const valueFormat = format ?? text.valueFormat;
              return element
                .attrs({
                  "data-slot": "chart-y-axis",
                  // The live chart's own labels, which its stylesheet moves and fades, are this axis's ticks.
                  "data-live": "",
                  "data-side": side,
                  "aria-hidden": "true",
                  [LIVE_FORMAT]: format === undefined ? undefined : keepValueFormat(text, format),
                })
                .children(
                  sizer(
                    `y-axis-${side}`,
                    createLiveSizer(locale, valueFormat)(core.model.sizerFit),
                    valueFormat
                  ),
                  h.div.attr("data-part", "ticks")
                );
            },
            area: <R = never>({
              element,
              curve = "monotone",
              variant = "gradient",
            }: LiveLineChartAreaOptions<Msg, R> = {}) => {
              const fill = `${svgId("live-line-chart-area")}-fill`;
              return attributed(element ?? h.svg, {
                "data-slot": "live-line-chart-area",
                "data-variant": variant,
                "aria-hidden": "true",
                [LIVE_CURVE]: curve,
              }).children(
                ...(measured
                  ? [
                      svg("defs").children(
                        svg("linearGradient")
                          .attrs({ id: fill, x1: "0", y1: "0", x2: "0", y2: "1" })
                          .children(
                            svg("stop").attrs({ offset: "0", "data-part": "from" }),
                            svg("stop").attrs({ offset: "1", "data-part": "to" })
                          )
                      ),
                      svg("path").attrs({
                        "data-slot": "live-line-chart-area-path",
                        fill: variant === "gradient" ? `url(#${fill})` : undefined,
                      }),
                    ]
                  : [])
              );
            },
            line: <R = never>({ element, curve = "monotone" }: LiveLineChartLineOptions<Msg, R> = {}) =>
              attributed(element ?? h.svg, {
                "data-slot": "live-line-chart-line",
                "aria-hidden": "true",
                [LIVE_CURVE]: curve,
              }).children(measured ? svg("path").attr("data-slot", "live-line-chart-line-path") : null),
            liveDot: <R = never>({ element, variant = "ping" }: LiveLineChartLiveDotOptions<Msg, R> = {}) =>
              attributed(element ?? h.svg, {
                "data-slot": "live-line-chart-live-dot",
                "data-variant": variant,
                "data-paused": mode === "paused" ? "" : undefined,
                "aria-hidden": "true",
              }).children(
                measured
                  ? svg("g")
                      .attr("data-hidden", "")
                      .children(
                        variant === "ping"
                          ? svg("circle").attrs({ "data-slot": "chart-dot", "data-part": "ping", r: "4" })
                          : null,
                        svg("circle").attrs({ "data-slot": "chart-dot", r: "4" })
                      )
                  : null
              ),
            badge: <R = never>({ element = h.div }: LiveLineChartBadgeOptions<Msg, R> = {}) => {
              const run =
                shown.tip === null ? null : formatValueRun(text.locale, shown.tip, text.valueFormat, "tick");
              return element.attrs({ "data-slot": "live-line-chart-badge", "aria-hidden": "true" }).children(
                // The sizer gives the column the widest pill's width on the server and in every engine.
                // It stays while the feed is empty, so the widest value it held outlasts the gap.
                sizer("badge", run === null ? [] : [run.text], text.valueFormat, "pill"),
                run === null || !measured
                  ? null
                  : h.span.attr("data-part", "pill").children(...valueRun(h, run))
              );
            },
            crosshair: <R = never>({ element }: PolarLayerOptions<Msg, R> = {}) =>
              attributed(element ?? h.svg, {
                "data-slot": "live-line-chart-crosshair",
                "aria-hidden": "true",
              }).children(
                measured
                  ? svg("g")
                      .attr("data-hidden", "")
                      .children(
                        svg("line").attrs({
                          "data-slot": "live-line-chart-crosshair-rule",
                          x1: "0",
                          x2: "0",
                          y1: "0",
                        }),
                        svg("circle").attrs({ "data-slot": "chart-dot", r: "4" })
                      )
                  : null
              ),
            tooltip: <R = never>({
              element = h.div,
              variant = "default",
            }: LiveLineChartTooltipOptions<Msg, R> = {}) => {
              const point = active === null ? undefined : points[indexAt(points, active.time)];
              return h.div.attrs({ "data-slot": "live-line-chart-tooltip", "aria-hidden": "true" }).children(
                point === undefined || !measured
                  ? null
                  : styled(
                      element,
                      tooltipPopupClass(
                        variant,
                        core.model.openedBy === "keyboard" ? "none" : "entrance",
                        undefined
                      ),
                      {
                        ...chartPart("tooltip"),
                        "data-variant": variant,
                        // A pointer opens it the way an anchored popup below its anchor opens, fading
                        // in and dropping into place on `data-open`. A key opens it at once.
                        "data-open": "",
                        "data-side": "bottom",
                      }
                    ).children(
                      h.div
                        .attrs(chartPart("tooltip-label"))
                        .children(liveTimeText(text, point.time, "full").text),
                      h.div
                        .attr("data-slot", "chart-tooltip-items")
                        .children(
                          h.div
                            .attr("data-slot", "chart-tooltip-item")
                            .children(
                              h.span.children(liveName(text)),
                              h.span
                                .attr("data-slot", "chart-tooltip-value")
                                .children(liveValueText(text, point.value, "full").text)
                            )
                        )
                    )
              );
            },
            table: (tableOptions = {}) =>
              tablePart(h, {
                id,
                locale,
                table: () => tableOf(text, shown, label),
                shown: core.model.table.shown,
                page: core.model.table.page,
                tableToggle: core.tableToggle,
                tableContent: core.tableContent,
                tablePage: core.tablePage,
              })(tableOptions),
            headline: headlinePart(h),
            takeaway: takeawayPart(h),
            background: (backgroundOptions) => backgroundOf(h, svgId("bg"), backgroundOptions),
          };
          return view(parts);
        },
      });
    },
  });
};
