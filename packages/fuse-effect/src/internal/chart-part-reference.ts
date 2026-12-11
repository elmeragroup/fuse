import { referenceSentence } from "@elmeragroup/fuse-core/components/chart/chart-reference-text";
// The ReferenceLine and ReferenceArea parts: a line at one value or x, or a band between two, with a
// visible label and a visually hidden sentence. Each draws at rest in its layout's frame, and
// DrawPlot moves it with the marks and stacks its label through its layout's label registry.
import type { ChartTone, ChartX, XFormat } from "@elmeragroup/fuse-core/components/chart/chart-types";
import { CHART_STRINGS } from "@elmeragroup/fuse-core/components/chart/format/chart-strings";
import type { ValueFormat } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";

import type { MarkScope } from "./chart-mark-scope";
import { KEY, LABELLED, OWNER, PART, REFERENCE } from "./chart-parts";
import { encodeSubject, referenceTarget, restingBand, restingRule } from "./chart-reference-place";
import type { ReferenceSubject } from "./chart-reference-place";
import { underStyle } from "./chart-style";
import { svg } from "./chart-svg";
import type { TagBuilder } from "./styled";

/** What a reference's label and look take, beside its subject. */
type ReferenceLook<Msg, R> = {
  /** The reference's element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /** The visible label. `{value}` prints the reference's value or range. */
  readonly label?: string | undefined;
  /** The reference's tone. */
  readonly tone?: ChartTone | undefined;
};

/**
 * A ReferenceLine's options. It takes either `y` with a `ValueFormat` or `x` with an `XFormat`.
 * Without a format, a `y` line prints through the layout's first series' format and an `x` line
 * through the interval's label preset. Under `xScale="linear"` an `x` line marks any number at its
 * true place, between rows too, and prints it in the chart's `xFormat`.
 */
export type ChartReferenceLineOptions<Msg, R> = ReferenceLook<Msg, R> & {
  /** The line style. Defaults to `solid`. */
  readonly variant?: "solid" | "dashed" | undefined;
} & (
    | {
        /** The value the line marks. A line takes a `y` or an `x`. */
        readonly y: number;
        readonly x?: undefined;
        /** How `{value}` in `label` prints. */
        readonly format?: ValueFormat | undefined;
      }
    | {
        /**
         * The x the line marks. An x string on a time axis, or anything but a number on a linear
         * axis, throws `x-type-mismatch`. A line takes a `y` or an `x`.
         */
        readonly x: ChartX;
        readonly y?: undefined;
        /** How `{value}` in `label` prints. */
        readonly format?: XFormat | undefined;
      }
  );

/**
 * A ReferenceArea's options. It takes either `y1` and `y2` or `x1` and `x2`. Under
 * `xScale="linear"` an x band runs between any two numbers at their true places and prints them in
 * the chart's `xFormat`. Both ends are inclusive.
 */
export type ChartReferenceAreaOptions<Msg, R> = ReferenceLook<Msg, R> &
  (
    | {
        /** The band's first value. A band takes `y1` and `y2`, or `x1` and `x2`. */
        readonly y1: number;
        /** The band's last value. */
        readonly y2: number;
        readonly x1?: undefined;
        readonly x2?: undefined;
        /**
         * How `{value}` in `label` prints the range. A value band joins its values with an en dash,
         * writing a shared unit once, as in `5–10 kWh`.
         */
        readonly format?: ValueFormat | undefined;
      }
    | {
        /**
         * The band's first x. An x string on a time axis, or anything but a number on a linear axis,
         * throws `x-type-mismatch`. A band takes `y1` and `y2`, or `x1` and `x2`.
         */
        readonly x1: ChartX;
        /** The band's last x. */
        readonly x2: ChartX;
        readonly y1?: undefined;
        readonly y2?: undefined;
        /**
         * How `{value}` in `label` prints the range, as React Fuse's `Chart.ReferenceArea` prints
         * it: a time band finer than a day runs from the first slot's start to the last slot's end
         * under a time-of-day format, and other bands join their first and last slot's labels.
         */
        readonly format?: XFormat | undefined;
      }
  );

/** The ReferenceLine part. */
export type ChartReferenceLinePart<Msg> = <R = never>(
  options: ChartReferenceLineOptions<Msg, R>
) => TagBuilder<Msg, R, "div">;

/** The ReferenceArea part. */
export type ChartReferenceAreaPart<Msg> = <R = never>(
  options: ChartReferenceAreaOptions<Msg, R>
) => TagBuilder<Msg, R, "div">;

/** The shared children: the drawing, the visible label and the sentence readers hear. */
const referenceChildren = <Msg>(
  scope: MarkScope<Msg>,
  drawing: ReturnType<typeof svg> | null,
  label: string | undefined,
  text: { readonly text: string; readonly spoken: string }
) => {
  const { h } = scope;
  return [
    h.svg.attr("aria-hidden", "true").children(drawing),
    h.span
      .attrs({ ...chartPart("reference-label"), "aria-hidden": "true" })
      .children(label === undefined ? null : text.text),
    h.span.attr("data-slot", "chart-reference-text").children(text.spoken),
  ];
};

/**
 * The ReferenceLine part of one layout.
 *
 * @param scope - The render's mark scope.
 * @param owner - The layout: `ROOT_OWNER` or a Panel's `panelOwner`.
 * @returns The ReferenceLine part.
 */
export const referenceLinePart =
  <Msg>(scope: MarkScope<Msg>, owner: string): ChartReferenceLinePart<Msg> =>
  (options) => {
    const { h, derived } = scope;
    scope.plotLayout("Chart.ReferenceLine", owner);
    const { label, variant = "solid", tone = "default" } = options;
    const subject: ReferenceSubject =
      options.y === undefined
        ? { kind: "line", input: { x: options.x, format: options.format } }
        : { kind: "line", input: { y: options.y, format: options.format } };
    const target = referenceTarget(derived, owner, "Chart.ReferenceLine", subject);
    const [at] = target.shares;
    const text = referenceSentence(label, target.value, CHART_STRINGS[derived.text.locale].referenceLine);
    const frame = scope.frame(owner);
    return (options.element ?? h.div)
      .attrs({
        "data-slot": "chart-reference-line",
        "data-orientation": derived.orientation,
        "data-axis": target.axis,
        // A line outside the plot draws nothing and keeps its sentence.
        "data-outside": at < 0 || at > 100 ? "" : undefined,
        "data-variant": variant,
        "data-tone": tone,
        [PART]: "reference",
        [OWNER]: owner,
        [KEY]: String(scope.ordinal(owner, "reference")),
        [REFERENCE]: encodeSubject(subject),
        [LABELLED]: label === undefined || label === "" ? undefined : "",
      })
      .forward((node) =>
        node.attr(
          "style",
          underStyle(`--chart-at:${String(at)}%;--chart-x:${String(at / 100)}`, node.elementAttrs.style)
        )
      )
      .children(
        ...referenceChildren(
          scope,
          frame === null
            ? null
            : svg("line").attrs({ ...chartPart("reference-rule"), ...numbers(restingRule(frame, target)) }),
          label,
          text
        )
      );
  };

/**
 * The ReferenceArea part of one layout.
 *
 * @param scope - The render's mark scope.
 * @param owner - The layout: `ROOT_OWNER` or a Panel's `panelOwner`.
 * @returns The ReferenceArea part.
 */
export const referenceAreaPart =
  <Msg>(scope: MarkScope<Msg>, owner: string): ChartReferenceAreaPart<Msg> =>
  (options) => {
    const { h, derived } = scope;
    scope.plotLayout("Chart.ReferenceArea", owner);
    const { label, tone = "default" } = options;
    const subject: ReferenceSubject =
      options.y1 === undefined
        ? { kind: "area", input: { x1: options.x1, x2: options.x2, format: options.format } }
        : { kind: "area", input: { y1: options.y1, y2: options.y2, format: options.format } };
    const target = referenceTarget(derived, owner, "Chart.ReferenceArea", subject);
    const [from, to] = target.shares;
    const text = referenceSentence(label, target.value, CHART_STRINGS[derived.text.locale].referenceArea);
    // The band clips to the plot, and a band wholly outside it draws nothing and keeps its sentence.
    const shownFrom = Math.min(Math.max(from, 0), 100);
    const shownTo = Math.min(Math.max(to, 0), 100);
    const frame = scope.frame(owner);
    return (options.element ?? h.div)
      .attrs({
        "data-slot": "chart-reference-area",
        "data-orientation": derived.orientation,
        "data-axis": target.axis,
        "data-outside": shownFrom >= shownTo ? "" : undefined,
        // A value band cut at the plot top keeps its label inside the band, below the cut.
        "data-clipped": target.axis === "value" && from < 0 ? "" : undefined,
        "data-tone": tone,
        [PART]: "reference",
        [OWNER]: owner,
        [KEY]: String(scope.ordinal(owner, "reference")),
        [REFERENCE]: encodeSubject(subject),
        [LABELLED]: label === undefined || label === "" ? undefined : "",
      })
      .forward((node) =>
        node.attr(
          "style",
          underStyle(
            `--chart-from:${String(shownFrom)}%;--chart-to:${String(shownTo)}%;--chart-x:${String(shownFrom / 100)}`,
            node.elementAttrs.style
          )
        )
      )
      .children(
        ...referenceChildren(
          scope,
          frame === null
            ? null
            : svg("rect").attrs({ ...chartPart("reference-band"), ...numbers(restingBand(frame, target)) }),
          label,
          text
        )
      );
  };

/** Geometry as attribute text. */
const numbers = (attributes: Readonly<Record<string, number>>): Record<string, string> =>
  Object.fromEntries(Object.entries(attributes).map(([name, value]) => [name, String(value)]));
