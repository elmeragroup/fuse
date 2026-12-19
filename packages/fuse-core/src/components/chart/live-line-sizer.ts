import type { SupportedLocale } from "../../intl/supported-locale";
/**
 * The labels a live line chart's hidden sizers hold, so a column beside the plot takes the width of
 * the widest label it has printed under one locale and format, on the server and in every engine.
 */
import type { ValueFormat } from "./chart-types";
import { formatValue, valueTickStep } from "./format/value-format";
import { labelWidth } from "./layout/label-width";
import type { LiveFeed, LiveFrame, LiveMode } from "./layout/live-clock";
import { liveExtent, liveValueScale } from "./layout/live-window";
import type { LiveFit, LiveTickDomain } from "./layout/live-window";
import { sameItems } from "./layout/same-items";
import { latestWindow } from "./live-line-chart-text";

/** The widest label a sizer has held, and the scope it printed in: its locale and format. */
export type LiveWidest = { readonly text: string | null; readonly scope: string };

/**
 * The scope a sizer's labels print in: its locale and its format's options in key order, with an
 * option set to undefined left out. Two calls share a scope when they name one locale and formats
 * that `sameFormat` calls one.
 *
 * @param locale - The locale.
 * @param format - The format.
 * @returns The scope.
 */
export function liveSizerScope(locale: SupportedLocale, format: ValueFormat): string {
  const options = Object.entries(format)
    .filter(([, value]) => value !== undefined)
    .toSorted(([a], [b]) => (a < b ? -1 : 1));
  return JSON.stringify([locale, options]);
}

/** The widest of some labels by their width estimate, the first on a tie, or null for none. */
function widestOf(texts: readonly string[]): string | null {
  let widest: string | null = null;
  for (const text of texts) if (widest === null || labelWidth(text) > labelWidth(widest)) widest = text;
  return widest;
}

/**
 * The widest label shown so far under one locale and format, by its width estimate. It is the widest
 * of the labels shown now, or a wider one shown before. Another locale or format starts over, since
 * its labels print differently.
 *
 * @param held - The widest label held so far, or null for none.
 * @param texts - The labels shown now.
 * @param scope - The scope they print in, from `liveSizerScope`.
 * @returns The widest label to hold now, `held` itself when it stays.
 */
export function liveWidest(held: LiveWidest | null, texts: readonly string[], scope: string): LiveWidest {
  const now = widestOf(texts);
  const same = held?.scope === scope;
  const keeps = same && held.text !== null && (now === null || labelWidth(held.text) >= labelWidth(now));
  const text = keeps ? held.text : now;
  return same && text === held.text ? held : { text, scope };
}

/**
 * The labels a sizer prints: the ones shown now and the widest held, each once, since two labels
 * that print alike take the same width.
 *
 * @param texts - The labels shown now.
 * @param widest - The widest label held.
 * @returns The labels.
 */
export function liveSizerTexts(texts: readonly string[], widest: string | null): string[] {
  return [...new Set(widest === null ? texts : [...texts, widest])];
}

/**
 * What a sizer sizes from: the reading fit, the step the clock's domain uses and, during a glide or
 * a pause mid-glide, the domain the axis shows.
 */
export type LiveSizerFit = {
  /** The readings' extent, or null before the first reading. */
  readonly fit: LiveFit;
  /** The feed's domain step: the coarsest of Root's step and the step of each YAxis on the chart. */
  readonly step: number;
  /** The domain the axis shows while it differs from the one the fit rests at. */
  readonly drawing?: LiveTickDomain;
};

/** The server and the clock both end the initial window at the latest reading. */
export function initialLiveFit(feed: LiveFeed): LiveSizerFit {
  return {
    fit:
      feed.tip === null
        ? null
        : {
            kind: "readings",
            range: liveExtent(feed.points, latestWindow(feed.points, feed.duration), feed.tip),
          },
    step: feed.finestStep ?? 0,
  };
}

/**
 * Keep the shown domain separate so a precision change can still refit the original readings.
 *
 * @param frame - The frame on screen.
 * @param mode - Only a running axis uses the target's tick step during a glide.
 * @param step - The step of the feed the clock took last, which a running clock's frame takes only
 *   from its next tick.
 * @returns The inputs for sizing both sets of labels.
 */
export function liveSizerFit({ scale, domain }: LiveFrame, mode: LiveMode, step: number): LiveSizerFit {
  const { fit } = scale;
  if (fit === null || sameItems(scale.domain, domain)) return { fit, step };
  return { fit, step, drawing: { shown: domain, gliding: mode === "live" } };
}

/** Whether two sizer fits size the same labels. */
function sameSizerFit(a: LiveSizerFit, b: LiveSizerFit): boolean {
  return (
    a.step === b.step &&
    (a.fit === b.fit ||
      (a.fit !== null &&
        b.fit !== null &&
        a.fit.kind === b.fit.kind &&
        sameItems(a.fit.range, b.fit.range))) &&
    a.drawing?.gliding === b.drawing?.gliding &&
    sameItems(a.drawing?.shown, b.drawing?.shown)
  );
}

/**
 * A value axis's sizer. The fit can change every frame as readings leave the window.
 * Keep the same snapshot until the labels change, and format only a new set of ticks.
 * The domain takes the step the fit carries, the one the clock's domain uses, so every axis on a
 * chart sizes from the labels the plot draws.
 *
 * @param locale - The locale.
 * @param format - The axis's format.
 * @returns The labels for a fit, including the initial domain before the first reading.
 */
export function createLiveSizer(locale: SupportedLocale, format: ValueFormat) {
  const axisStep = valueTickStep(format);
  let previous: LiveSizerFit | undefined;
  let ticks: readonly number[] = [];
  let labels: readonly string[] = [];
  return (fit: LiveSizerFit): readonly string[] => {
    if (previous !== undefined && (previous === fit || sameSizerFit(previous, fit))) return labels;
    previous = fit;
    const scale = liveValueScale(fit.fit, fit.step);
    const next = scale.ticks(axisStep);
    if (fit.drawing !== undefined) {
      for (const tick of scale.ticks(axisStep, fit.drawing)) {
        if (!next.includes(tick)) next.push(tick);
      }
    }
    if (!sameItems(ticks, next)) {
      ticks = next;
      const texts = ticks.map((value) => formatValue(locale, value, format, "tick").text);
      if (!sameItems(labels, texts)) labels = texts;
    }
    return labels;
  };
}
