/**
 * Fuse's Meter for Effect UI: the kit's `Meter`, its parts drawn from Fuse's meter recipe, with the
 * status color and glyph of React Fuse's `mode`.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component over `root`, `label`, `value`, `track` and `indicator`, with the
 *   value in `props`. It keeps no state and sends nothing. It returns the kit call's own result, or
 *   the `LocaleReader` around it when the locale comes from the nearest `LocaleProvider`.
 * - Parts: `meter`, `meter-label`, `meter-bar` with its `meter-bar` skeleton part, and
 *   `meter-bar-fill`, as React Fuse writes them. `value` is the kit's `aria-hidden` value text, as
 *   Base UI's `Meter.Value` is. Two parts draw React Fuse's label row: `labelRow`, the row that holds
 *   the label and the value, and `valueLabel`, the `meter-value` span with the status glyph and the
 *   value text in the level's color.
 * - Value text: the percentage formatted in the locale, as Base UI formats it, such as `42 %` in
 *   `nb-NO`. It is the root's `aria-valuetext` and what `value` shows. A `valueText` in `props`
 *   replaces both. `valueLabel`'s text replaces only what shows, as React Fuse's `valueLabel` does.
 * - Status: the `mode` and the level of the value pick the fill color, the value's color and the
 *   glyph from one table in core, as in React Fuse. The glyph is an `img` named with the locale's
 *   "Warning" or "Success", or `warningLabel` and `successLabel` when given. The locale is the
 *   `locale` option, else the nearest `LocaleProvider`'s, else `en-US`.
 * - Forms and focus: none. A meter is read-only and not focusable.
 * - Classes: a consumer class chained on a part, before or after it, wins over a conflicting recipe
 *   class, as React Fuse's `className` does.
 * - Siblings: give two meters in one view their own `key`, as two kit components need. The key
 *   names both the meter and, for a locale from the provider, the `LocaleReader` around it.
 *
 * **Decided differences from React Fuse**
 *
 * - The range is the kit's `min` and `max` in `props`, where React Fuse names them `minValue` and
 *   `maxValue`. A value above `max` still reads as the exceeded level.
 * - The label is the kit's `label` part, where React Fuse takes a `label` string; the consumer draws
 *   the label row from the parts.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { Meter as KitMeter } from "effect/ui/kit";
import * as View from "effect/ui/View";

import { getMeterLevel, meterPercentage } from "@elmeragroup/fuse-core/components/meter/get-meter-level";
import { meterStrings } from "@elmeragroup/fuse-core/components/meter/intl/index";
import type { MeterMode } from "@elmeragroup/fuse-core/components/meter/meter-constants";
import { meterToneCell } from "@elmeragroup/fuse-core/components/meter/meter-tone";
import { meterVariants } from "@elmeragroup/fuse-core/components/meter/meter-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { CheckCircle, Warning } from "./icons";
import { DEFAULT_LOCALE, makeLocaleReader } from "./internal/locale-reader";
import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

const LocaleReader = makeLocaleReader("Meter");

export type { MeterMode } from "@elmeragroup/fuse-core/components/meter/meter-constants";
export { METER_CONSTANTS } from "@elmeragroup/fuse-core/components/meter/meter-constants";

/** The kit meter's parts. */
type KitParts = Component.Headless.Parts<typeof KitMeter>;

/**
 * The parts a Fuse meter gives its `view`: the kit meter's, drawn from Fuse's recipe, with
 * `labelRow` and `valueLabel`, which draw React Fuse's label row.
 *
 * @template Msg - The message the meter's view sends.
 */
export type MeterParts<Msg> = KitParts & {
  /** The consumer's `h.div`, drawn as the row that holds the label and the value label. */
  readonly labelRow: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /**
   * The consumer's `h.span`, drawn as the `meter-value` span: the status glyph, then the value text
   * in the level's color. `text`, such as `"82 of 120 GB"`, replaces the formatted value, and the
   * root's `aria-valuetext` stays the formatted value.
   */
  readonly valueLabel: <R = never>(
    element: TagBuilder<Msg, R, "span">,
    text?: string
  ) => TagBuilder<Msg, R, "span">;
};

/**
 * Options for a Fuse meter: the kit's, Fuse's `mode`, the glyph names and the locale, and a `view`
 * over the styled parts.
 *
 * @template Msg - The message the meter's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 */
export type MeterOptions<Msg, RV, RF> = Omit<Parameters<typeof KitMeter<Msg, RV, RF>>[1], "view"> & {
  /**
   * What the bar's color and glyph say about the value. The bar is low up to 80% of the range, high
   * above 80%, full at 100% and exceeded above `max`.
   *
   * - `default`: more is worse. Low is success, high is a warning, and full or exceeded is an error.
   *   High, full and exceeded show the warning glyph.
   * - `inverted`: more is better. Low is an error, high is a warning, full is success and exceeded is
   *   an error, with no glyph.
   * - `success-only-when-full`: only full is success, with the success glyph. Every other level is
   *   an error with the warning glyph.
   * - `neutral`: the primary color at every level, with no glyph.
   *
   * `default` when left out.
   */
  readonly mode?: MeterMode | undefined;
  /** The accessible name of the warning glyph. The locale's "Warning" when left out. */
  readonly warningLabel?: string | undefined;
  /** The accessible name of the success glyph. The locale's "Success" when left out. */
  readonly successLabel?: string | undefined;
  /** The locale of the value text and the glyph names. The nearest `LocaleProvider`'s when left out. */
  readonly locale?: string | undefined;
  readonly view: (parts: MeterParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
};

/**
 * Fuse's Meter drawn on the kit's meter. It returns the kit call's own result, or the
 * `LocaleReader` that draws it in the nearest provider's locale.
 *
 * @template Msg - The message the meter's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, `mode`, the glyph names, the locale and the `view`.
 * @returns The kit meter, or the `LocaleReader` around it.
 */
export const Meter = <Msg, RV = never, RF = never>(h: Html.H<Msg>, options: MeterOptions<Msg, RV, RF>) => {
  const { mode = "default", warningLabel, successLabel, locale: localeOption, view, ...kit } = options;
  const { value, min = 0, max = 100 } = kit.props;
  // React Fuse's level reads the value against `max` and the percentage, a `NaN` value as `min`.
  const percentage = Number.isNaN(value) ? 0 : meterPercentage(value, min, max);
  const { tone, icon } = meterToneCell(mode, getMeterLevel(value, max, percentage));
  const slots = meterVariants({ tone });
  const draw = (locale: string) => {
    const strings = new LocalizedStringFormatter(locale, meterStrings);
    // Base UI's default text: the percentage formatted in the locale.
    const valueText =
      kit.props.valueText ?? new Intl.NumberFormat(locale, { style: "percent" }).format(percentage / 100);
    const glyph = (): View.Content<Msg> | null => {
      const element = h.svg.class(slots.icon());
      if (icon === "warning")
        return Warning(h, { element, title: warningLabel ?? strings.format("warning") });
      if (icon === "success")
        return CheckCircle(h, { element, title: successLabel ?? strings.format("success") });
      return null;
    };
    return KitMeter<Msg, RV, RF>(h, {
      ...kit,
      props: { ...kit.props, valueText },
      view: (meter) => {
        const root = View.wrapPart(
          meter.root,
          <B extends View.PartTarget<"div">>(element: B): ReturnType<B["attr"]> =>
            meter.root(styled(element, slots.root(), { "data-slot": "meter" }))
        );
        const label = View.wrapPart(
          meter.label,
          <B extends View.PartTarget<"span">>(element: B): ReturnType<B["attr"]> =>
            meter.label(styled(element, slots.label(), { "data-slot": "meter-label" }))
        );
        const track = View.wrapPart(
          meter.track,
          <B extends View.PartTarget<"div">>(element: B): ReturnType<B["attr"]> =>
            meter.track(
              styled(element, slots.bar(), { "data-slot": "meter-bar", "data-skeleton-part": "meter-bar" })
            )
        );
        const indicator = View.wrapPart(
          meter.indicator,
          <B extends View.PartTarget<"div">>(element: B): ReturnType<B["attr"]> =>
            meter.indicator(styled(element, slots.barFill(), { "data-slot": "meter-bar-fill" }))
        );
        return view({
          ...meter,
          root,
          label,
          track,
          indicator,
          labelRow: (element) => styled(element, slots.labelContainer()),
          valueLabel: (element, text) =>
            styled(element, cn(slots.labelValue(), slots.value()), { "data-slot": "meter-value" }).children(
              glyph(),
              " ",
              text ?? meter.value(h.span)
            ),
        });
      },
    });
  };
  return localeOption === undefined
    ? LocaleReader(h, { key: kit.key, view: (reader) => draw(reader.locale ?? DEFAULT_LOCALE) })
    : draw(localeOption);
};
