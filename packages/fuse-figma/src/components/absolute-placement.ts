/**
 * Where an absolute part sits against its containing block, read once for frames and instances
 * alike into the one placement the spec holds (`EdgePlacementSpec`). An absolute box's offsets
 * measure from its containing block's padding edge (CSS 2.1 §10.3.7, §10.6.4), and Figma places a
 * layer from its parent's outer edge, so each distance is the offset and the parent's border on that
 * side. The parent is the containing block where it is positioned, or where the definition names the
 * positioned element around it with its border box. A static parent with no border also places the
 * part where the capture measured its border box as the padding box of a containing block above it
 * (`parentSpansBlock`), as Sheet's column spans the popup that places its corner close. There the
 * parent's outer edge is the block's padding edge, so each distance is the offset alone.
 *
 * On each axis the part sits one of five ways, each kept by its Figma constraint as the parent
 * resizes:
 *
 * - its start offset set and its end `auto`, at a length of its own that is one length in every
 *   mode: `start`, which MIN keeps;
 * - its end offset set and its start `auto`, at such a length: `end`, which MAX keeps;
 * - both offsets set at an `auto` length, which CSS stretches between them, or one offset set at
 *   `100%` of the parent's length, which ends that far past the other edge: `stretch`, which STRETCH
 *   keeps. `inherit` takes the parent's declared length, its whole one only where the parent has no
 *   limit, border or padding on the axis, so elsewhere it is a length of the part's own;
 * - a zero start offset at a share of the parent's length, in a parent with no border or padding on
 *   the axis whose length the room knows, so both ends stay shares of the parent's outer length:
 *   `scale`, which SCALE keeps, as a meter's fill keeps its share of the bar. A nonzero start, which
 *   CSS keeps fixed where SCALE would move it, leaves a share below the whole unmapped;
 * - for an instance down its parent, its top neither one length below the parent's top nor set,
 *   its centre one offset from the parent's centre in every mode: `centre`, which CENTER keeps (N11).
 *
 * An instance keeps the length its main gives it. Every offset, border and centre offset is one
 * length in every mode, affine in the synced variables with no variable left in it. A `min-*` other
 * than zero or a `max-*` other than `none`, a zero maximum included, on a `stretch` or `scale` axis
 * bounds a length CSS holds and Figma's constraints carry past (CSS 2.1 §10.4), so it leaves the
 * place unmapped, and so do offsets that leave a stretch no length, where CSS draws the box empty
 * (CSS 2.1 §10.3.7). A part that turns, moves by a translate or scales, an offset or length of any
 * other shape, both offsets beside a length of the part's own, and a containing block the parent is
 * not leave the part's place unmapped, an instance's with the reason.
 *
 * An instance at its parent's end across, at a width the capture did not measure one length in every
 * mode (`oneLength`), keeps its place only in a placement wrapper (`placement-wrapper.ts`), as
 * `wrapIfVarying` says, so the plan names the wrapper it needs.
 *
 * A frame that centres itself on a containing block one step above its parent, by `top-1/2 left-1/2`
 * and a -50% translate, is the exception to the translate and the containing block: it takes a
 * `centre` place on both axes from that block. The block plans where its frame lays the parent out,
 * by the alignments and paddings that frame reads (`centringBlock`), and the parent plans the part's
 * offset from that plan (`planCentring`). Every shape that rule cannot prove right leaves the
 * place unmapped with the reason.
 *
 * `box-mapping.ts` plans the place, and every length it sets, before the part maps, so the sizing
 * gives a `stretch` axis the length the parent leaves it and a refused place leaves it none, and
 * `placement.ts` reads it once the part maps.
 */
import { sameNumber } from "./box-paint";
import type { Room } from "./box-room";
import { transformsAboutBorderBox } from "./box-transform";
import { evaluateLength, evaluatePercentage, normalizeCss, splitTopLevel } from "./css-values";
import { border, HORIZONTAL, limits, planAxis, refused, sets, VERTICAL } from "./edge-axis";
import type { Axis, PlacedLayer, PlacementContext, PlannedAxis, Refused } from "./edge-axis";
import { keepsOwnWidth } from "./flex-item-width";
import { fixedLength, strokeRoom } from "./kit-spec";
import type {
  AxisPlacementSpec,
  BoxSpec,
  EdgePlacementSpec,
  InstanceAxisPlacementSpec,
  NumberSpec,
} from "./kit-spec";
import type { LayerStyle } from "./layer-style";
import { MARGINS } from "./margin-box";
import { longhandValue } from "./winning-longhand";

/** The offsets of an absolute box. */
const OFFSETS = ["top", "right", "bottom", "left"] as const;

/** The positions whose box is the containing block of its absolute descendants (CSS 2.1 §10.1). */
const POSITIONED: ReadonlySet<string> = new Set(["relative", "absolute", "fixed", "sticky"]);

/** The properties that move a box from where its offsets put it. */
const MOVES = ["translate", "rotate", "scale", "transform"] as const;

/**
 * Whether a box is the containing block of its absolute descendants: it is positioned (CSS 2.1
 * §10.1), the definition names what positions it, or a transform other than `none` moves it, through
 * `transform` (CSS Transforms 1 §5) or `translate`, `rotate` and `scale` (CSS Transforms 2).
 *
 * @param style - The box's style.
 * @param positionedBy - What positions the box where its classes leave it static, or undefined.
 * @returns True where the box holds its absolute descendants.
 */
export function holdsAbsolutes(style: LayerStyle, positionedBy: string | undefined): boolean {
  return (
    positionedBy !== undefined ||
    POSITIONED.has(normalizeCss(style.resolved("position") ?? "static")) ||
    MOVES.some((property) => !["", "none"].includes(normalizeCss(style.resolved(property) ?? "")))
  );
}

/**
 * An instance placed at its parent's end across, at a width a mode can change, which the build draws
 * in a placement wrapper (`placement-wrapper.ts`): `outer` is the parent's outer width where the room
 * knows it, the width the wrapper stretches to.
 */
export type Wrapped = { readonly outer: number | undefined };

/** A part's place as planned before it maps, or why it has none. */
export type PlacementPlan =
  | {
      readonly kind: "planned";
      readonly horizontal: PlannedAxis;
      readonly vertical: PlannedAxis;
      /** The wrapper an instance's place needs, absent for a part placed by its own constraints. */
      readonly wrapped?: Wrapped;
      /**
       * Set on an instance part a box lifted into its frame from a frame below
       * (`part-preparation.ts`). The box draws the place, or the wrapper around the instance, so the
       * reads feed what the composite draws around the instance, which the instance's diff keeps.
       */
      readonly lifted?: true;
    }
  | Refused;

const NOT_POSITIONED =
  "the absolute part's containing block lies above its parent, which the set does not draw";
const BORDERED_SPAN =
  "the absolute part's containing block lies above its parent, which spans it but draws a border inside the block's padding box";
const MOVED = "a turn, a translate or a scale moves the absolute part off its offsets";
/**
 * Why an absolute part has no place where CSS paints it between in-flow layers whose flow order
 * Figma keeps, as `paint-order.ts` decides.
 */
export const UNPAINTABLE = refused(
  "CSS paints the absolute part over an in-flow layer that a positioned one precedes, which Figma, keeping the flow's order, cannot paint so"
);
/**
 * Why a part a box lifted into its frame from below has no place where another layer of the frame
 * paints after it, as `block-frame.ts` requires.
 */
export const PAINTED_OVER = refused(
  "the capture measured CSS painting the part over everything else in its containing block, and another layer of the block's frame paints after it"
);
const UNWRAPPED = refused(
  "a mode can change the absolute instance's length at its parent's bottom, at a centre, or across beside a place other than the top, and only a wrapper for an instance at its parent's right and top is known to keep such a place (PG16)"
);
/**
 * Whether a box draws no border on any side, so a static parent the capture measured as spanning its
 * child's containing block (`parentSpansBlock`) has its outer edge on the block's padding edge, and
 * places the child by its offsets alone.
 *
 * @param parent - The parent's style.
 * @returns True where every border width is zero.
 */
export function bordersNothing(parent: LayerStyle): boolean {
  return [HORIZONTAL, VERTICAL].every((axis) =>
    [axis.startBorder, axis.endBorder].every((side) => border(parent, side) === 0)
  );
}

/**
 * Plan where an absolute part sits against its parent, reading nothing.
 *
 * @param style - The part's style.
 * @param layer - Whether the part draws as a frame or an instance.
 * @param context - The parent and its flow.
 * @returns The place on each axis, the reason the part has none, or undefined for a part that is
 *   not absolute.
 */
export function planPlacement(
  style: LayerStyle,
  layer: PlacedLayer,
  context: PlacementContext
): PlacementPlan | undefined {
  if (normalizeCss(style.resolved("position") ?? "") !== "absolute") {
    return undefined;
  }
  const positioned =
    POSITIONED.has(normalizeCss(context.parent.resolved("position") ?? "static")) ||
    context.positionedBy !== undefined;
  if (!positioned && !context.parentSpansBlock) {
    return refused(NOT_POSITIONED);
  }
  // `planAxis` adds the parent's border to each offset, which holds only where the parent is the
  // block. A parent that spans the block has its outer edge on the block's padding edge, so it must
  // draw no border.
  if (!positioned && !bordersNothing(context.parent)) {
    return refused(BORDERED_SPAN);
  }
  if (MOVES.some((property) => !["", "none"].includes(normalizeCss(style.resolved(property) ?? "")))) {
    return refused(MOVED);
  }
  const horizontal = planAxis(style, layer, HORIZONTAL, context);
  const vertical = planAxis(style, layer, VERTICAL, context);
  if (horizontal.kind === "refused") {
    return horizontal;
  }
  if (vertical.kind === "refused") {
    return vertical;
  }
  const planned = { kind: "planned", horizontal, vertical } as const;
  return layer === "instance" ? wrapIfVarying(planned, context) : planned;
}

/**
 * The place of an instance whose length a mode can change on an axis where it sits at its parent's
 * end or centre. Figma's MAX and CENTER keep the place as the parent resizes, but in an instance of
 * the outer component a mode that changes the part's own length keeps its `x`, so its end inset
 * drifts by the change (PG14, PG14b), where CSS keeps the declared offset (CSS 2.1 §10.3.7). A wrapper
 * that stretches across the parent and pads the offset keeps it (PG16). An axis the capture measured
 * one length in every mode (`oneLength`) needs none. The wrapper draws only the shape PG16 measured,
 * the part at its parent's end across and its start down, so any other shape a mode can resize leaves
 * the place unmapped.
 */
function wrapIfVarying(
  plan: { readonly kind: "planned"; readonly horizontal: PlannedAxis; readonly vertical: PlannedAxis },
  context: PlacementContext
): PlacementPlan {
  const varies = (axis: Axis) => plan[axis.name].at.kind !== "start" && !context.oneLength.has(axis.name);
  if (!varies(HORIZONTAL) && !varies(VERTICAL)) {
    return plan;
  }
  if (varies(VERTICAL) || plan.horizontal.at.kind !== "end" || plan.vertical.at.kind !== "start") {
    return UNWRAPPED;
  }
  const paddingBox = context.paddingBox.horizontal;
  const startBorder = border(context.parent, HORIZONTAL.startBorder);
  const endBorder = border(context.parent, HORIZONTAL.endBorder);
  const outer =
    paddingBox === undefined || startBorder === undefined || endBorder === undefined
      ? undefined
      : paddingBox + startBorder + endBorder;
  return { ...plan, wrapped: { outer } };
}

/** How the coverage table names the length a stretch sets. */
export const STRETCHED_LENGTH =
  "the layer spans its parent between its distances to the parent's edges, which STRETCH keeps as the parent resizes";

/**
 * The room an absolute part has where its plan stretches it along an axis: there the length is the
 * placement's, the parent's padding box less the part's offsets where the room knows the parent's
 * padding box, which the sizing then draws as a literal, and a length the placement leaves where it
 * does not. A length of the part's own that the room resolves reads as the sizing reads any other.
 *
 * @param room - The room an absolute part has, as `absoluteRoom` in `box-room.ts` reads it.
 * @param style - The part's style.
 * @param plan - The part's place, or undefined for a part placed some other way.
 * @returns The room.
 */
export function placedRoom(room: Room, style: LayerStyle, plan: PlacementPlan | undefined): Room {
  if (plan?.kind !== "planned") {
    return room;
  }
  const along = (name: "horizontal" | "vertical") => {
    const { at, length } = plan[name];
    // A length of the part's own the room resolves, as a meter's fill's `100%` of its bar, reads as
    // the sizing reads it, and only an `auto` between two offsets or an unknown parent is the place's.
    const resolved =
      sets(style, (name === "horizontal" ? HORIZONTAL : VERTICAL).length) &&
      room[name].percent.kind === "length";
    if (at.kind !== "stretch" || resolved) {
      return room[name];
    }
    return { ...room[name], placed: { detail: STRETCHED_LENGTH, length } };
  };
  return { ...room, horizontal: along("horizontal"), vertical: along("vertical") };
}

/**
 * How the coverage table names the padding of a placement wrapper (`placement-wrapper.ts`) that keeps
 * an instance this many pixels from its parent's right or top edge.
 */
function wrapperPadding(length: number, edge: "right" | "top"): string {
  return `${String(length)}px of the placement wrapper's ${edge} padding, from its parent's ${edge} edge`;
}

/** How the coverage table names the distance one offset keeps. */
function distance(at: AxisPlacementSpec, side: "start" | "end", edge: string): string {
  switch (at.kind) {
    case "start":
      return `${String(at.start)}px from its parent's ${edge} edge, with the parent's border, which MIN keeps`;
    case "end":
      return `${String(at.end)}px from its parent's ${edge} edge, with the parent's border, which MAX keeps`;
    case "stretch":
      return `${String(side === "start" ? at.start : at.end)}px from its parent's ${edge} edge, with the parent's border, which STRETCH keeps`;
    case "scale":
      return `${String(at.start)}px from its parent's ${edge} edge, a share of its length that SCALE keeps`;
    case "centre":
      return `its centre ${String(at.offset)}px from its parent's centre in every mode, which CENTER keeps (N11)`;
  }
}

/** What {@link readPlacement} made of a part: its place, or the reason it has none. */
export type PlacementRead =
  | { readonly kind: "placed"; readonly placement: EdgePlacementSpec; readonly wrapped?: Wrapped }
  | { readonly kind: "refused"; readonly why: string };

/**
 * Read a part's place as {@link planPlacement} planned it: its `position` and each offset it sets land
 * as literals. A refused plan has no place, and the caller leaves its rows to the reader of what
 * remains. The plan decides every length the place needs, so the read takes no mapped layer.
 *
 * @param style - The part's style.
 * @param plan - The part's place.
 * @returns The place the layer holds, or the reason it has none.
 */
export function readPlacement(style: LayerStyle, plan: PlacementPlan): PlacementRead {
  if (plan.kind === "refused") {
    return plan;
  }
  const { horizontal, vertical } = plan;
  const notes = new Map<string, string>(
    plan.wrapped === undefined
      ? [
          ["position", "an absolute layer placed by its distances to its parent's edges"],
          ["left", distance(horizontal.at, "start", "left")],
          ["right", distance(horizontal.at, "end", "right")],
          ["top", distance(vertical.at, "start", "top")],
          ["bottom", distance(vertical.at, "end", "bottom")],
        ]
      : [
          ["position", "an absolute placement wrapper that stretches across its parent from its top edge"],
          ...(horizontal.at.kind === "end"
            ? [["right", wrapperPadding(horizontal.at.end, "right")] as const]
            : []),
          ...(vertical.at.kind === "start"
            ? [["top", wrapperPadding(vertical.at.start, "top")] as const]
            : []),
        ]
  );
  const feed = style.feed(plan.lifted === true ? "around" : "placement");
  for (const property of ["position", ...OFFSETS.filter((offset) => sets(style, offset))]) {
    const detail = notes.get(property) ?? "";
    style.read(
      property,
      (value) => value,
      () => ({ outcome: "literal", detail }),
      feed
    );
  }
  const placement: EdgePlacementSpec = {
    kind: "edges",
    within: "parent",
    horizontal: plan.horizontal.at,
    vertical: plan.vertical.at,
  };
  return plan.wrapped === undefined
    ? { kind: "placed", placement }
    : { kind: "placed", placement, wrapped: plan.wrapped };
}

/**
 * Leave an absolute part's `position` and offsets unmapped, with the reason it has no place.
 *
 * @param style - The part's style.
 * @param why - Why the part has no place.
 */
export function leaveUnplaced(style: LayerStyle, why: string): void {
  for (const property of ["position", ...OFFSETS.filter((offset) => sets(style, offset))]) {
    style.mark(property, "unmapped", why, []);
  }
}

/**
 * Narrow a place to one an instance takes, which keeps its main's length on each axis.
 *
 * @param placement - The place {@link readPlacement} read for an instance part.
 * @returns The place, or undefined where an axis would set the instance's length.
 */
export function instancePlacement(
  placement: EdgePlacementSpec | undefined
): EdgePlacementSpec<InstanceAxisPlacementSpec> | undefined {
  const own = (at: AxisPlacementSpec): at is InstanceAxisPlacementSpec =>
    at.kind === "start" || at.kind === "end" || at.kind === "centre";
  if (placement === undefined) {
    return undefined;
  }
  const { horizontal, vertical } = placement;
  return own(horizontal) && own(vertical) ? { ...placement, horizontal, vertical } : undefined;
}

/**
 * A box's `translate` as shares of its own size, as `-translate-x-1/2` moves it back by half its
 * width: one per axis it names, each undefined where it is no percentage.
 *
 * @param style - The box's style.
 * @returns The shares across, then down.
 */
export function translateShares(style: LayerStyle): readonly (number | undefined)[] {
  return splitTopLevel(normalizeCss(style.resolved("translate") ?? ""), " ").map(evaluatePercentage);
}

/**
 * Whether a box sets the offsets of the centring pattern, `absolute top-1/2 left-1/2 -translate-x-1/2
 * -translate-y-1/2`: offsets that put its corner on its containing block's padding box centre and a
 * -50% translate that moves it back by half its size (CSS 2.1 §10.3.7, §10.6.4). It says nothing of
 * where the box lands, which an end inset, a margin or a motion path can still move.
 *
 * @param style - The box's style.
 * @returns True where the box sets those offsets and that translate.
 */
export function setsCentringOffsets(style: LayerStyle): boolean {
  const translate = translateShares(style);
  return (
    normalizeCss(style.raw("position") ?? "") === "absolute" &&
    ["top", "left"].every((property) => evaluatePercentage(style.resolved(property) ?? "") === 0.5) &&
    translate.length === 2 &&
    translate.every((share) => share === -0.5)
  );
}

/**
 * The facts of a frame that a part centred on it reads: its direction, alignments, sizing, stroke
 * and paddings, the ones its frame lays its layer out by (`centringBlock`).
 */
export type BlockFrame = Pick<
  BoxSpec,
  | "direction"
  | "primaryAlign"
  | "counterAlign"
  | "sizing"
  | "stroke"
  | "paddingTop"
  | "paddingRight"
  | "paddingBottom"
  | "paddingLeft"
>;

/** Where a containing block's auto layout puts its one layer along one axis, and its centre. */
type BlockAxis = {
  /** The block's outer length. */
  readonly length: number;
  /** The room before the layer: the block's padding and its stroke's room. */
  readonly before: number;
  /** The room after the layer. */
  readonly after: number;
  /** How the block aligns the layer along the axis. */
  readonly align: "MIN" | "CENTER" | "MAX";
  /** The centre of the block's padding box, from its outer start edge, inside its border. */
  readonly centre: number;
};

/**
 * A containing block that lays out a part's parent as its one drawn layer, where a part that centres
 * itself on the block takes its offset from (`planCentring`). The block's frame lays the parent out
 * by the alignments and paddings the plan reads, so the parent sits where the plan puts it.
 */
export type CentringBlock = {
  readonly kind: "block";
  /** How many elements lie above the block's element in the capture. */
  readonly depth: number;
  readonly horizontal: BlockAxis;
  readonly vertical: BlockAxis;
};

/** A layer a block draws, as {@link centringBlock} reads it. */
export type BlockLayer = {
  readonly style: LayerStyle;
  /** What positions the layer's box where its classes leave it static, or undefined. */
  readonly positionedBy: string | undefined;
  /** Whether the layer is a frame part of the block's own element tree, no pseudo-element. */
  readonly framePart: boolean;
};

/** A box that may be the containing block a part centres itself on, as {@link centringBlock} reads it. */
export type BlockFacts = {
  readonly style: LayerStyle;
  /** What positions the box where its classes leave it static, or undefined. */
  readonly positionedBy: string | undefined;
  /** How many elements lie above the box's element in the capture, undefined for none. */
  readonly depth: number | undefined;
  /**
   * Whether the box is a root, which the kit draws at the lengths its CSS declares, or a part, which
   * a flex row around it can shrink or grow past them.
   */
  readonly drawnAs: "root" | "part";
  /** Whether the box lays its layers out by flexbox. */
  readonly flex: boolean;
  readonly frame: BlockFrame;
  /** The box's CSS border width on each side, which its padding box lies inside. */
  readonly borders: Readonly<Record<"top" | "right" | "bottom" | "left", number | undefined>>;
  /** How many layers sit in the box's flow: its parts, icons and label. */
  readonly inFlow: number;
  /** How many icons the box places out of its flow. */
  readonly placedIcons: number;
  /** Every part the box draws, in flow or not. */
  readonly drawn: readonly BlockLayer[];
  /**
   * Whether the part that centres itself on the box is the only child of the box's layer: that
   * layer's element holds no other element, and its frame no label, icon, pseudo-element or other part.
   */
  readonly centredAlone: boolean;
};

const NO_BLOCK = refused(
  "the absolute part centres on a containing block above its parent, and the kit places such a part only where that block is a positioned flex row, a border box at fixed literal lengths, paddings and borders, whose one drawn layer is the parent, static and untransformed, at the start, centre or end of each axis"
);
const PART_BLOCK = refused(
  "the absolute part centres on a containing block above its parent, and that block is a part, or a root without `flex: none` or `shrink-0`, which a flex row around it can shrink or grow past the lengths the kit draws it at"
);
const NOT_ONLY_CHILD = refused(
  "the absolute part centres on a containing block above its parent, and the kit places such a part only as its parent's only child, since CSS paints a sibling that holds a stacking context of its own in tree order, over the part where it follows it"
);
const NOT_CHILD = refused(
  "the absolute part centres on a containing block above its parent, and the part's element is not a child of its parent's element, or that element not a child of the block's, so a box between them that the kit does not draw can move it"
);
const UNSIZED_PARENT = refused(
  "the absolute part centres on a containing block above its parent, and the parent's frame is not a border box at fixed literal lengths with no margin, which the part's offset from its centre reads"
);
const LIMITED = refused(
  "the absolute part centres on a containing block above its parent, and the kit places such a part only where the block, the parent and the part set no `min-*` or `max-*`, which can change a length the offset reads in some mode"
);
const CLIPPED = refused(
  "the absolute part centres on a containing block above its parent, whose frame clips where its `overflow` clips: CSS paints the part past the parent, where the frame would cut it"
);
const SHADOWED = refused(
  "the absolute part centres on a containing block above its parent, and this placement rule takes only a parent that casts no shadow"
);
const PARENT_HOLDS = refused(
  "the absolute part's parent may be its containing block through a declaration other than `position`, as a filter, a perspective, `will-change` or containment make it, which the kit does not place a centred part against"
);
const OWN_MOVE = refused(
  "the absolute part centres itself by its offsets and a -50% translate, and a margin, a turn, a scale or a translate that takes another box than its border box moves it off that centre"
);
const END_INSET = refused(
  "the absolute part centres itself by its `top` and `left`, and this placement rule takes no part that sets a `right` or `bottom` beside them, as a `right` that wins over `left` in a right-to-left block"
);
const MOTION = refused(
  "the absolute part centres itself by its offsets, and an `offset-path` moves it along a path from there"
);
const VARYING_PART = refused(
  "the absolute part centres on a containing block above its parent, and it is not at a literal width and height that the capture measured one length in every mode, where an instance keeps the origin its main's length gives the layer"
);
const PADS_ONE_SIDE = refused(
  "the absolute part centres itself on its parent, which pads one side more than the other on an axis: CSS centres the part on the parent's padding box, where Figma's auto layout centres it in the content box"
);

/**
 * The declarations other than a position or a transform that make a box the containing block of its
 * absolute descendants, each with the values that do not: a filter or a backdrop filter (Filter
 * Effects 1 §5, Filter Effects 2 §3), a perspective (CSS Transforms 2 §6.1), a `will-change` that names
 * any of those (CSS Will Change 1 §2), paint or layout containment, directly or through
 * `container-type` or `content-visibility` (CSS Containment 2 §3.2, §4), a 3D transform style (CSS
 * Transforms 2 §6.1) and an offset path (Motion Path 1 §2).
 */
const HOLDS_WHERE_SET: ReadonlyMap<string, ReadonlySet<string>> = new Map([
  ["filter", new Set(["none"])],
  ["backdrop-filter", new Set(["none"])],
  ["-webkit-backdrop-filter", new Set(["none"])],
  ["perspective", new Set(["none"])],
  ["will-change", new Set(["auto"])],
  ["contain", new Set(["none", "size", "inline-size", "style"])],
  ["container-type", new Set(["normal"])],
  ["content-visibility", new Set(["visible"])],
  ["transform-style", new Set(["flat"])],
  ["offset-path", new Set(["none"])],
]);

/** The properties that move or turn a box past the -50% translate that centres it. */
const BEYOND_TRANSLATE = ["transform", "rotate", "scale"] as const;

/** A literal number, or undefined for a bound one. */
const literalOf = (value: NumberSpec | undefined): number | undefined =>
  value?.kind === "literal" ? value.value : undefined;

/** A fixed literal length, or undefined for any other size. */
function literalOfSize(size: BoxSpec["sizing"]["horizontal"]): number | undefined {
  return literalOf(fixedLength(size));
}

/** Whether a box sets a `min-*` or `max-*` on either axis that can change a length. */
function limitsAny(style: LayerStyle): boolean {
  return [HORIZONTAL, VERTICAL].some(
    (axis) => limits(style, axis.min, "minimum") || limits(style, axis.max, "maximum")
  );
}

/** Whether a box sets a margin other than zero on any side. */
function hasMargin(style: LayerStyle): boolean {
  return MARGINS.some((property) => evaluateLength(style.resolved(property) ?? "0px") !== 0);
}

/** Whether a box sets a value other than `none` on any of the properties. */
function setsAny(style: LayerStyle, properties: readonly string[]): boolean {
  return properties.some((property) => !["", "none"].includes(normalizeCss(style.resolved(property) ?? "")));
}

/**
 * Where a frame's auto layout puts its one layer on one axis, where every length it reads is a
 * literal, its stroke draws its border, and it aligns that layer at the start, centre or end.
 */
function blockAxis(
  frame: BlockFrame,
  borders: BlockFacts["borders"],
  axis: "horizontal" | "vertical"
): BlockAxis | undefined {
  const [startSide, endSide] =
    axis === "horizontal" ? (["left", "right"] as const) : (["top", "bottom"] as const);
  const length = literalOfSize(frame.sizing[axis]);
  const startPadding = literalOf(frame[axis === "horizontal" ? "paddingLeft" : "paddingTop"]);
  const endPadding = literalOf(frame[axis === "horizontal" ? "paddingRight" : "paddingBottom"]);
  const startStroke = literalOf(strokeRoom(frame.stroke, startSide));
  const endStroke = literalOf(strokeRoom(frame.stroke, endSide));
  const align =
    (frame.direction === "HORIZONTAL") === (axis === "horizontal") ? frame.primaryAlign : frame.counterAlign;
  if (
    length === undefined ||
    startPadding === undefined ||
    endPadding === undefined ||
    startStroke === undefined ||
    endStroke === undefined ||
    // The stroke draws the border, so Figma's layout leaves the room CSS's border box does.
    startStroke !== borders[startSide] ||
    endStroke !== borders[endSide] ||
    (align !== "MIN" && align !== "CENTER" && align !== "MAX")
  ) {
    return undefined;
  }
  return {
    length,
    before: startPadding + startStroke,
    after: endPadding + endStroke,
    align,
    centre: (startStroke + length - endStroke) / 2,
  };
}

/**
 * Plan a box as the containing block a part below it centres itself on, before its parts map. The
 * plan holds only where Figma's auto layout provably puts the box's one layer, the part's parent,
 * where the plan reads: a positioned flex row and a root, a border box at fixed literal lengths,
 * paddings and borders drawn by its stroke, at the start, centre or end of each axis, with no
 * `min-*` or `max-*`, whose one drawn layer is a frame part, static and untransformed, with no
 * margin, that holds the centred part as its only child.
 *
 * The frame then lays its layer out by the alignments and paddings the plan reads
 * ({@link BlockFacts.frame}). Each rule that moves them in `box-mapping.ts` needs a label, an
 * icon, a second layer, a column, a layer that is not fixed, a translate, `space-between`, or a root
 * in a flex row, which the plan or `planCentring` refuses.
 *
 * @param block - The box's facts.
 * @returns The plan, or why the box has none.
 */
export function centringBlock(block: BlockFacts): CentringBlock | Refused {
  const { style, frame } = block;
  const [lone, ...others] = block.drawn;
  if (
    !holdsAbsolutes(style, block.positionedBy) ||
    !block.flex ||
    frame.direction !== "HORIZONTAL" ||
    (longhandValue(style, "flex-direction") ?? "row") !== "row" ||
    normalizeCss(style.resolved("box-sizing") ?? "") === "content-box" ||
    block.depth === undefined ||
    block.inFlow !== 1 ||
    block.placedIcons > 0 ||
    lone === undefined ||
    others.length > 0 ||
    !lone.framePart ||
    holdsAbsolutes(lone.style, lone.positionedBy)
  ) {
    return NO_BLOCK;
  }
  // An instance's inner root also maps as a root, and its holder's flex row can resize it.
  if (block.drawnAs === "part" || !keepsOwnWidth(style)) {
    return PART_BLOCK;
  }
  if (!block.centredAlone) {
    return NOT_ONLY_CHILD;
  }
  if (hasMargin(lone.style)) {
    return UNSIZED_PARENT;
  }
  if (limitsAny(style)) {
    return LIMITED;
  }
  const horizontal = blockAxis(frame, block.borders, "horizontal");
  const vertical = blockAxis(frame, block.borders, "vertical");
  return horizontal === undefined || vertical === undefined
    ? NO_BLOCK
    : { kind: "block", depth: block.depth, horizontal, vertical };
}

/** A `centre` place on both axes, as a part centred on a block above its parent takes. */
export type CentredPlacement = EdgePlacementSpec<Extract<AxisPlacementSpec, { readonly kind: "centre" }>>;

/** A part that may centre itself on its containing block, as {@link planCentring} reads it. */
export type CentringPart = {
  readonly style: LayerStyle;
  /** How many elements lie above the part's element in the capture, undefined for none. */
  readonly depth: number | undefined;
  /** The axes along which the capture measured the part one length in every mode (`oneLength`). */
  readonly oneLength: ReadonlySet<"horizontal" | "vertical">;
};

/** The part's parent, as {@link planCentring} reads it. */
export type CentringParent = {
  readonly style: LayerStyle;
  /** What positions the parent's box where its classes leave it static, or undefined. */
  readonly positionedBy: string | undefined;
  /** How many elements lie above the parent's element in the capture, undefined for none. */
  readonly depth: number | undefined;
  readonly sizing: BoxSpec["sizing"];
  /** Whether the parent's frame clips its layers. */
  readonly clips: boolean;
  /** The parent's padding on each side as its frame reads it, undefined where it reads none. */
  readonly paddings: Readonly<Record<"top" | "right" | "bottom" | "left", NumberSpec | undefined>>;
};

/**
 * A frame part's place where it sets the centring offsets ({@link setsCentringOffsets}): by its
 * centre in its parent's frame, or why it has none. `placement.ts` reads it through
 * {@link readCentred}.
 */
export type CentredPlan = {
  readonly kind: "centred";
  readonly place: CentredPlacement | Refused;
};

/**
 * Plan the place of a part that sets the centring offsets, before it maps.
 *
 * Where its parent is its containing block, its parent's auto layout centres it as its one layer, as
 * `readPosition` in `placement.ts` reads it, except where the parent's frame pads one side of an axis
 * more than the other, comparing the lengths it reads: CSS centres the part on the parent's padding
 * box, and Figma's auto layout in its content box.
 *
 * Where its containing block is the frame one step above its parent, as Radio's `relative` root holds
 * its static indicator around the dot, CSS puts the part's centre on the block's padding box centre
 * (CSS 2.1 §10.3.7, §10.6.4) wherever the parent sits in the block. Figma places a layer against its
 * parent only, so the part takes a `centre` place on both axes in its parent's frame, at the offset
 * from the parent's centre to the block's padding box centre, where the block's auto layout puts the
 * parent as the block planned it ({@link centringBlock}). CENTER keeps the place as the parent
 * resizes. The place also needs:
 *
 * - the part's element a child of the parent's, and the parent's a child of the block's, so no box
 *   between them that the kit does not draw moves either;
 * - a part with no `right` or `bottom` beside its centring offsets, no motion path, no margin and no
 *   transform past the centring translate, which takes its border box;
 * - a part at a literal width and height that the capture measured one length in every mode, since
 *   an instance keeps the origin its main's length gives the layer, and a part and a parent with no
 *   `min-*` or `max-*`;
 * - a parent drawn as a border box at fixed literal lengths, whose frame clips nothing, since CSS
 *   paints the part past it, and casts no shadow, and that is no containing block itself through a
 *   filter, a perspective, `will-change`, containment, a 3D transform style or an offset path.
 *
 * @param part - The part.
 * @param parent - The part's parent.
 * @param block - The plan of the frame above the parent where it planned one for this parent, or why
 *   it did not; undefined where it holds the parent beside other layers or is no frame.
 * @returns The part's place in its parent, or why it has none; undefined where the part does not set
 *   the centring offsets or its parent centres it by its auto layout.
 */
export function planCentring(
  part: CentringPart,
  parent: CentringParent,
  block: CentringBlock | Refused | undefined
): CentredPlacement | Refused | undefined {
  const { style } = part;
  if (!setsCentringOffsets(style)) {
    return undefined;
  }
  if (holdsAbsolutes(parent.style, parent.positionedBy)) {
    const { top, right, bottom, left } = parent.paddings;
    return sameNumber(left, right) && sameNumber(top, bottom) ? undefined : PADS_ONE_SIDE;
  }
  if (part.depth === undefined || parent.depth === undefined || part.depth !== parent.depth + 1) {
    return NOT_CHILD;
  }
  if (sets(style, "right") || sets(style, "bottom")) {
    return END_INSET;
  }
  if (setsAny(style, ["offset-path"])) {
    return MOTION;
  }
  if (!transformsAboutBorderBox(style) || setsAny(style, BEYOND_TRANSLATE) || hasMargin(style)) {
    return OWN_MOVE;
  }
  if (
    !part.oneLength.has("horizontal") ||
    !part.oneLength.has("vertical") ||
    // The kit draws the part at the literal lengths it declares, which its main gives every instance.
    [HORIZONTAL, VERTICAL].some((axis) => evaluateLength(style.resolved(axis.length) ?? "") === undefined)
  ) {
    return VARYING_PART;
  }
  if (limitsAny(style)) {
    return LIMITED;
  }
  if (block === undefined) {
    return NO_BLOCK;
  }
  if (block.kind === "refused") {
    return block;
  }
  if (parent.depth !== block.depth + 1) {
    return NOT_CHILD;
  }
  if (parent.clips) {
    return CLIPPED;
  }
  if (setsAny(parent.style, ["box-shadow"])) {
    return SHADOWED;
  }
  const holds = [...HOLDS_WHERE_SET].some(([property, idle]) => {
    const value = normalizeCss(parent.style.resolved(property) ?? "");
    return value !== "" && !idle.has(value);
  });
  if (holds) {
    return PARENT_HOLDS;
  }
  const own = {
    horizontal: literalOfSize(parent.sizing.horizontal),
    vertical: literalOfSize(parent.sizing.vertical),
  };
  if (
    own.horizontal === undefined ||
    own.vertical === undefined ||
    normalizeCss(parent.style.resolved("box-sizing") ?? "") === "content-box"
  ) {
    return UNSIZED_PARENT;
  }
  if (limitsAny(parent.style)) {
    return LIMITED;
  }
  const along = (axis: "horizontal" | "vertical", length: number) => {
    const { length: outer, before, after, align, centre } = block[axis];
    const start =
      align === "MIN"
        ? before
        : align === "CENTER"
          ? before + (outer - before - after - length) / 2
          : outer - after - length;
    return { kind: "centre", offset: centre - (start + length / 2) } as const;
  };
  return {
    kind: "edges",
    within: "parent",
    horizontal: along("horizontal", own.horizontal),
    vertical: along("vertical", own.vertical),
  };
}

/**
 * Read the place {@link planCentring} planned for a part: its `position`, offsets and translate land
 * as literals where it has a place, and stay unmapped with the reason where it has none.
 *
 * @param style - The part's style.
 * @param place - The part's place, or why it has none.
 * @returns The place, or undefined where it has none.
 */
export function readCentred(
  style: LayerStyle,
  place: CentredPlacement | Refused
): CentredPlacement | undefined {
  const properties = ["position", ...OFFSETS.filter((offset) => sets(style, offset)), "translate"];
  if (place.kind === "refused") {
    for (const property of properties) {
      style.mark(property, "unmapped", place.why, []);
    }
    return undefined;
  }
  const offset = ({ offset: value }: { readonly offset: number }, toward: string, away: string) =>
    `${String(Math.abs(value))}px ${value < 0 ? away : toward}`;
  const detail = `centered on its containing block, the frame above its parent: its centre ${offset(place.horizontal, "right", "left")} and ${offset(place.vertical, "down", "up")} from its parent's centre, which CENTER keeps`;
  for (const property of properties) {
    style.read(
      property,
      (value) => value,
      () => ({ outcome: "literal", detail }),
      style.feed("placement")
    );
  }
  return place;
}
