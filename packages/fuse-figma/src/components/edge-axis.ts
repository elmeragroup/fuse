/**
 * Where an absolute part sits on one axis by its parent's edges, the per-axis solver of
 * `absolute-placement.ts`, whose module comment lists the places an axis takes. Each distance is the
 * part's offset and the parent's border on that side, measured from the parent's outer edge.
 */
import {
  affineLength,
  constantOf,
  evaluatePercentage,
  normalizeCss,
  scaleAffine,
  sumAffine,
} from "./css-values";
import type { AffineLength } from "./css-values";
import type { AxisPlacementSpec } from "./kit-spec";
import type { LayerStyle } from "./layer-style";

/** The properties that place a part on one axis, and its parent's borders and paddings there. */
export type Axis = {
  readonly name: "horizontal" | "vertical";
  readonly start: string;
  readonly end: string;
  readonly length: string;
  readonly min: string;
  readonly max: string;
  readonly startBorder: string;
  readonly endBorder: string;
  readonly startPadding: string;
  readonly endPadding: string;
};

export const HORIZONTAL: Axis = {
  name: "horizontal",
  start: "left",
  end: "right",
  length: "width",
  min: "min-width",
  max: "max-width",
  startBorder: "border-left-width",
  endBorder: "border-right-width",
  startPadding: "padding-left",
  endPadding: "padding-right",
};

export const VERTICAL: Axis = {
  name: "vertical",
  start: "top",
  end: "bottom",
  length: "height",
  min: "min-height",
  max: "max-height",
  startBorder: "border-top-width",
  endBorder: "border-bottom-width",
  startPadding: "padding-top",
  endPadding: "padding-bottom",
};

/** What the place of an absolute part rests on in its parent. */
export type PlacementContext = {
  /** The style of the box that holds the part. */
  readonly parent: LayerStyle;
  /** The positioned element around the box with its border box, where the definition names one. */
  readonly positionedBy: string | undefined;
  /**
   * Whether the capture measured the parent's border box as the padding box of the part's
   * containing block, an element above the parent, in every mode (`parentSpansBlock`).
   */
  readonly parentSpansBlock: boolean;
  /**
   * The axes along which the capture measured the part one length in every mode (`oneLength`),
   * empty where it measured none.
   */
  readonly oneLength: ReadonlySet<"horizontal" | "vertical">;
  /** The styles of the parts in the parent's flow, which a centre offset's parent height reads. */
  readonly flow: readonly LayerStyle[];
  /** How many layers sit in the parent's flow: its parts, icons and label. */
  readonly layers: number;
  /**
   * The parent's padding box on each axis in pixels, where its lengths are literals, as the room an
   * absolute part has says: what the part's percentages take.
   */
  readonly paddingBox: { readonly horizontal: number | undefined; readonly vertical: number | undefined };
};

/** An axis as planned: its place, and the length a stretch leaves the part where the room knows it. */
export type PlannedAxis = {
  readonly kind: "axis";
  readonly at: AxisPlacementSpec;
  /** The stretched length in pixels, where the parent's padding box is a literal. */
  readonly length: number | undefined;
};

/** Why a part has no place. */
export type Refused = { readonly kind: "refused"; readonly why: string };

/** A refusal with its reason. */
export const refused = (why: string): Refused => ({ kind: "refused", why });

const UNPLACED = refused(
  "the absolute part's offsets and lengths place it neither by its parent's edges nor its centre in every mode"
);
const NO_ROOM = refused(
  "the absolute part's offsets leave it no length between its parent's edges, where CSS draws it empty"
);
const BOUNDED = (property: string): Refused =>
  refused(
    `\`${property}\` bounds a length the parent's edges set, which Figma's constraints would carry past the bound as the parent resizes`
  );

/** The kind of layer a part draws as, which decides the places it can take. */
export type PlacedLayer = "frame" | "instance";

/** A property's value as one length in pixels in every mode, or undefined. */
function constant(style: LayerStyle, property: string): number | undefined {
  const value = style.resolved(property);
  const length = value === undefined ? undefined : affineLength(value);
  return length === undefined ? undefined : constantOf(length);
}

/**
 * Whether a box sets an offset or length, one other than `auto`.
 *
 * @param style - The box's style.
 * @param property - The offset or length.
 * @returns True where the box sets it.
 */
export function sets(style: LayerStyle, property: string): boolean {
  return normalizeCss(style.resolved(property) ?? "auto") !== "auto";
}

/**
 * Whether a box sets a `min-*` or `max-*` that can change a length (CSS 2.1 §10.4, §10.7): a minimum
 * other than its initial `auto` or zero, or a maximum other than its initial `none`, zero included.
 *
 * @param style - The box's style.
 * @param property - The `min-*` or `max-*` property.
 * @param kind - Whether the property is a minimum or a maximum.
 * @returns True where the property can change the length.
 */
export function limits(style: LayerStyle, property: string, kind: "minimum" | "maximum"): boolean {
  const value = normalizeCss(style.resolved(property) ?? "");
  return kind === "minimum" ? !["", "auto", "0", "0px"].includes(value) : !["", "none"].includes(value);
}

/**
 * The parent's border on a side: the side's own width, else `border-width`'s, else none.
 *
 * @param parent - The parent's style.
 * @param side - The side's border width property, such as `border-left-width`.
 * @returns The width in pixels, or undefined where it is no one length in every mode.
 */
export function border(parent: LayerStyle, side: string): number | undefined {
  if (parent.has(side)) {
    return constant(parent, side);
  }
  return parent.has("border-width") ? constant(parent, "border-width") : 0;
}

/** A length on one side as an affine length, 0 where the box sets none. */
const lengthOf = (style: LayerStyle, property: string): AffineLength | undefined =>
  affineLength(style.resolved(property) ?? "0px");

/**
 * The height of a parent's border box where its one layer in flow sets it: the parent sets no height
 * or height limit, and the layer sets its own height and no margin down, so the parent is as tall as
 * the layer and its own padding and borders (CSS 2.1 §10.6.3).
 */
function parentHeight(context: PlacementContext): AffineLength | undefined {
  const { parent, flow, layers } = context;
  const [only] = flow;
  const free = ["height", "min-height", "max-height"].every((property) =>
    ["auto", "none", "0px", "0"].includes(normalizeCss(parent.resolved(property) ?? "auto"))
  );
  if (only === undefined || flow.length !== 1 || layers !== 1 || !free) {
    return undefined;
  }
  const margins = ["margin-top", "margin-bottom"].map((property) => lengthOf(only, property));
  if (margins.some((margin) => margin?.constant !== 0 || margin.coefficients.size > 0)) {
    return undefined;
  }
  const parts = [
    lengthOf(parent, "padding-top"),
    lengthOf(parent, "padding-bottom"),
    lengthOf(parent, parent.has("border-top-width") ? "border-top-width" : "border-width"),
    lengthOf(parent, parent.has("border-bottom-width") ? "border-bottom-width" : "border-width"),
    affineLength(only.resolved("height") ?? ""),
  ];
  return parts.every((part) => part !== undefined) ? sumAffine(parts) : undefined;
}

/**
 * The offset of an instance's centre from its parent's centre, down, where it is one length in every
 * mode: the parent's top border, the instance's `top` and half its height, less half the parent's
 * height, with no `bottom` beside it.
 */
function centreOffset(style: LayerStyle, context: PlacementContext): number | undefined {
  const top = affineLength(style.resolved("top") ?? "");
  const height = affineLength(style.resolved("height") ?? "");
  const outer = parentHeight(context);
  const topBorder = lengthOf(
    context.parent,
    context.parent.has("border-top-width") ? "border-top-width" : "border-width"
  );
  if (
    top === undefined ||
    height === undefined ||
    outer === undefined ||
    topBorder === undefined ||
    sets(style, "bottom")
  ) {
    return undefined;
  }
  return constantOf(sumAffine([topBorder, top, scaleAffine(height, 0.5), scaleAffine(outer, -0.5)]));
}

/**
 * Where a part sits on one axis, as the module comment of `absolute-placement.ts` says, or the reason
 * it has no place there.
 *
 * @param style - The part's style.
 * @param layer - Whether the part draws as a frame or an instance.
 * @param axis - The axis.
 * @param context - The parent and its flow.
 * @returns The place on the axis, or why the part has none there.
 */
export function planAxis(
  style: LayerStyle,
  layer: PlacedLayer,
  axis: Axis,
  context: PlacementContext
): PlannedAxis | Refused {
  const { parent } = context;
  const startBorder = border(parent, axis.startBorder);
  const endBorder = border(parent, axis.endBorder);
  const start = sets(style, axis.start) ? constant(style, axis.start) : undefined;
  const end = sets(style, axis.end) ? constant(style, axis.end) : undefined;
  const offsetsRead =
    startBorder !== undefined &&
    endBorder !== undefined &&
    (!sets(style, axis.start) || start !== undefined) &&
    (!sets(style, axis.end) || end !== undefined);
  if (
    layer === "instance" &&
    axis.name === "vertical" &&
    startBorder !== undefined &&
    start === undefined &&
    end === undefined
  ) {
    const offset = centreOffset(style, context);
    if (offset !== undefined) {
      return { kind: "axis", at: { kind: "centre", offset }, length: undefined };
    }
  }
  if (!offsetsRead) {
    return UNPLACED;
  }
  if (layer === "instance") {
    if (start !== undefined && end === undefined) {
      return { kind: "axis", at: { kind: "start", start: startBorder + start }, length: undefined };
    }
    if (end !== undefined && start === undefined) {
      return { kind: "axis", at: { kind: "end", end: endBorder + end }, length: undefined };
    }
    return UNPLACED;
  }
  const length = normalizeCss(style.resolved(axis.length) ?? "auto");
  const share = evaluatePercentage(length);
  const flush =
    startBorder + endBorder === 0 &&
    [axis.startPadding, axis.endPadding].every(
      (property) => !parent.has(property) || constant(parent, property) === 0
    );
  // `inherit` takes the parent's computed length, which is its padding box only where nothing else
  // sizes the parent on the axis: no limit of its own, and no border or padding inside the length.
  const inheritsWhole =
    style.inherits(axis.length) &&
    flush &&
    !limits(parent, axis.min, "minimum") &&
    !limits(parent, axis.max, "maximum");
  const full = share === 1 || inheritsWhole;
  const bound = limits(style, axis.min, "minimum")
    ? axis.min
    : limits(style, axis.max, "maximum")
      ? axis.max
      : undefined;
  const paddingBox = context.paddingBox[axis.name];
  // The parent's outer length, which the distances measure from, where the room knows it.
  const outer = paddingBox === undefined ? undefined : paddingBox + startBorder + endBorder;
  const stretch = (startDistance: number, endDistance: number): PlannedAxis | Refused => {
    if (bound !== undefined) {
      return BOUNDED(bound);
    }
    const spans = outer === undefined ? undefined : outer - startDistance - endDistance;
    return spans !== undefined && spans <= 0
      ? NO_ROOM
      : { kind: "axis", at: { kind: "stretch", start: startDistance, end: endDistance }, length: spans };
  };
  const own =
    length !== "auto" && share === undefined && !style.inherits(axis.length)
      ? constant(style, axis.length)
      : undefined;
  // An inherited length that is not the parent's whole one is the length the parent declares.
  const inherited = style.inherits(axis.length) && !full ? constant(style, axis.length) : undefined;
  const fixed = own ?? inherited;
  if (start !== undefined && end !== undefined) {
    return length === "auto" ? stretch(startBorder + start, endBorder + end) : UNPLACED;
  }
  if (start !== undefined) {
    // A share from a zero start in a parent with no border or padding on the axis, whose length the
    // room knows, keeps both of its ends a share of the parent's outer length, which SCALE keeps.
    if (share !== undefined && start === 0 && flush && paddingBox !== undefined) {
      return bound === undefined
        ? { kind: "axis", at: { kind: "scale", start }, length: undefined }
        : BOUNDED(bound);
    }
    if (full) {
      return stretch(startBorder + start, endBorder - start);
    }
    return fixed === undefined
      ? UNPLACED
      : { kind: "axis", at: { kind: "start", start: startBorder + start }, length: undefined };
  }
  if (end !== undefined) {
    if (full) {
      return stretch(startBorder - end, endBorder + end);
    }
    return fixed === undefined
      ? UNPLACED
      : { kind: "axis", at: { kind: "end", end: endBorder + end }, length: undefined };
  }
  return UNPLACED;
}
