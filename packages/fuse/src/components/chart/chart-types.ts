/**
 * The shared public types of `@elmeragroup/fuse/chart`. This module exports types only and carries
 * no directive, so server and client modules import it alike. Core's `chart-types` holds the types
 * Fuse for Effect UI shares. This module adds the props React's parts take, and declares the config
 * whose `icon` is a React element, which `chart-series-config.test-d.tsx` holds equal to core's.
 */
import type { ComponentProps, CSSProperties, JSX, ReactElement } from "react";

import type { useRender } from "@base-ui/react/use-render";

import type {
  ChartBarVariant,
  ChartClockCycle,
  ChartColor,
  ChartX,
  FormattedText,
  Interval,
  ValueFormat,
  ChartClockInterval,
  ChartPolarColor,
  ChartQualityKey,
  ChartRole,
  ChartSelectionChangeReason,
  ChartSeriesKey,
} from "@elmeragroup/fuse-core/components/chart/chart-types";

export type {
  FormattedText,
  Interval,
  TimePreset,
  ChartFractionDigits,
  ValueFormat,
  ChartLinearScaleProps,
  ChartSlotScaleProps,
  ChartTimeAxisProps,
  ChartTimeFields,
  ChartXAxisKind,
  ChartXRange,
  ChartXScaleProps,
  ChartXValue,
  ChartScalar,
  ChartX,
  ChartInstant,
  ChartRow,
  ChartRowOf,
  ChartKeyOf,
  ChartXKey,
  ChartSeriesKey,
  ChartCategoryKey,
  ChartQualityKey,
  ChartQuality,
  ChartPeriod,
  ChartCategoricalRole,
  ChartSequentialRole,
  ChartDivergingRole,
  ChartSentimentRole,
  ChartRole,
  ChartScale,
  ChartThresholdSide,
  ChartThresholdColor,
  ChartColor,
  ChartPolarRole,
  ChartGaugeRole,
  ChartPolarColor,
  XFormat,
  ChartBarVariant,
  ChartSelectionChangeReason,
  ChartAccessibleName,
  ChartPoint,
  ChartIntro,
  ChartClockCycle,
  ChartClockInterval,
  ChartCurve,
  ChartFallback,
  ChartDatum,
  ChartBackgroundPattern,
  ChartTone,
} from "@elmeragroup/fuse-core/components/chart/chart-types";

/**
 * What a chart knows about one series, or about one category in pie and radial charts.
 *
 * @public
 */
export type ChartSeriesConfig = {
  /**
   * The name every legend item, tooltip row, table header, option and description uses, kept
   * verbatim. It names the series without its unit, because the table header and spoken text add
   * the unit from `format`. A `FormattedText` gives the series a separate spoken name, which options,
   * the description and the table read, while every visible control keeps `text`.
   */
  label: string | FormattedText;
  /**
   * A role, a decorative role list, a scale or a threshold. Pie and radial config takes
   * `ChartPolarColor`, and radar config takes no scale or threshold.
   */
  color: ChartColor;
  /**
   * The look of the series' bars, and of its legend swatches inside the chart, so the server draws
   * both alike. Defaults to "default". In a vertical chart with more than 100 domain slots a series
   * draws its bars as one path, which knows the "default" and "gradient" looks only, so every other
   * look draws the default one there, its swatches too, and warns `bar-variant-needs-html` in
   * development. A horizontal chart always draws separate bars. The tinted looks, which are
   * "hatched", "striped", "gradient", "duotone" and "duotone-reverse", fill most of a bar with a
   * pale tint of the series color, so a series relies on the bar's 1 px edge in the full color
   * and on the legend for its identity. Pair them with a Legend or a Table. It sets the bars' look
   * only: a Line takes its look and an Area its hatching as props. Cartesian config only.
   */
  barVariant?: ChartBarVariant;
  /** How the series' values print. In pie and radial charts it overrides Root's `valueFormat`. */
  format?: ValueFormat;
  /** An element such as `<Lightning />`. A component type would not cross Flight. */
  icon?: ReactElement;
  /** Series with the same stack id stack together. Cartesian config only. */
  stack?: string;
  /** How a missing reading draws. Defaults to "gap", and no option draws a missing reading as 0. */
  missing?: "gap" | "connect";
  /**
   * From this x on, the series draws as a projection. An x string on a time axis throws
   * `x-type-mismatch`. Cartesian config only.
   */
  projectedFrom?: ChartX;
  /**
   * The row column that holds each reading's `ChartQuality`. Write a missing reading as its
   * quality `"missing"`, with the value null or whatever the meter sent, because Fuse ignores the
   * value then. A null value with no quality column reads as missing inside the series' run of
   * readings too. Write the config `as const satisfies ChartConfig` so a misspelled literal fails the
   * type, because plain `satisfies` widens it.
   *
   * @example
   * ```ts
   * const rows = [
   *   { day: new Date("2025-10-04T22:00:00Z"), kwh: 12.4, kwhQuality: "measured" },
   *   { day: new Date("2025-10-05T22:00:00Z"), kwh: null, kwhQuality: "missing" },
   * ];
   * ```
   */
  qualityKey?: string;
  /**
   * The series' own resolution. It must be Root's `interval` or a coarser one that nests, and
   * Root's `interval` is the finest in the chart. Series at two resolutions share one `data` array
   * on Root's grid. A coarse series writes its value only on the rows at its own slot starts and
   * leaves it out of the others, and those gaps are not missing readings. Fuse never sums or
   * averages. Cartesian config only.
   *
   * @example
   * ```ts
   * // Root interval="quarter-hour". kwh sits on the :00 rows only.
   * const rows = [
   *   { start: new Date("2026-10-16T10:00:00Z"), price: 1.21, kwh: 0.35 },
   *   { start: new Date("2026-10-16T10:15:00Z"), price: 1.18 },
   * ];
   * const config = {
   *   price: { label: "Spotpris", color: "chart-2" },
   *   kwh: { label: "Forbruk", color: "chart-1", interval: "hour" },
   * } as const satisfies ChartConfig;
   * ```
   */
  interval?: Interval;
};

/**
 * Every series of a chart, keyed by the number column it reads, or every category of a pie or
 * radial chart, keyed by category value.
 *
 * @public
 */
export type ChartConfig = { readonly [key: string]: ChartSeriesConfig };

/**
 * What a change callback reports beside the new value.
 *
 * @template TReason - The gestures that can cause the change.
 * @public
 */
export type ChartChangeEventDetails<TReason extends string> = {
  /** The gesture behind the change. */
  readonly reason: TReason;
  /** The DOM event behind the change. */
  readonly event: Event | undefined;
};

/**
 * The figure's own props, which every Root takes. `hidden` goes, because it reads as "hide a series"
 * and would hide the whole chart and its status region. Render nothing instead. A wrapper uses
 * this helper to type its props.
 *
 * @public
 */
export type ChartFigureProps = Omit<
  ComponentProps<"figure">,
  "children" | "color" | "content" | "hidden" | "style" | "aria-label" | "aria-labelledby"
> & {
  /**
   * Inline styles, with every public chart custom property typed. `--chart-hover-dim` is the
   * opacity of the marks outside the active slot or slice. It defaults to 0.45, and 1 turns the
   * dim off.
   *
   * Dot rings, seams and label halos paint `--surface`, the opaque fill the chart rests on, and
   * the muted text on them reads `--surface-muted-foreground`. Fuse's opaque containers, such as
   * Card, Frame.Panel, Alert, Dialog and Popover, set both, and the page's `--background` is the
   * fallback. On a consumer's own fill, set both beside it: with `background: var(--muted)`, set
   * `--surface: var(--muted)` and `--surface-muted-foreground: var(--muted-foreground)`. A
   * translucent tint keeps the surface beneath it, and an image or a gradient has no color for
   * the cut-outs to match.
   */
  style?: ChartStyle;
};

/**
 * A DOM part's props. RDFa `content` and the legacy `color` attribute go, so
 * `TooltipValue content="share"` and `Swatch color="red"` fail the type instead of doing nothing.
 *
 * @template E - The element the part renders.
 * @public
 */
export type ChartDomProps<E extends keyof JSX.IntrinsicElements> = Omit<
  useRender.ComponentProps<E>,
  "color" | "content" | "style"
> & {
  /** Inline styles, with every public chart custom property typed. */
  style?: ChartStyle;
};

/**
 * The public chart custom properties. React's `CSSProperties` declares no custom property, so
 * without this a standalone consumer could set none of them through `style` without a cast.
 *
 * @public
 */
export type ChartStyleVars = {
  /** The cartesian plot height, on Root or a Panel. Defaults to `12.5rem`. */
  "--chart-plot-height"?: string;
  /** One category row of a horizontal bar chart. Defaults to `2rem`. */
  "--chart-row-height"?: string;
  /** The largest width of the aspect-locked polar cell. Defaults to `12.5rem`. */
  "--chart-polar-size"?: string;
  /** The line stroke width. Defaults to `2px`. */
  "--chart-stroke"?: string;
  /**
   * The gap between categories, as a share of one slot. Defaults to 25 %. Every slot takes the same
   * whole device pixels, the plot's leftover pixels split between both ends, and the gap rounds to
   * whole device pixels, at least one, so every bar of a chart is the same width and every gap the
   * same. A slot of one device pixel has no gap, and `0` leaves none.
   */
  "--chart-band-gap"?: string;
  /**
   * The gap between grouped bars. Defaults to `2px`. It rounds to whole device pixels, at least
   * one, and every bar of the group takes the same whole device pixels, so every gap inside a
   * group is the same width and every grouped bar too.
   */
  "--chart-bar-gap"?: string;
  /** The surface-colored gap between stacked segments. Defaults to `2px`. */
  "--chart-bar-seam"?: string;
  /** The rounded end of a bar. Defaults to the radius role. */
  "--chart-bar-radius"?: string;
  /**
   * The line crosshair's width. Defaults to `1px`, the hairline every rule draws. It rounds down to
   * whole device pixels, at least one, and never grows wider than the slot's band.
   */
  "--chart-crosshair-width"?: string;
  /** The area fill opacity. Defaults to `0.1`. */
  "--chart-area-opacity"?: number | string;
  /** The opacity of marks outside the active item. Defaults to `0.45`, and `1` turns dimming off. */
  "--chart-hover-dim"?: number | string;
  /**
   * The opacity of a scatter chart's quiet points and of every quiet series' legend swatch. Defaults
   * to `0.45`.
   */
  "--chart-quiet-opacity"?: number | string;
  /**
   * A ring's stroke as a fraction of its band, which also sets the gap to the next ring. Defaults to
   * `0.7`.
   */
  "--chart-ring-fill"?: number | string;
  /**
   * The width of the stroke between adjacent slices, painted in `--surface`.
   * Defaults to `--chart-bar-seam`.
   */
  "--chart-slice-seam"?: string;
  /**
   * How far the active slice moves out along its bisector, on the pointer, a key and touch alike.
   * Defaults to `8px`, and `0` turns the pop off. The pie leaves this much room around its dial, and
   * the pick reads the slices where they rest, so the pop never moves a target.
   */
  "--chart-slice-pop"?: string;
  /**
   * The color of the opaque fill an element sits on. A chart's cut-outs read it, so they part
   * overlapping marks in the color around them: dot rings and halos, ring-dot holes, pie and ghost
   * seams, isometric bar faces, reference-label halos, hollow legend swatches and the polar radius,
   * Now and value chips. They fall back to the page, `--background`, where nothing sets it.
   *
   * Card, `Frame.Panel`, the cells of a framed Table, the default Alert, the bordered VerticalTable
   * box, the outline Item, the card Accordion, Calendar, Dialog, AlertDialog, Sheet, Popover and the
   * other anchored popups state their fill here, so a chart inside one needs nothing. Set it on a
   * consumer's element that paints another opaque fill around a chart, beside that fill and its
   * muted text, `--surface-muted-foreground`, such as
   * `className="bg-muted [--surface:var(--muted)] [--surface-muted-foreground:var(--muted-foreground)]"`
   * or a `style` typed as {@link ChartStyle}. A translucent tint, such as a hovered row, keeps the
   * surface beneath it, and an image or a gradient is no color a cut-out can match.
   */
  "--surface"?: string;
  /**
   * The muted text paired with `--surface`, which every element that states `--surface` states
   * beside it. The polar radius values, the Now label and the reference lines and labels in the
   * default and muted tones read it, so they keep their contrast on the chip or halo they sit on.
   * They fall back to `--muted-foreground`. The warning and info Alerts state their soft
   * foreground here; every other host states `--muted-foreground`, so a host nested in a tinted
   * one does not inherit the tint's text.
   */
  "--surface-muted-foreground"?: string;
  /** The active-dot ping animation. Reduced motion sets it to `none`. */
  "--animate-chart-ping"?: string;
  /** The flowing-line dash animation. Reduced motion sets it to `none`. */
  "--animate-chart-dash"?: string;
  /** The skeleton shimmer animation. Reduced motion sets it to `none`. */
  "--animate-chart-shimmer"?: string;
} & {
  /**
   * A series' or category's paint, which wins over its config role. Fuse only reads it. ASCII
   * letters, digits and `-` in a key stay as they are, and every other character becomes `_`, its
   * code point in lower case hexadecimal, and `_`, so `net_rent` reads `--chart-color-net_5f_rent`.
   */
  readonly [key: `--chart-color-${string}`]: string;
};

/**
 * React's `CSSProperties` with every public chart custom property, which `style` takes on every
 * chart part.
 *
 * @public
 */
export type ChartStyle = CSSProperties & ChartStyleVars;

/**
 * The selected-series triple every Root takes. A wrapper uses this helper to type its props.
 *
 * @template TKey - The config keys a selection can name.
 * @public
 */
export type ChartSelectionProps<TKey extends string> = {
  /** The selected series, or null for none. Controlled. */
  selectedKey?: TKey | null;
  /** The series selected on first render, or null for none. Uncontrolled. */
  defaultSelectedKey?: TKey | null;
  /** Called when a legend toggle, a plot press or a key changes the selection. */
  onSelectedKeyChange?: (
    key: TKey | null,
    details: ChartChangeEventDetails<ChartSelectionChangeReason>
  ) => void;
};

/**
 * Config keys must name number columns, and a literal `qualityKey` must name a quality column. A
 * widened config skips the check.
 *
 * @template TConfig - The config the Root infers.
 * @template TRow - The row type the chart reads.
 * @public
 */
export type ChartSeriesConfigCheck<TConfig, TRow> = string extends keyof TConfig
  ? unknown
  : {
      readonly [K in keyof TConfig]: K extends ChartSeriesKey<TRow>
        ? TConfig[K] extends { qualityKey: infer Q extends string }
          ? string extends Q
            ? unknown
            : Q extends ChartQualityKey<TRow>
              ? unknown
              : {
                  readonly "Chart qualityKey must name a data column of ChartQuality values": ChartQualityKey<TRow>;
                }
          : unknown
        : { readonly "Chart config keys must name number columns of data": never };
    };

/**
 * Pie and radial config takes no cartesian field and only `ChartPolarColor`, so a color union or a
 * `ChartColor` that may hold anything else fails too. A widened config skips the check.
 *
 * @template TConfig - The config the Root infers.
 * @public
 */
export type ChartPolarFieldCheck<TConfig> = string extends keyof TConfig
  ? unknown
  : {
      readonly [K in keyof TConfig]: TConfig[K] extends
        | { stack: unknown }
        | { projectedFrom: unknown }
        | { qualityKey: unknown }
        | { interval: unknown }
        | { missing: unknown }
        ? {
            readonly "PieChart and RadialChart config takes no stack, projectedFrom, qualityKey, interval or missing": never;
          }
        : TConfig[K] extends { color: ChartPolarColor }
          ? unknown
          : {
              readonly "PieChart and RadialChart colors are categorical or sequential roles, chart-other, or lists of them": never;
            };
    };

/**
 * Radar config takes no stack, projection or series interval, and only a role or a role list as its
 * color, never a scale or a threshold, nor a union or a `ChartColor` that may hold one. A widened
 * config skips the check.
 *
 * @template TConfig - The config the Root infers.
 * @public
 */
export type ChartRadarFieldCheck<TConfig> = string extends keyof TConfig
  ? unknown
  : {
      readonly [K in keyof TConfig]: TConfig[K] extends
        | { stack: unknown }
        | { projectedFrom: unknown }
        | { interval: unknown }
        ? { readonly "RadarChart config takes no stack, projectedFrom or interval": never }
        : // Every member of the color must be a role or a role list, so a union that holds a scale
          // or a threshold, or a color widened to ChartColor, fails too.
          TConfig[K] extends { color: ChartRole | readonly [ChartRole, ChartRole, ...ChartRole[]] }
          ? unknown
          : { readonly "RadarChart colors are roles or role lists, never a scale or a threshold": never };
    };

/**
 * Scatter config takes no field that needs slots or bars, and its colors are single roles: a point
 * has no category axis for a role list to run along, and a scale would color by y, which the y
 * axis already shows. A widened config, whose keys are plain strings, passes.
 *
 * @template TConfig - The config, with its literal keys.
 * @public
 */
export type ChartScatterFieldCheck<TConfig> = string extends keyof TConfig
  ? unknown
  : {
      readonly [K in keyof TConfig]: TConfig[K] extends
        | { stack: unknown }
        | { projectedFrom: unknown }
        | { interval: unknown }
        | { missing: unknown }
        | { qualityKey: unknown }
        | { barVariant: unknown }
        ? {
            readonly "ScatterChart config takes no stack, projectedFrom, interval, missing, qualityKey or barVariant": never;
          }
        : TConfig[K] extends { color: ChartRole }
          ? unknown
          : {
              readonly "ScatterChart colors are single roles, never a scale, a role list or a threshold": never;
            };
    };

/**
 * Clock config takes the cartesian fields, with two limits: a series' `interval` must nest in the
 * cycle, and its `barVariant` is "default" or "gradient", the looks a wedge draws. A widened config
 * skips the check.
 *
 * @template TConfig - The config the Root infers.
 * @template TCycle - The dial's cycle.
 * @public
 */
export type ChartClockFieldCheck<
  TConfig,
  TCycle extends ChartClockCycle = ChartClockCycle,
> = string extends keyof TConfig
  ? unknown
  : {
      readonly [K in keyof TConfig]: TConfig[K] extends { barVariant: infer B }
        ? B extends "default" | "gradient"
          ? TConfig[K] extends { interval: infer I }
            ? I extends ChartClockInterval<TCycle>
              ? unknown
              : { readonly "ClockChart series intervals nest in the cycle": ChartClockInterval<TCycle> }
            : unknown
          : { readonly 'ClockChart barVariant is "default" or "gradient"': never }
        : TConfig[K] extends { interval: infer I }
          ? I extends ChartClockInterval<TCycle>
            ? unknown
            : { readonly "ClockChart series intervals nest in the cycle": ChartClockInterval<TCycle> }
          : unknown;
    };

/**
 * A literal category union needs one entry per category and no other key. A `string` column needs
 * neither, and neither does a widened config, which `unknown-category` covers at render.
 *
 * @template TConfig - The config the Root infers.
 * @template TCategory - The type of the category column.
 * @public
 */
export type ChartCategoryConfigCheck<TConfig, TCategory> = (string extends TCategory | keyof TConfig
  ? unknown
  : { readonly [K in TCategory & string]: ChartSeriesConfig } & {
      readonly [K in Exclude<keyof TConfig, TCategory>]: {
        readonly "PieChart config keys must name categories of data": never;
      };
    }) &
  ChartPolarFieldCheck<TConfig>;

/**
 * The union without one of its members. Inference from an intersection of signatures uses the
 * last signature, which the TypeScript handbook documents, so the step drops exactly one member,
 * and which one never changes a count.
 *
 * @template U - The union to shrink.
 * @internal
 */
export type ChartWithoutOne<U> = Exclude<
  U,
  (
    (U extends unknown ? (pick: () => U) => void : never) extends (pick: infer I) => void ? I : never
  ) extends () => infer R
    ? R
    : never
>;

/**
 * True when a union holds five or more members, because four steps of `ChartWithoutOne` leave a
 * member exactly then. A widened `string` counts as false. The four steps are applied in turn
 * rather than by recursion, because the docs extractor walks a recursive alias without end.
 *
 * @template U - The union to count.
 * @internal
 */
export type ChartHasFiveKeys<U> = [U] extends [never]
  ? false
  : string extends U
    ? false
    : [ChartWithoutOne<ChartWithoutOne<ChartWithoutOne<ChartWithoutOne<U>>>>] extends [never]
      ? false
      : true;

/**
 * A radar draws at most 4 series. A fifth literal key fails the type, and a fifth runtime key
 * throws `radar-series-cap`.
 *
 * @template TConfig - The config the Root infers.
 * @public
 */
export type ChartRadarCap<TConfig> =
  ChartHasFiveKeys<keyof TConfig & string> extends true
    ? { readonly "RadarChart draws at most 4 series": never }
    : unknown;

/**
 * The props of every closed part, which takes no DOM handlers and no `render`. `style` exists for
 * standalone consumers, who cannot generate arbitrary classes the way Tailwind-source consumers can.
 *
 * @public
 */
export type ChartLayerProps = {
  /** Classes on the part's element. */
  className?: string;
  /** Inline styles, with every public chart custom property typed. */
  style?: ChartStyle;
};
