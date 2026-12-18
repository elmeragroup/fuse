import type { SupportedLocale } from "../../intl/supported-locale";
import { linearLabel } from "./chart-text";
import type { LinearXText } from "./chart-text";
/**
 * The ticks of a cartesian chart's two axes, as both renderers draw them: each x tick's slot, text,
 * place and the widths it shows at, and each value tick's text, place and edge. The x ticks read
 * the domain, the window and a linear axis's x domain, never the values, so a value update keeps
 * them.
 */
import type { ChartConfig, ValueFormat, XFormat } from "./chart-types";
import type { Interval, TimePreset } from "./format/time-format";
import { formatSlot, isClockPreset } from "./format/time-format";
import { formatValue } from "./format/value-format";
import { layoutTicks } from "./layout/cartesian-model";
import { labelWidth } from "./layout/label-width";
import { slotCenter, valueTop } from "./layout/plot-geometry";
import type { SlotScale } from "./layout/slot-scale";
import type { SlotWindow } from "./layout/slot-window";
import { domainShare, fitsEveryBucket, thinTicks, thinValueTicks } from "./layout/tick-fit";
import type { ShownTick, TickVisibility } from "./layout/tick-fit";
import type { ValueDomain } from "./layout/value-domain";
import { slotCount } from "./layout/x-domain";
import type { XDomain } from "./layout/x-domain";
import { tickStrides } from "./layout/x-ticks";
import type { TickStride } from "./layout/x-ticks";

/** Each interval's default tick preset. */
const TICK_PRESETS = {
  second: "time-seconds",
  minute: "time",
  "quarter-hour": "hour",
  hour: "hour",
  day: "day",
  week: "week",
  month: "month",
  year: "year",
} as const satisfies { readonly [I in Interval]: TimePreset };

/**
 * The preset of one tick. A tick of a coarser unit than the domain's is a day or longer, so a clock
 * preset gives way to the unit's own default there.
 */
function tickFormat(format: XFormat | undefined, unit: Interval, coarser: boolean): XFormat {
  // A clock preset prints a time of day, which every coarser tick unit starts at midnight.
  if (format === undefined || (coarser && isClockPreset(format))) return TICK_PRESETS[unit];
  return format;
}

/**
 * A slot's x axis label in the axis's format: the category itself, the slot's start in the
 * interval's tick preset or `format`, or a linear slot's number in Root's `xFormat`.
 *
 * @param input - The domain, the locale and a linear axis's x words.
 * @param slot - A slot index.
 * @param format - The axis's `format`, or undefined for the interval's tick preset.
 * @returns The label's visual text.
 */
export function slotTickLabel(
  input: {
    readonly domain: XDomain;
    readonly locale: SupportedLocale;
    readonly xValue?: LinearXText | undefined;
  },
  slot: number,
  format: XFormat | undefined
): string {
  const { domain, locale } = input;
  if (domain.kind === "category") return domain.names[slot] ?? "";
  if (domain.kind === "linear") return linearLabel(input, domain.values[slot] ?? 0, "tick").text;
  const preset = tickFormat(format, domain.interval, false);
  return formatSlot(locale, domain.timeZone, domain.starts[slot] ?? 0, domain.interval, preset, "tick").text;
}

/** One x tick ready to draw. */
export type XTick = {
  /** The slot a slot axis's tick names, or the tick's place among a linear axis's nice ticks. */
  readonly slot: number;
  /** A linear axis's tick number, which keys its node, or undefined on a slot axis. */
  readonly value: number | undefined;
  readonly text: string;
  readonly at: number;
  readonly visibility: ShownTick["visibility"];
};

/** What the x ticks read: the domain, the window and a linear axis's x domain, never the values. */
export type XTickInput = {
  readonly locale: SupportedLocale;
  readonly xScale: SlotScale;
  readonly orientation: "vertical" | "horizontal";
  readonly xValue?: LinearXText | undefined;
  readonly domain: XDomain;
  readonly window: SlotWindow | null;
  readonly x: ValueDomain | null;
};

/**
 * A linear axis's ticks: d3 nice ticks over its x domain at their shares, thinned as a scatter
 * chart's x axis thins them, in Root's `xFormat`.
 */
function linearTicks(input: XTickInput, x: ValueDomain): XTick[] {
  const texts = x.ticks.map((value) => linearLabel(input, value, "tick").text);
  return thinValueTicks(x.ticks, x.domain, texts).map(({ value, text, visibility }, slot) => ({
    slot,
    value,
    text,
    at: domainShare(x.domain, value),
    visibility,
  }));
}

/**
 * The x axis's ticks over the window, each with its text, place and visibility.
 *
 * @param input - The domain, the window, the locale, the scale, the orientation and a linear axis's
 *   x domain and words.
 * @param format - The axis's `format`, or undefined for the interval's tick preset.
 * @returns The ticks that show at some width, in slot order.
 */
export function xTicks(input: XTickInput, format: XFormat | undefined): XTick[] {
  const { domain, window, locale, xScale, orientation } = input;
  if (window === null) return [];
  if (input.x !== null) return linearTicks(input, input.x);
  const inWindow = (slot: number): boolean => slot >= window.first && slot <= window.last;
  const whole = window.first === 0 && window.last === slotCount(domain) - 1;
  const strides = tickStrides(domain);
  const all = whole ? strides : strides.map((entry) => ({ ...entry, slots: entry.slots.filter(inWindow) }));
  const isOwn = ({ unit }: TickStride): boolean =>
    unit === "row" || (domain.kind === "time" && unit === domain.interval);
  const own = all.filter(isOwn);
  // A slot that starts a coarser calendar unit names that unit, such as a month start on an axis
  // of hours. The coarsest unit whose strides hold the slot wins, and any other slot names the
  // interval.
  const unitOf = new Map<number, Interval>();
  for (const entry of all) {
    if (entry.unit === "row" || isOwn(entry)) continue;
    for (const slot of entry.slots) unitOf.set(slot, entry.unit);
  }
  const text = (slot: number, coarse: boolean): string => {
    if (domain.kind !== "time" || !coarse) return slotTickLabel(input, slot, format);
    const unit = unitOf.get(slot) ?? domain.interval;
    const preset = tickFormat(format, unit, unit !== domain.interval);
    return formatSlot(locale, domain.timeZone, domain.starts[slot] ?? 0, unit, preset, "tick").text;
  };
  const position = (slot: number): number => slotCenter(window, slot, xScale);
  const measure = (coarse: boolean) => {
    // Labels format on demand, so a fit check that stops at its first overlap formats few of them.
    const labels = new Map<number, string>();
    const label = (slot: number): string => {
      const known = labels.get(slot);
      if (known !== undefined) return known;
      const made = text(slot, coarse);
      labels.set(slot, made);
      return made;
    };
    const widths = new Map<number, number>();
    const width = (slot: number): number => {
      const known = widths.get(slot);
      if (known !== undefined) return known;
      const made = labelWidth(label(slot));
      widths.set(slot, made);
      return made;
    };
    return { label, geometry: { position, width } };
  };
  // Horizontal bars give each category a row of its own, so every label shows.
  if (orientation === "horizontal") {
    const { label } = measure(false);
    return (own[0]?.slots ?? []).map((slot) => ({
      slot,
      value: undefined,
      text: label(slot),
      at: position(slot),
      visibility: "always" as const,
    }));
  }
  const fine = measure(false);
  // The interval's own strides serve while one of them fits every width bucket. Otherwise the
  // strides of coarser units join them, and their slots name the coarser unit.
  const coarse = !fitsEveryBucket(own, fine.geometry) && all.length > own.length;
  const { label, geometry } = coarse ? measure(true) : fine;
  // Only ticks that show at some width render, so a year of hours draws a few spans, not 8,760.
  return thinTicks(coarse ? all : own, geometry).map(({ slot, visibility }) => ({
    slot,
    value: undefined,
    text: label(slot),
    at: position(slot),
    visibility,
  }));
}

/**
 * The visibility of each value label on an inline value axis, which horizontal bars draw along the
 * bottom. The labels thin by the x axis's width buckets and fit rule. Each stride counts from the
 * lowest tick, zero on a domain from zero, so the shown values keep one step, such as 0, 150 and
 * 300. The lowest always shows, and each fit check counts the end labels CSS clamps inward.
 */
function inlineValueTicks(
  labels: readonly { readonly value: number; readonly text: string }[],
  domain: readonly [number, number]
): TickVisibility[] {
  const count = labels.length;
  const strides = Array.from({ length: Math.max(count - 1, 1) }, (_, index) => ({
    slots: labels.flatMap((_label, slot) => (slot % (index + 1) === 0 ? [slot] : [])),
  }));
  const shown = thinTicks(strides, {
    position: (slot) => 1 - valueTop(domain, labels[slot]?.value ?? 0) / 100,
    width: (slot) => labelWidth(labels[slot]?.text ?? ""),
  });
  return labels.map((_, slot) => shown.find((tick) => tick.slot === slot)?.visibility ?? "none");
}

/** One value label, which the axis's sizer holds whether or not its tick shows. */
export type YLabel = { readonly value: number; readonly text: string };

/** One value tick ready to draw. */
export type YTick = YLabel & {
  /** Its place from the plot's top, or from its right under `orientation="horizontal"`, in percent. */
  readonly at: number;
  /** The domain end it marks, so a horizontal axis keeps the label inside it. */
  readonly edge: "start" | "end" | undefined;
  /** The narrowest width bucket it shows at, or undefined when it always shows. */
  readonly min: string | undefined;
};

/** A value axis's labels, which its sizer holds, and the ticks that show. */
export type YTicks = { readonly labels: readonly YLabel[]; readonly ticks: readonly YTick[] };

/**
 * The value axis's labels and the ticks that show, with d3 nice ticks over the layout's domain.
 * Under `stackOffset="expand"` it prints shares by default.
 *
 * @param input - The locale, the orientation, the stack offset, the config, the layout's keys and
 *   its value domain.
 * @param format - The axis's `format`, or undefined for the layout's first series' format.
 * @returns Every label, and the ticks that show at some width.
 */
export function yTicks(
  input: {
    readonly locale: SupportedLocale;
    readonly orientation: "vertical" | "horizontal";
    readonly stackOffset: "diverging" | "expand";
    readonly config: ChartConfig<unknown>;
    readonly keys: readonly string[];
    readonly y: ValueDomain;
  },
  format: ValueFormat | undefined
): YTicks {
  const { y, keys } = input;
  const first = keys[0];
  const fallback: ValueFormat =
    input.stackOffset === "expand"
      ? { style: "percent" }
      : ((first === undefined ? undefined : input.config[first]?.format) ?? {});
  const effective = format ?? fallback;
  const labels = layoutTicks(y, effective).map((value) => ({
    value,
    text: formatValue(input.locale, value, effective, "tick").text,
  }));
  const inline = input.orientation === "horizontal" ? inlineValueTicks(labels, y.domain) : undefined;
  const ticks = labels.flatMap(({ value, text }, index): YTick[] => {
    const at = valueTop(y.domain, value);
    const shown = inline?.[index];
    // A value label that fits no width stays out, as an x label does.
    if (shown === "none") return [];
    return [
      {
        value,
        text,
        at,
        // The domain's two ends mark their ticks, so a horizontal axis keeps both labels inside it.
        edge: at === 0 ? "end" : at === 100 ? "start" : undefined,
        min: shown === undefined || shown === "always" ? undefined : String(shown),
      },
    ];
  });
  return { labels, ticks };
}
