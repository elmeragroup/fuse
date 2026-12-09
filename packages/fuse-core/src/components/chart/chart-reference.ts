/**
 * Where a cartesian reference sits and what it says, from Root's model and its layout's value
 * domain: a line's share of the plot and its axis, a band's two shares, and the value or range its
 * sentence prints. Both renderers compute a reference's target here and draw it themselves.
 */
import { childSlot, linearX } from "./chart-datum";
import { linearLabel, rangeText, slotLabel, slotRangeLabel } from "./chart-text";
import type { TextContext } from "./chart-text";
import type { ChartX, XFormat } from "./chart-types";
import type { FormattedText } from "./format/formatted-text";
import { formatValue } from "./format/value-format";
import type { ValueFormat } from "./format/value-format";
import { slotCenter, valueTop } from "./layout/plot-geometry";
import type { SlotScale } from "./layout/slot-scale";
import { domainShare } from "./layout/tick-fit";

/** What a reference reads from Root: the text context and the slot scale. */
export type ReferenceContext = TextContext & { readonly xScale: SlotScale };

/** What a reference reads from its layout: the series keys and the value domain. */
export type ReferenceLayout = {
  readonly keys: readonly string[];
  readonly domain: readonly [number, number];
};

/** The axis a reference's coordinates run on. */
export type ReferenceAxis = "value" | "slot";

/** A ReferenceLine's subject: a value with a `ValueFormat`, or an x with an `XFormat`. */
export type ReferenceLineInput =
  | { readonly y: number; readonly x?: undefined; readonly format?: ValueFormat | undefined }
  | { readonly x: ChartX; readonly y?: undefined; readonly format?: XFormat | undefined };

/** A ReferenceArea's subject: two values with a `ValueFormat`, or two x values with an `XFormat`. */
export type ReferenceAreaInput =
  | {
      readonly y1: number;
      readonly y2: number;
      readonly x1?: undefined;
      readonly x2?: undefined;
      readonly format?: ValueFormat | undefined;
    }
  | {
      readonly x1: ChartX;
      readonly x2: ChartX;
      readonly y1?: undefined;
      readonly y2?: undefined;
      readonly format?: XFormat | undefined;
    };

/** Where a line sits and what it prints. */
export type ReferenceLineTarget = {
  /** Its share of the plot in percent, from the value maximum or the first slot. */
  readonly at: number;
  readonly axis: ReferenceAxis;
  /** Its slot's place in the window when it marks a slot, which draws it inside the slot's band. */
  readonly position: number | null;
  readonly value: FormattedText;
  /** The values a value line marks, which a development build checks against the domain. */
  readonly values: readonly number[];
};

/** Where a band sits and what it prints. */
export type ReferenceAreaTarget = {
  /** Its near and far shares of the plot in percent, unclipped. */
  readonly from: number;
  readonly to: number;
  readonly axis: ReferenceAxis;
  readonly value: FormattedText;
  /** The values a value band marks, which a development build checks against the domain. */
  readonly values: readonly number[];
};

/** Where a number lies on a linear axis, as a percent of the x domain from its lower bound. */
const linearShare = (context: ReferenceContext, value: number): number =>
  domainShare(context.model.x?.domain ?? [0, 1], value) * 100;

/** The format of a value-axis reference: its own, or the layout's first series' format. */
const valueFormat = (
  context: ReferenceContext,
  keys: readonly string[],
  format: ValueFormat | undefined
): ValueFormat => {
  const first = keys[0];
  return format ?? (first === undefined ? {} : context.config[first]?.format) ?? {};
};

/**
 * Where a ReferenceLine sits and what it prints. Under a linear axis an `x` marks the number
 * itself, between rows too.
 *
 * @param context - Root's text context and slot scale.
 * @param layout - The layout's keys and value domain.
 * @param part - The part's display name, which an `x-type-mismatch` names.
 * @param input - The line's `y` or `x` and its format.
 * @returns The line's target.
 */
export function referenceLineTarget(
  context: ReferenceContext,
  layout: ReferenceLayout,
  part: string,
  input: ReferenceLineInput
): ReferenceLineTarget {
  if (input.y === undefined && context.model.x !== null) {
    const x = linearX(part, input.x);
    return {
      at: linearShare(context, x),
      axis: "slot",
      position: null,
      value: linearLabel(context, x),
      values: [],
    };
  }
  if (input.y === undefined) {
    const window = context.model.window;
    const slot = childSlot(context, part, input.x);
    const missing = window === null || slot === -1;
    return {
      at: missing ? -1 : slotCenter(window, slot, context.xScale) * 100,
      axis: "slot",
      position: missing ? null : slot - window.first,
      value: slot === -1 ? { text: "", spoken: "" } : slotLabel(context, slot, input.format),
      values: [],
    };
  }
  return {
    at: valueTop(layout.domain, input.y),
    axis: "value",
    position: null,
    value: formatValue(context.locale, input.y, valueFormat(context, layout.keys, input.format), "full"),
    values: [input.y],
  };
}

/**
 * Where a ReferenceArea sits and what it prints. Both ends are inclusive.
 *
 * @param context - Root's text context and slot scale.
 * @param layout - The layout's keys and value domain.
 * @param part - The part's display name, which an `x-type-mismatch` names.
 * @param input - The band's `y1` and `y2` or `x1` and `x2`, and its format.
 * @returns The band's target.
 */
export function referenceAreaTarget(
  context: ReferenceContext,
  layout: ReferenceLayout,
  part: string,
  input: ReferenceAreaInput
): ReferenceAreaTarget {
  if (input.y1 === undefined && context.model.x !== null) {
    const x1 = linearX(part, input.x1);
    const x2 = linearX(part, input.x2);
    const a = linearShare(context, x1);
    const b = linearShare(context, x2);
    const [low, high] = x2 < x1 ? [x2, x1] : [x1, x2];
    return {
      from: Math.min(a, b),
      to: Math.max(a, b),
      axis: "slot",
      value: rangeText(context.locale, low, high, context.xValue?.format ?? {}),
      values: [],
    };
  }
  if (input.y1 === undefined) {
    const window = context.model.window;
    const a = childSlot(context, part, input.x1);
    const b = childSlot(context, part, input.x2);
    const count = window === null ? 1 : window.last - window.first + 1;
    const first = Math.min(a, b) - (window?.first ?? 0);
    const last = Math.max(a, b) - (window?.first ?? 0);
    return {
      from: (first / count) * 100,
      to: ((last + 1) / count) * 100,
      axis: "slot",
      value:
        a === -1 || b === -1
          ? { text: "", spoken: "" }
          : slotRangeLabel(context, Math.min(a, b), Math.max(a, b), input.format),
      values: [],
    };
  }
  const low = Math.min(input.y1, input.y2);
  const high = Math.max(input.y1, input.y2);
  return {
    from: valueTop(layout.domain, high),
    to: valueTop(layout.domain, low),
    axis: "value",
    value: rangeText(context.locale, low, high, valueFormat(context, layout.keys, input.format)),
    values: [low, high],
  };
}
