import { countOf } from "../../intl/count-of";
import type { Inflected } from "../../intl/count-of";
import { rangeSeparator } from "../../intl/range-separator";
/**
 * The spoken text of a cartesian chart. The option names the active slot and the readings at it,
 * and the description states the facts of the effective window. Both read the spoken forms of the
 * `format/` modules, so a reader hears the same unit and range words the table speaks.
 */
import type { SupportedLocale } from "../../intl/supported-locale";
import type { EmphasisEntry } from "./chart-store";
import type { ChartSeriesConfig, ValueFormat, XFormat } from "./chart-types";
import { CHART_STRINGS } from "./format/chart-strings";
import { sentence, unitLabel } from "./format/description-words";
import type { UnitLabel } from "./format/description-words";
import type { FormattedText, LabelRole } from "./format/formatted-text";
import { POINT_WORDS } from "./format/point-words";
import { seriesLabel } from "./format/series-label";
import {
  formatSlot,
  isClockInterval,
  LABEL_PRESETS,
  printsTimeOfDay,
  slotRunEnds,
  wallClock,
} from "./format/time-format";
import type { Interval } from "./format/time-format";
import { formatValue, formatValueRun } from "./format/value-format";
import { CHART_WORDS } from "./format/words";
import type { CartesianModel } from "./layout/cartesian-model";
import { ownWindowSlots } from "./layout/coarse-slots";
import type { Reading, ReadingQuality } from "./layout/readings";
import { seriesOf } from "./layout/series-of";
import type { XDomain } from "./layout/x-domain";

/**
 * What the text builders read beside the model.
 *
 * @template Icon - What a series' `icon` takes in the renderer's config. The builders never read it.
 */
export type TextContext<Icon = unknown> = {
  readonly locale: SupportedLocale;
  readonly model: CartesianModel;
  readonly config: { readonly [key: string]: ChartSeriesConfig<Icon> };
  /** Root's `xFormat` on a time axis, which overrides the interval's label preset. */
  readonly xFormat: XFormat | undefined;
  /**
   * A linear axis's x words: Root's `xFormat` for its numbers and its `xLabel`, the x measure's
   * name. Only a linear axis reads them, and without them its numbers print in the default format.
   */
  readonly xValue?: LinearXText | undefined;
  readonly now: number | undefined;
};

/** How a linear axis prints its x: Root's `xFormat` and `xLabel` under `xScale="linear"`. */
export type LinearXText = {
  /** The x numbers' format. */
  readonly format: ValueFormat;
  /** The x measure's name, such as "Ladenivå", or undefined. */
  readonly label: string | undefined;
};

/**
 * The join between the two numbers of a chart's number range, a bare en dash in every locale, such
 * as `1–2` or `1 000–2 000`. It is the chart's own convention for a value band, a linear x band and a
 * table caption over a linear axis, where `rangeText` prints a unit both ends share once. Date and
 * category ranges join with `rangeSeparator` instead.
 */
const NUMBER_RANGE_SEPARATOR = "\u2013";

/** A slot's date with its year, the `date` preset's fields plus the year. */
const DATE_WITH_YEAR = { weekday: "long", day: "numeric", month: "long", year: "numeric" } as const;

/** Whether a time domain covers more than one local date, and more than one calendar year. */
type DomainSpan = { readonly dates: boolean; readonly years: boolean };

/** Which calendar spans a time domain covers in its zone. */
function domainSpan(model: CartesianModel): DomainSpan {
  const { domain } = model;
  if (domain.kind !== "time") return { dates: false, years: false };
  const first = domain.starts[0];
  const last = domain.starts.at(-1);
  if (first === undefined || last === undefined) return { dates: false, years: false };
  const from = wallClock(first, domain.timeZone);
  const to = wallClock(last, domain.timeZone);
  return {
    dates: from.year !== to.year || from.month !== to.month || from.day !== to.day,
    years: from.year !== to.year,
  };
}

/**
 * The date of an instant in the domain's zone, in the `date` preset's form, with its year when the
 * domain spans more than one calendar year.
 */
function dateAt(context: TextContext, timeZone: string, start: number): FormattedText {
  const format = domainSpan(context.model).years ? DATE_WITH_YEAR : "date";
  return formatSlot(context.locale, timeZone, start, "day", format, "full");
}

/** A slot's date, as `dateAt` gives it for the slot's start. */
function slotDate(context: TextContext, slot: number): FormattedText {
  const { domain } = context.model;
  if (domain.kind !== "time") return { text: "", spoken: "" };
  return dateAt(context, domain.timeZone, domain.starts[slot] ?? 0);
}

/**
 * The label of an interval that starts at an instant, in the interval's label preset or a given
 * format. On a domain that spans more than one local date, an interval finer than a day leads with
 * its date, and a date carries its year when the domain spans more than one calendar year.
 * An explicit format replaces both.
 */
function datedLabel(
  context: TextContext,
  timeZone: string,
  start: number,
  interval: Interval,
  format: XFormat | undefined
): FormattedText {
  const span = domainSpan(context.model);
  if (format === undefined && interval === "day" && span.years) return dateAt(context, timeZone, start);
  const label = formatSlot(
    context.locale,
    timeZone,
    start,
    interval,
    format ?? LABEL_PRESETS[interval],
    "full"
  );
  if (format !== undefined || !isClockInterval(interval) || !span.dates) return label;
  return onDate(context, timeZone, start, label);
}

/**
 * A linear slot's number in Root's `xFormat`.
 *
 * @param context - The locale and the linear axis's words.
 * @param value - The x number.
 * @param role - `"tick"` for an axis label, or `"full"` for a readout.
 * @returns The visual and spoken number.
 */
export function linearLabel(
  context: Pick<TextContext, "locale" | "xValue">,
  value: number,
  role: LabelRole = "full"
): FormattedText {
  return formatValue(context.locale, value, context.xValue?.format ?? {}, role);
}

/**
 * A slot's label, in the interval's label preset or Root's `xFormat`, the category itself, or a
 * linear slot's number in Root's `xFormat`. On a domain that spans more than one local date, a slot
 * finer than a day leads with its date, and a date carries its year when the domain spans more than
 * one calendar year. An explicit format replaces both.
 *
 * @param context - The model and the locale.
 * @param slot - A slot index.
 * @param format - A preset or Intl options that replace a time slot's default.
 * @returns The visual and spoken label.
 */
export function slotLabel(context: TextContext, slot: number, format?: XFormat): FormattedText {
  const { domain } = context.model;
  if (domain.kind === "category") {
    const name = domain.names[slot] ?? "";
    return { text: name, spoken: name };
  }
  if (domain.kind === "linear") return linearLabel(context, domain.values[slot] ?? 0);
  return datedLabel(
    context,
    domain.timeZone,
    domain.starts[slot] ?? 0,
    domain.interval,
    format ?? context.xFormat
  );
}

/**
 * The range of slots from `first` to `last` on a time or category axis, as a band across them
 * prints it and readers hear it. On a time axis finer than a day, a format that prints a time of day
 * prints the band's ends, the first slot's start and the last slot's end, from `slotRunEnds`. A
 * default label leads each end with its date when `slotLabel` would. Any other band prints the
 * first and the last slot's labels, or the slot's label once when `first` and `last` are the same
 * slot. The visual text joins the two ends with the locale's range separator, and the spoken text
 * joins them with the dictionary's range words.
 *
 * @param context - The model and the locale.
 * @param first - The first slot index.
 * @param last - The last slot index, at or after `first`.
 * @param format - A preset or Intl options that replace a time slot's default.
 * @returns The visual and spoken range.
 * @throws A `RangeError` when a range preset gets an interval that `slotLabel` rejects.
 */
export function slotRangeLabel(
  context: TextContext,
  first: number,
  last: number,
  format?: XFormat
): FormattedText {
  const { domain } = context.model;
  // The first slot formats before any branch, so a range preset on an axis it does not fit throws
  // as `slotLabel` does.
  const head = slotLabel(context, first, format);
  const chosen = format ?? context.xFormat;
  if (
    domain.kind === "time" &&
    isClockInterval(domain.interval) &&
    printsTimeOfDay(chosen ?? LABEL_PRESETS[domain.interval])
  ) {
    return joinRange(context.locale, ...runEnds(context, domain, first, last, chosen));
  }
  return first === last ? head : joinRange(context.locale, head, slotLabel(context, last, format));
}

/**
 * Joins the two ends of a time or category range. The visual text puts the locale's range
 * separator between them, and the spoken text joins them with the dictionary's range words, such
 * as `5 PM to 8 PM`.
 *
 * @param locale - The active supported locale.
 * @param head - The range's first end.
 * @param tail - The range's last end.
 * @returns The visual and spoken range.
 */
export function joinRange(locale: SupportedLocale, head: FormattedText, tail: FormattedText): FormattedText {
  return {
    text: `${head.text}${rangeSeparator(locale)}${tail.text}`,
    spoken: CHART_STRINGS[locale].valueRange(head.spoken, tail.spoken),
  };
}

/**
 * A number range from `low` to `high`, joined by a bare en dash in its visual form. Ends that write
 * the same text after their numbers write it once, such as `5–10 kWh`. Each number stays whole, so
 * nb-NO's `1 000` and `2 000` keep their digit groups. When Intl wraps a negative end in
 * parentheses, its closing parenthesis stays with that end.
 *
 * @param locale - The active supported locale.
 * @param low - The range's lower end.
 * @param high - The range's upper end.
 * @param format - The value format both ends print in.
 * @returns The visual and spoken range.
 */
export function rangeText(
  locale: SupportedLocale,
  low: number,
  high: number,
  format: ValueFormat
): FormattedText {
  const from = formatValueRun(locale, low, format, "full");
  const to = formatValueRun(locale, high, format, "full");
  const shared = from.after !== "" && from.after === to.after && !from.before.includes("(");
  const head = shared ? `${from.before}${from.number}` : from.text;
  return {
    text: `${head}${NUMBER_RANGE_SEPARATOR}${to.text}`,
    spoken: CHART_STRINGS[locale].valueRange(from.spoken, to.spoken),
  };
}

/**
 * The first slot's start and the last slot's end of a run on a time axis. A default label on a
 * domain over more than one date leads each end with its date, as `datedLabel` does.
 */
function runEnds(
  context: TextContext,
  domain: Extract<XDomain, { kind: "time" }>,
  first: number,
  last: number,
  chosen: XFormat | undefined
): readonly [FormattedText, FormattedText] {
  const { timeZone, interval } = domain;
  const start = domain.starts[first] ?? 0;
  const end = domain.ends[last] ?? 0;
  const ends = slotRunEnds(context.locale, timeZone, start, end, interval, chosen ?? LABEL_PRESETS[interval]);
  if (chosen !== undefined || !domainSpan(context.model).dates) return ends;
  return [onDate(context, timeZone, start, ends[0]), onDate(context, timeZone, end, ends[1])];
}

/** A label led by the date of an instant, as a default sub-day label on many dates is. */
function onDate(
  context: TextContext,
  timeZone: string,
  instant: number,
  label: FormattedText
): FormattedText {
  const date = dateAt(context, timeZone, instant);
  const join = CHART_WORDS[context.locale].slotOnDate;
  return { text: join(date.text, label.text), spoken: join(date.spoken, label.spoken) };
}

/**
 * The label of a coarse series' own slot that holds a Root slot, in its interval's label preset,
 * such as the hour `02–03` that holds the quarter 02:15. A series on Root's interval has none,
 * because the option and the tooltip already name the slot.
 *
 * @param context - The model and the locale.
 * @param key - A config key.
 * @param slot - A Root slot.
 * @returns The visual and spoken label, or null for a series on Root's grid.
 */
export function ownSlotLabel(context: TextContext, key: string, slot: number): FormattedText | null {
  const { domain } = context.model;
  const coarse = seriesOf(context.model, key)?.coarse;
  if (coarse === undefined || domain.kind !== "time") return null;
  const start = domain.starts[coarse.first[slot] ?? slot] ?? 0;
  return formatSlot(
    context.locale,
    domain.timeZone,
    start,
    coarse.interval,
    LABEL_PRESETS[coarse.interval],
    "full"
  );
}

/**
 * The dated label of a coarse series' own slot that holds a Root slot, for the description: its
 * interval's label from the slot's own start, with the date and year that `slotLabel` adds on a
 * domain of more than one date or year, such as `onsdag 1. oktober, kl. 00 til 01`. Tooltip rows
 * keep `ownSlotLabel`'s compact form beside their dated slot.
 *
 * @param context - The model and the locale.
 * @param key - A config key.
 * @param slot - A Root slot.
 * @returns The visual and spoken label, or null for a series on Root's grid.
 */
function ownSlotDated(context: TextContext, key: string, slot: number): FormattedText | null {
  const { domain } = context.model;
  const coarse = seriesOf(context.model, key)?.coarse;
  if (coarse === undefined || domain.kind !== "time") return null;
  return datedLabel(context, domain.timeZone, coarse.start[slot] ?? 0, coarse.interval, undefined);
}

/**
 * A value as the series' format prints it.
 *
 * @param context - The config and the locale.
 * @param key - A config key.
 * @param value - The value.
 * @returns The visual and spoken value.
 */
export function valueLabel(context: TextContext, key: string, value: number): FormattedText {
  return formatValue(context.locale, value, context.config[key]?.format ?? {}, "full");
}

/**
 * The words a reading appends for its quality and its projection, in that order, which the
 * options, the description, the tooltip and the table all print.
 *
 * @param locale - The locale.
 * @param quality - The reading's quality.
 * @param projected - Whether the slot lies at or after config `projectedFrom`.
 * @returns The words, none for a measured reading before the projection.
 */
export function qualityWords(locale: SupportedLocale, quality: ReadingQuality, projected: boolean): string[] {
  const strings = CHART_STRINGS[locale];
  const words: string[] = [];
  if (quality === "estimated") words.push(strings.estimated);
  if (quality === "corrected") words.push(strings.corrected);
  if (projected) words.push(strings.projected);
  return words;
}

/** The words a reading speaks after its series name, with its quality and projection words. */
function readingWords(
  context: TextContext,
  key: string,
  reading: Reading | undefined,
  projected: boolean
): string {
  const strings = CHART_STRINGS[context.locale];
  if (reading === undefined || reading.kind === "pending") return strings.pending;
  if (reading.kind === "missing") return strings.missing;
  return [
    valueLabel(context, key, reading.value).spoken,
    ...qualityWords(context.locale, reading.quality, projected),
  ].join(", ");
}

/**
 * One stack's net total at a slot, the sum of its present parts. The options, the description and
 * TooltipTotal all read this one sum.
 *
 * @param model - The Root's model.
 * @param keys - The stack's keys.
 * @param slot - A slot index.
 * @returns The total and whether a part is missing, or null when no part has a reading.
 */
export function stackTotalAt(
  model: CartesianModel,
  keys: readonly string[],
  slot: number
): { readonly total: number; readonly incomplete: boolean } | null {
  let total = 0;
  let present = 0;
  for (const key of keys) {
    const reading = seriesOf(model, key)?.readings[slot];
    if (reading?.kind !== "reading") continue;
    total += reading.value;
    present += 1;
  }
  return present === 0 ? null : { total, incomplete: present < keys.length };
}

/** A stack's spoken name, its id only when the chart holds more than one stack. */
function stackName(context: TextContext, id: string): string {
  const strings = CHART_STRINGS[context.locale];
  return context.model.stacks.length > 1 ? `${strings.total} ${id}` : strings.total;
}

/**
 * Each multi-series stack's total at a slot, as the option ends with them under "all series"
 * focus. A total with a missing part sums the present parts and adds the incomplete word.
 */
function stackTotals(context: TextContext, slot: number): string[] {
  const strings = CHART_STRINGS[context.locale];
  return context.model.stacks.flatMap(({ id, keys }) => {
    const sum = stackTotalAt(context.model, keys, slot);
    if (sum === null) return [];
    const value = valueLabel(context, keys[0] ?? "", sum.total).spoken;
    return [`${stackName(context, id)} ${value}${sum.incomplete ? `, ${strings.incomplete}` : ""}`];
  });
}

/** Whether `now` lies in the slot. */
function holdsNow(context: TextContext, slot: number): boolean {
  const { domain } = context.model;
  if (domain.kind !== "time" || context.now === undefined) return false;
  const start = domain.starts[slot] ?? 0;
  const end = domain.ends[slot] ?? start;
  return start <= context.now && context.now < end;
}

/** How the option orders its parts. */
export type OptionOrder = "slot-first" | "series-first";

/**
 * The slot an option names, spoken: its label, led on a linear axis by Root's `xLabel`, so a
 * reader hears which measure the number is, as `Ladenivå 35 prosent`.
 */
function optionX(context: TextContext, slot: number): string {
  const label = slotLabel(context, slot).spoken;
  const name = context.model.domain.kind === "linear" ? context.xValue?.label : undefined;
  return name === undefined ? label : `${name} ${label}`;
}

/**
 * The option's name for one slot.
 *
 * Under "all series" focus it names every series at the slot. With one series focused it names
 * that series. Right after Up or Down it speaks the series first, so the part that changed comes
 * first. A slot where every series is pending reads the pending word once.
 *
 * @param context - The model, config, locale and `now`.
 * @param slot - The active slot.
 * @param focus - The focused series by config order, or -1 for all series.
 * @param order - `series-first` right after Up or Down.
 * @returns The spoken option name.
 */
export function optionName(
  context: TextContext,
  slot: number,
  focus: number,
  order: OptionOrder,
  emphasis: { readonly [key: string]: EmphasisEntry } = {}
): string {
  const strings = CHART_STRINGS[context.locale];
  const label = optionX(context, slot);
  const x = holdsNow(context, slot) ? `${label}, ${strings.now}` : label;
  const { series } = context.model;
  const focused = focus === -1 ? series : series.filter(({ seriesIndex }) => seriesIndex === focus);
  const part = ({ key, readings, projectedFrom, coarse }: (typeof series)[number]): string => {
    const reading = readings[slot];
    const words = readingWords(context, key, reading, slot >= projectedFrom);
    const entry = emphasis[key];
    const first = coarse === undefined ? slot : (coarse.first[slot] ?? slot);
    const emphasized = reading?.kind === "reading" && entry?.slots.includes(first) === true;
    const tail = emphasized ? `, ${entry.label ?? strings.emphasized}` : "";
    // A coarse series names its own slot after its name, such as `Forbruk kl. 02 til 03 0,35 kilowattimer`.
    const own = ownSlotLabel(context, key, slot);
    const name = seriesLabel(context, key).spoken;
    return `${own === null ? name : `${name} ${own.spoken}`} ${words}${tail}`;
  };
  const allPending = focused.every(({ readings }) => readings[slot]?.kind === "pending");
  const parts = allPending && focus === -1 ? [strings.pending] : focused.map(part);
  if (focus === -1 && !allPending) parts.push(...stackTotals(context, slot));
  const body = parts.join(", ");
  if (order === "series-first") {
    return focus === -1 ? `${strings.allSeries}, ${x}: ${body}` : `${body}, ${x}`;
  }
  return `${x}: ${body}`;
}

/** A description label with a series' unit, and the spoken form of each value after it. */
function withUnit(context: TextContext, key: string, label: string): UnitLabel {
  return unitLabel(
    context.locale,
    context.config[key]?.format ?? {},
    label,
    (value) => valueLabel(context, key, value).spoken
  );
}

/** A reading at a slot, as a series' lowest or highest. */
export type SlotReading = { readonly slot: number; readonly value: number };

/**
 * One series' extremes as the description speaks them, its unit stated once after its label:
 * `Forbruk i kilowattimer: lavest 0,33 kl. 03 til 04, høyest …`.
 *
 * @param context - The model, config and locale.
 * @param key - The series.
 * @param low - Its lowest reading.
 * @param high - Its highest reading.
 * @returns The sentence.
 */
export function extremesSentence(
  context: TextContext,
  key: string,
  low: SlotReading,
  high: SlotReading
): string {
  const extremes = withUnit(context, key, seriesLabel(context, key).spoken);
  const at = (slot: number) => (ownSlotDated(context, key, slot) ?? slotLabel(context, slot)).spoken;
  return CHART_STRINGS[context.locale].descriptionSeries(
    extremes.label,
    extremes.value(low.value),
    at(low.slot),
    extremes.value(high.value),
    at(high.slot)
  );
}

/**
 * The label a description span uses for a slot: the date for sub-day slots, with its year when the
 * domain spans more than one calendar year, else the slot label.
 */
function spanLabel(context: TextContext, slot: number): string {
  const { domain } = context.model;
  return domain.kind === "time" && isClockInterval(domain.interval)
    ? slotDate(context, slot).spoken
    : slotLabel(context, slot).spoken;
}

/**
 * The words a chart counts its slots in: the interval's or a category axis's, and on a linear axis
 * the point word ScatterChart and LiveLineChart count their points in too.
 *
 * @param locale - The chart's locale.
 * @param unit - The interval, or the axis kind.
 * @returns The counted words.
 */
function slotWords(locale: SupportedLocale, unit: Interval | "category" | "linear"): Inflected {
  return unit === "linear" ? POINT_WORDS[locale] : CHART_STRINGS[locale].slots[unit];
}

/**
 * The generated description of a cartesian chart, in spoken text. It states the window's span and
 * slot count, each series' lowest and highest reading with its slot, each stack's lowest and
 * highest total, the counts of missing, estimated and corrected readings, where a projection
 * starts, and the current slot when `now` lies in the window. Every fact covers the effective
 * window.
 *
 * @param context - The model, config, locale and `now`.
 * @returns The description.
 */
export function chartDescription(context: TextContext): string {
  const { locale, model } = context;
  const strings = CHART_STRINGS[locale];
  const { window, domain } = model;
  if (window === null || model.empty) return `${strings.noData}.`;
  const sentences: string[] = [];
  const from = spanLabel(context, window.first);
  const to = spanLabel(context, window.last);
  const unit = domain.kind === "time" ? domain.interval : domain.kind;
  const count = countOf(locale, window.last - window.first + 1, slotWords(locale, unit));
  sentences.push(sentence(strings.descriptionSpan(from, to === from ? undefined : to, count), locale));
  // Each quality count uses the interval its series counts in, Root's or a coarse series' own.
  const states = new Map<
    Interval | "category" | "linear",
    { missing: number; estimated: number; corrected: number }
  >();
  for (const entry of model.series) {
    const { key, readings, coarse } = entry;
    const own = coarse?.interval ?? unit;
    const counts = states.get(own) ?? { missing: 0, estimated: 0, corrected: 0 };
    states.set(own, counts);
    let low: { slot: number; value: number } | undefined;
    let high: { slot: number; value: number } | undefined;
    const visit = (slot: number): void => {
      const reading = readings[slot];
      if (reading?.kind === "missing") counts.missing += 1;
      if (reading?.kind !== "reading") return;
      if (reading.quality !== "measured") counts[reading.quality] += 1;
      if (low === undefined || reading.value < low.value) low = { slot, value: reading.value };
      if (high === undefined || reading.value > high.value) high = { slot, value: reading.value };
    };
    // A coarse reading counts once, though every Root slot of its slot holds it. Any other series
    // counts each Root slot of the window.
    if (coarse === undefined) for (let slot = window.first; slot <= window.last; slot += 1) visit(slot);
    else for (const slot of ownWindowSlots(entry, window)) visit(slot);
    if (low === undefined || high === undefined) continue;
    sentences.push(extremesSentence(context, key, low, high));
  }
  // Each multi-series stack's lowest and highest total over the window, after the series.
  for (const { id, keys } of model.stacks) {
    let low: { slot: number; value: number } | undefined;
    let high: { slot: number; value: number } | undefined;
    for (let slot = window.first; slot <= window.last; slot += 1) {
      const sum = stackTotalAt(model, keys, slot);
      if (sum === null) continue;
      if (low === undefined || sum.total < low.value) low = { slot, value: sum.total };
      if (high === undefined || sum.total > high.value) high = { slot, value: sum.total };
    }
    if (low === undefined || high === undefined) continue;
    const totals = withUnit(context, keys[0] ?? "", stackName(context, id));
    sentences.push(
      strings.descriptionStack(
        totals.label,
        totals.value(low.value),
        slotLabel(context, low.slot).spoken,
        totals.value(high.value),
        slotLabel(context, high.slot).spoken
      )
    );
  }
  for (const state of ["missing", "estimated", "corrected"] as const) {
    for (const [interval, counts] of states) {
      if (counts[state] > 0)
        sentences.push(
          strings.descriptionQuality(countOf(locale, counts[state], slotWords(locale, interval)), state)
        );
    }
  }
  // Where a projection starts inside the window.
  for (const { key, projectedFrom } of model.series) {
    if (projectedFrom > window.last) continue;
    const from = Math.max(projectedFrom, window.first);
    sentences.push(
      strings.descriptionProjection(seriesLabel(context, key).spoken, slotLabel(context, from).spoken)
    );
  }
  // The current slot, only when it lies in the window.
  if (domain.kind === "time" && context.now !== undefined) {
    const now = context.now;
    for (let slot = window.first; slot <= window.last; slot += 1) {
      const start = domain.starts[slot] ?? 0;
      if (start <= now && now < (domain.ends[slot] ?? start)) {
        sentences.push(strings.descriptionNow(slotLabel(context, slot).spoken));
        break;
      }
    }
  }
  return sentences.join(" ");
}
