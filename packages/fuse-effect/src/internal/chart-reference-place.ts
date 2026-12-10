// Where a cartesian reference sits, which its part draws at rest and DrawPlot moves: the target
// core computes from the reference's own `y` or `x`, and the loop's two numbers in a measured frame.
// A reference's descriptor carries its subject, not its place, so a data update that moves the
// domain moves the reference in the same placement as the marks.
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as SchemaGetter from "effect/SchemaGetter";

import {
  referenceAreaTarget,
  referenceLineTarget,
} from "@elmeragroup/fuse-core/components/chart/chart-reference";
import type {
  ReferenceAreaInput,
  ReferenceAxis,
  ReferenceContext,
  ReferenceLineInput,
} from "@elmeragroup/fuse-core/components/chart/chart-reference";
import type { FormattedText } from "@elmeragroup/fuse-core/components/chart/format/formatted-text";
import { hairline, slotLine, wholeWidth } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import type { PlotFrame } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import {
  bandAttributes,
  bandDrawn,
  lineAttributes,
  lineDrawn,
  plotCoordinate,
} from "@elmeragroup/fuse-core/dom/chart/chart-reference-draw";

import type { Derived } from "./chart-derive";
import { layoutOf, valueDomainOf } from "./chart-place";

/** A reference's subject as its part received it: a line's `y` or `x`, or a band's two. */
export type ReferenceSubject =
  | { readonly kind: "line"; readonly input: ReferenceLineInput }
  | { readonly kind: "area"; readonly input: ReferenceAreaInput };

/** Where a reference sits and what it prints, in shares of the plot. */
export type ReferenceTarget = {
  readonly kind: "line" | "area";
  readonly axis: ReferenceAxis;
  /** A line's share twice, or a band's near and far shares, in percent and unclipped. */
  readonly shares: readonly [number, number];
  /** A slot line's place in the window, which draws it inside its slot's band. */
  readonly position: number | null;
  readonly value: FormattedText;
  /** The values a value reference marks, which a development build checks against the domain. */
  readonly values: readonly number[];
};

/** A Date as JSON: its time. */
const DateJson = Schema.Struct({ date: Schema.Finite }).pipe(
  Schema.decodeTo(Schema.Date, {
    decode: SchemaGetter.transform(({ date }: { readonly date: number }) => new Date(date)),
    encode: SchemaGetter.transform((date: Date) => ({ date: date.getTime() })),
  })
);
const X = Schema.Union([Schema.String, Schema.Finite, DateJson]);

/** A reference's subject as its descriptor writes it, each Date as its time. */
const SubjectJson = Schema.fromJsonString(
  Schema.Union([
    Schema.Struct({ kind: Schema.Literal("line"), y: Schema.Finite }),
    Schema.Struct({ kind: Schema.Literal("line"), x: X }),
    Schema.Struct({ kind: Schema.Literal("area"), y1: Schema.Finite, y2: Schema.Finite }),
    Schema.Struct({ kind: Schema.Literal("area"), x1: X, x2: X }),
  ])
);

const encodeJson = Schema.encodeSync(SubjectJson);
const decodeJson = Schema.decodeUnknownOption(SubjectJson);

/**
 * A reference's subject as its descriptor writes it, without its format, which only its text reads.
 *
 * @param subject - The subject.
 * @returns Its JSON, with each Date as its time.
 */
export const encodeSubject = (subject: ReferenceSubject): string => {
  if (subject.kind === "line") {
    const { input } = subject;
    return encodeJson(input.y === undefined ? { kind: "line", x: input.x } : { kind: "line", y: input.y });
  }
  const { input } = subject;
  return encodeJson(
    input.y1 === undefined
      ? { kind: "area", x1: input.x1, x2: input.x2 }
      : { kind: "area", y1: input.y1, y2: input.y2 }
  );
};

/**
 * A reference's subject from its descriptor.
 *
 * @param text - The descriptor's JSON.
 * @returns The subject, or null for a descriptor no reference part wrote.
 */
export const decodeSubject = (text: string): ReferenceSubject | null => {
  const decoded = decodeJson(text);
  if (Option.isNone(decoded)) return null;
  const json = decoded.value;
  if (json.kind === "line") return { kind: "line", input: "y" in json ? { y: json.y } : { x: json.x } };
  return { kind: "area", input: "y1" in json ? { y1: json.y1, y2: json.y2 } : { x1: json.x1, x2: json.x2 } };
};

/** What a reference reads from Root, the same object for one derivation. */
const contexts = new WeakMap<Derived, ReferenceContext>();
const contextOf = (derived: Derived): ReferenceContext => {
  const found = contexts.get(derived);
  if (found !== undefined) return found;
  const made = { ...derived.text, xScale: derived.xScale };
  contexts.set(derived, made);
  return made;
};

/**
 * Where a reference sits in its layout and what it prints.
 *
 * @param derived - The chart.
 * @param owner - The layout: `ROOT_OWNER` or a Panel's `panelOwner`.
 * @param part - The part's display name, which an `x-type-mismatch` names.
 * @param subject - The reference's subject.
 * @returns Its target.
 */
export const referenceTarget = (
  derived: Derived,
  owner: string,
  part: string,
  subject: ReferenceSubject
): ReferenceTarget => {
  const layout = { keys: layoutOf(derived, owner)?.keys ?? [], domain: valueDomainOf(derived, owner).domain };
  if (subject.kind === "line") {
    const { at, axis, position, value, values } = referenceLineTarget(
      contextOf(derived),
      layout,
      part,
      subject.input
    );
    return { kind: "line", axis, shares: [at, at], position, value, values };
  }
  const { from, to, axis, value, values } = referenceAreaTarget(
    contextOf(derived),
    layout,
    part,
    subject.input
  );
  return { kind: "area", axis, shares: [from, to], position: null, value, values };
};

/**
 * The loop's two numbers for a reference in a measured frame: a line's coordinate and width, or a
 * band's two edges, each unsnapped. A slot line narrows to its slot's band.
 *
 * @param frame - The layout's frame.
 * @param target - The reference's target.
 * @returns The two numbers.
 */
export const referenceNumbers = (frame: PlotFrame, target: ReferenceTarget): readonly [number, number] => {
  const [near, far] = target.shares;
  if (target.kind === "area")
    return [plotCoordinate(frame, target.axis, near), plotCoordinate(frame, target.axis, far)];
  const { position } = target;
  if (position === null) return [plotCoordinate(frame, target.axis, near), hairline(frame.box)];
  const [start, end] = slotLine(frame, position);
  return [plotCoordinate(frame, target.axis, near), end - start];
};

/**
 * A line's rule at rest, as its writer draws it.
 *
 * @param frame - The layout's frame.
 * @param target - The line's target.
 * @returns The rule's endpoints.
 */
export const restingRule = (frame: PlotFrame, target: ReferenceTarget) => {
  const [coordinate, wide] = referenceNumbers(frame, target);
  const width = wholeWidth(frame.box, wide);
  return lineAttributes(frame, target.axis, lineDrawn(frame, target.axis, coordinate, width).span[0], width);
};

/**
 * A band's rectangle at rest, as its writer draws it.
 *
 * @param frame - The layout's frame.
 * @param target - The band's target.
 * @returns The rectangle.
 */
export const restingBand = (frame: PlotFrame, target: ReferenceTarget) => {
  const [start, end] = referenceNumbers(frame, target);
  return bandAttributes(frame, target.axis, bandDrawn(frame, target.axis, start, end).span);
};
