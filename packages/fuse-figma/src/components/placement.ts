import { instancePlacement, leaveUnplaced, readPlacement, UNPAINTABLE } from "./absolute-placement";
import type { PlacementPlan } from "./absolute-placement";
import { marginsAcross } from "./box-insets";
/**
 * Where the parts of a box sit, read from the CSS that places them rather than from auto layout:
 * `position` and the centering pattern, an absolute part by its parent's edges, as
 * `absolute-placement.ts` reads it for frames and instances alike, a translate along a row and a
 * `scale`. `box-transform.ts` reads a `rotate`, a transform at rest and an origin. `box-mapping.ts` maps each box,
 * then hands this module the box's layout and the parts it mapped, and gets back the box's primary
 * alignment and the parts' layers, absolute where they sit outside the flow. A part that scales
 * draws as a slot around a dot, which the set's topology decides once for every cell.
 */
import { outOfFlow } from "./box-room";
import type { Room } from "./box-room";
import { KitUnmappable } from "./build-errors";
import { cornerLengths, scaledCorners } from "./corner-spec";
import {
  affineLength,
  describeNumber,
  evaluateLength,
  evaluateLengthOf,
  evaluateNumber,
  evaluatePercentage,
  normalizeCss,
  readNumber,
  sameAffine,
  splitTopLevel,
  sumAffine,
} from "./css-values";
import type { AffineLength, VariableIndex, Viewport } from "./css-values";
import type { GridPlan } from "./grid-layout";
import { AXIS_CONSTRAINT, fixedLength, NO_LIMITS, strokeRoom, ZERO } from "./kit-spec";
import type {
  BoxSpec,
  ChildLayerSpec,
  CounterAlignSpec,
  DirectionSpec,
  FrameLayerSpec,
  InstanceLayerSpec,
  NumberSpec,
  PrimaryAlignSpec,
  SizeSpec,
  StrokeSpec,
} from "./kit-spec";
import type { LayerStyle } from "./layer-style";
import { MARGINS, VERTICAL_MARGINS } from "./margin-box";
import { scaledPaddingBox, scalesWithPart } from "./padding-box-fill";
import { applyPivot } from "./pivot-part";
import type { PivotPlan } from "./pivot-part";
import { wrapPlaced } from "./placement-wrapper";
import type { SubgridLayout } from "./subgrid-row";

/**
 * The side of the frame `end-frame.ts` draws where a row's layers pack: `end` for the layers after
 * a first part's auto end margin, `start` for the layers before a last part's auto start margin.
 */
export type RestSide = "end" | "start";

/** How a box lays out its layers, as the box mapping read it. */
export type Layout = {
  /** Whether the box is a flex box, which lays out its layers along its direction. */
  readonly flex: boolean;
  /**
   * Whether the box is a block box that holds only block-level parts, which CSS stacks down it with
   * no gap, each as wide as the box where it sets no width of its own (CSS 2.1 §9.4.1, §10.3.3).
   */
  readonly blocks: boolean;
  /**
   * The flex box's direction, a row or a column. A `-webkit-box` that clamps its text and a box that
   * stacks blocks are columns, and every other box is horizontal, a grid that draws as a Figma grid
   * included, whose `grid` the box mapping draws as the spec's GRID direction.
   */
  readonly direction: Exclude<DirectionSpec, "GRID">;
  readonly primaryAlign: PrimaryAlignSpec;
  readonly counterAlign: CounterAlignSpec;
  /** Where `justify-content` packs the layers, or `unset` where nothing sets it. */
  readonly justify: PrimaryAlignSpec | "unset";
  /**
   * True where an auto start margin on the row's last layer takes the room after the row's own label,
   * which the label then fills, as `readAutoStart` in `auto-margins.ts` reads it. Absent elsewhere,
   * a real `justify-content: space-between` included.
   */
  readonly labelFills?: true;
  /**
   * For a flex row whose first part's auto end margin takes the room before the parts after it,
   * `end`, which the box mapping draws in a frame that fills the rest of the row and packs them at
   * its end, and for one whose last part's auto start margin takes the room after the parts before
   * it, `start`, drawn in a frame that fills the row before the last part and packs them at its
   * start, as `readRest` in `auto-margins.ts` reads them. Absent elsewhere.
   */
  readonly restAt?: RestSide;
  /**
   * True for a flex column whose one layer sets `auto` margins on all four sides, which centre it on
   * both axes at its own width up to the column's, as `readCentredLone` in `auto-margins.ts` reads it.
   * Absent elsewhere.
   */
  readonly centresLone?: true;
  /**
   * True for a grid that stacks its items in rows of their own, which the box draws as a flex column:
   * one that puts every item in one column, as `placesInOneColumn` in `box-flow.ts` reads it, or a
   * list whose items each span its columns, as `readSubgridFlow` in `subgrid-row.ts` reads it.
   * Absent elsewhere.
   */
  readonly oneColumnGrid?: true;
  /**
   * A list whose items each span its columns, or a subgrid Item in one, as `readSubgridFlow` in
   * `subgrid-row.ts` reads them, which reads their `display` itself. Absent elsewhere.
   */
  readonly subgrid?: SubgridLayout;
  /**
   * True for a table, a row group, a row or a cell whose parts the capture measured tiling it, as
   * `readTableFlow` in `table-layout.ts` reads it. Absent elsewhere.
   */
  readonly table?: true;
  /**
   * The tracks and cells of a grid of two or more columns that draws as a Figma grid, as `planGrid`
   * in `grid-layout.ts` plans it. Absent elsewhere.
   */
  readonly grid?: GridPlan;
  /**
   * True for a flex box of fixed or filling length whose `justify-content: space-between` the flow
   * leaves unread, since whether it spaces anything out depends on the layers it maps. The box mapping
   * reads it once they map, through `readSpaceBetween` in `box-flow.ts`. Absent elsewhere.
   */
  readonly spaceBetweenUnread?: true;
  /**
   * True for a flex row whose `counterAlign` is MIN because it sets no `align-items` and its line
   * starts at its content box's start, as `startsAcross` in `box-flow.ts` reads it. Absent elsewhere.
   */
  readonly startsLine?: true;
};

/** The lengths of a row that place a part along it. The width is undefined where the row hugs it. */
type RowSize = {
  readonly width: NumberSpec | undefined;
  readonly stroke: StrokeSpec | undefined;
  readonly paddingLeft: NumberSpec;
  readonly paddingRight: NumberSpec;
};

/** A part a box holds: its computed style and the layer the mapping drew for it, a frame or an instance. */
export type PlacedPart = {
  readonly style: LayerStyle;
  readonly layer: FrameLayerSpec | InstanceLayerSpec;
  /** The layer that draws the part's border box: the layer itself, or one inside it. */
  readonly border: FrameLayerSpec | InstanceLayerSpec;
};

/** The box that holds the parts, as far as placing them needs to know. */
export type ParentBox = {
  readonly style: LayerStyle;
  readonly layout: Layout;
  /**
   * How many layers sit in the box's flow in the cell: its parts, icons and label, but no part that
   * `position: absolute` takes out of it.
   */
  readonly layers: number;
  readonly size: RowSize;
  /**
   * The positioned element around the box that is its parts' containing block where the box's own
   * classes leave it static, as {@link BoxDefinition.positionedBy} names it, or undefined.
   */
  readonly positionedBy: string | undefined;
};

/**
 * A part's place as planned before it maps: by its parent's edges, as `absolute-placement.ts` plans
 * a frame's or an instance's, or by its centre, as `pivot-part.ts` plans a frame's.
 */
export type PartPlan = PlacementPlan | PivotPlan;

/**
 * A part where its box places it: the part as mapped, the layer that draws it there, absolute where it
 * sits outside the flow, and the layer that draws its border box.
 *
 * @template Part - The part as the box mapped it.
 */
export type PlacedLayer<Part extends PlacedPart> = {
  readonly source: Part;
  readonly layer: FrameLayerSpec | InstanceLayerSpec;
  readonly border: FrameLayerSpec | InstanceLayerSpec;
};

/**
 * Where a box places its parts: its primary alignment, and each part with its placed layer.
 *
 * @template Part - The part as the box mapped it.
 */
export type Placement<Part extends PlacedPart> = {
  readonly primaryAlign: PrimaryAlignSpec;
  /** Each part with the layer that places it, in the order of the parts. */
  readonly placed: readonly PlacedLayer<Part>[];
  /**
   * Whether the box's auto layout centers its one layer, an absolute part that CSS centers on its
   * containing block, in place of that block, as {@link readPosition} draws it.
   */
  readonly centersAbsoluteInParent: boolean;
};

/**
 * Read where each part of a box sits, and the box's primary alignment. A part that centers itself
 * by absolute position, one placed by its parent's edges, a frame placed by its centre, or one
 * moved along a row by a translate, reads here. A translate on the one part of a flex row sets the
 * row's alignment. An instance sits where the flow puts it, so only its `relative` maps, or by its
 * parent's edges or centre, as `absolute-placement.ts` reads it.
 *
 * @template Part - The part as the box mapped it, which each placed layer carries back.
 * @param parent - The box that holds the parts.
 * @param parts - The parts the cell renders in it, as mapped.
 * @param inFlowEnd - The style of the absolute part that draws in flow at the row's end, as
 *   {@link endsInFlow} found it, or undefined.
 * @param plans - The places the box mapping planned for the box's absolute parts, frames and
 *   instances, by each part's style.
 * @returns The box's primary alignment, the translate's where one maps, else the layout's, and the
 *   parts with their placed layers in order.
 */
export function placeParts<Part extends PlacedPart>(
  parent: ParentBox,
  parts: readonly Part[],
  inFlowEnd: LayerStyle | undefined,
  plans: ReadonlyMap<LayerStyle, PartPlan> = new Map()
): Placement<Part> {
  const centering = centersAlone(parent, parts) ? "centers-its-one-layer" : "other";
  let centersAbsoluteInParent = false;
  // A copy of a part's layer with its place draws the part's border box where the layer did, and a
  // placement wrapper holds a copy of the instance that does.
  const placed = parts.map((source): PlacedLayer<Part> => {
    const { style, layer, border } = source;
    const kept = { source, layer, border };
    const copied = (copy: FrameLayerSpec | InstanceLayerSpec) => ({
      source,
      layer: copy,
      border: border === layer ? copy : border,
    });
    if (style === inFlowEnd) {
      style.read(
        "position",
        (value) => value,
        () => ({ outcome: "literal", detail: IN_FLOW_END }),
        style.feed("placement")
      );
      return kept;
    }
    if (layer.kind === "instance") {
      const position = normalizeCss(style.resolved("position") ?? "");
      // A fixed instance's place is `placeFixed`'s to read, and stays unmapped where it reads none.
      if (position === "fixed") {
        return kept;
      }
      const plan = plans.get(style);
      // The box mapping plans an instance by its parent's edges alone.
      if (plan === undefined || plan.kind === "pivot" || plan.kind === "pivot-refused") {
        readPosition(style, "other", undefined);
        return kept;
      }
      const read = readPlacement(style, plan);
      const placement = read.kind === "placed" ? instancePlacement(read.placement) : undefined;
      if (placement === undefined) {
        leaveUnplaced(style, read.kind === "refused" ? read.why : UNSIZED_INSTANCE);
        return kept;
      }
      if (read.kind === "placed" && read.wrapped !== undefined) {
        const wrapper = wrapPlaced(layer, placement, read.wrapped);
        return { source, layer: wrapper.layer, border: border === layer ? wrapper.held : border };
      }
      return copied({ ...layer, placement });
    }
    if (plans.get(style) === UNPAINTABLE) {
      leaveUnplaced(style, UNPAINTABLE.why);
      return kept;
    }
    const plan = plans.get(style);
    // A turned part keeps its turn wherever the flow puts it, so one with no place fails the build.
    if (plan?.kind === "pivot-refused") {
      throw new KitUnmappable({ message: `the turned part ${layer.name} has no place: ${plan.why}` });
    }
    if (plan?.kind === "pivot") {
      const pivoted = applyPivot(style, layer, plan);
      if (pivoted !== undefined) {
        return copied(pivoted);
      }
      if (plan.fallback.unsized === "fails") {
        throw new KitUnmappable({
          message: `the pseudo-element ${layer.name} hangs by its centre, and its layer as mapped holds no fixed size to place that centre by`,
        });
      }
    }
    // A frame placed by its centre that maps with no fixed size takes its place by its parent's edges.
    const edges = plan?.kind === "pivot" ? plan.fallback.edges : plan;
    const read = edges === undefined ? undefined : readPlacement(style, edges);
    if (read?.kind === "placed") {
      return copied({ ...layer, placement: read.placement });
    }
    centersAbsoluteInParent = readPosition(style, centering, anchoredConstraints(layer.children));
    return kept;
  });
  return { primaryAlign: alignAlongRow(parent, parts), placed, centersAbsoluteInParent };
}

/**
 * Whether a box's auto layout centers on both axes the one part it holds outside its flow, with
 * nothing in its flow, so the part is the only layer the auto layout draws.
 */
function centersAlone({ layout, layers }: ParentBox, parts: readonly PlacedPart[]): boolean {
  return (
    layout.primaryAlign === "CENTER" && layout.counterAlign === "CENTER" && layers === 0 && parts.length === 1
  );
}

/** The primary alignment of a box: a translate's on the one layer of a flex row, a part, else the layout's. */
function alignAlongRow(parent: ParentBox, parts: readonly PlacedPart[]): PrimaryAlignSpec {
  const { layout, layers } = parent;
  const flowing = parts.filter((part) => !outOfFlow(part.style));
  const [only] = flowing;
  if (
    only === undefined ||
    flowing.length !== 1 ||
    layers !== 1 ||
    !layout.flex ||
    layout.direction !== "HORIZONTAL"
  ) {
    return layout.primaryAlign;
  }
  const size = {
    width: fixedLength(only.layer.sizing.horizontal),
    height: fixedLength(only.layer.sizing.vertical),
  };
  const moved = readTranslate(only.style, size, {
    contentWidth: contentWidth(parent.style, parent.size),
    justify: layout.justify,
  });
  return moved ?? layout.primaryAlign;
}

/**
 * Read where the root sits. The root has no parent to center it, so `relative` drops and any
 * other position stays unmapped. It sits in no flex line either, so `align-self: auto`, the
 * initial value, drops, and any other alignment, such as `stretch`, stays unmapped. A `flex` that
 * grows or shrinks it along a line drops whatever its value, as Empty's `flex-1` does. Nor does it sit
 * in a line of text, so `vertical-align`, which places an inline box in its line, drops whatever
 * its value, as Avatar's `align-middle` does. A margin lies outside the box and spaces it from its
 * siblings and its parent's edge, and the root sits alone in its component set, so a margin drops,
 * as Field legend's `mb-3` does. A block whose width its container gives it is the exception: its
 * width is the container's less its horizontal margins (CSS 2.1 §10.3.3), which the root's room
 * subtracts where each is the same length in every mode, as {@link marginsAcross} reads them, and
 * which otherwise stay unmapped. For the same reason an absolute or fixed root's offsets, which
 * place it in its containing block, drop with its position, as a menu badge's `absolute right-1`
 * does, and so does a translate, which moves its painting, as a sub row's `-translate-x-px` does. An
 * absolute box with no width shrinks to fit its content (CSS 2.1 §10.3.7), so where the preview width
 * would make the root fill, its position stays unmapped.
 *
 * @param style - The root's style.
 * @param room - What the root's container gives it, whose automatic width says whether the root
 *   takes the preview width.
 * @param variables - The synced variables a margin can read, with the values they hold in each mode.
 * @param layers - The root's layers, as mapped.
 * @param viewport - The viewport the definition declares for a fixed root, or undefined for none.
 */
export function placeRoot(
  style: LayerStyle,
  room: Room,
  variables: VariableIndex,
  layers: readonly ChildLayerSpec[],
  viewport: Viewport | undefined
): void {
  const width = normalizeCss(style.resolved("width") ?? "auto");
  const fixedInViewport = viewport !== undefined && normalizeCss(style.raw("position") ?? "") === "fixed";
  const widthFromContainer = !fixedInViewport && room.horizontal.auto.kind !== "hug" && width === "auto";
  if (outOfFlow(style)) {
    placeAbsoluteRoot(style, widthFromContainer, fixedInViewport);
  } else {
    readPosition(style, "other", anchoredConstraints(layers));
  }
  style.read(
    "translate",
    (value) => value,
    () => ({
      outcome: "dropped",
      detail:
        "the component's root sits alone in its component set, so a translate moves it against nothing the set draws",
    }),
    []
  );
  style.read(
    "align-self",
    (value) => (normalizeCss(value) === "auto" ? value : undefined),
    () => ({
      outcome: "dropped",
      detail: "the component's root sits in no row, and auto asks for no alignment",
    }),
    []
  );
  style.read(
    "vertical-align",
    (value) => value,
    () => ({ outcome: "dropped", detail: "the component's root sits in no line box, so no line aligns it" }),
    []
  );
  style.read(
    "flex",
    (value) => value,
    () => ({
      outcome: "dropped",
      detail: "the component's root sits in no flex line, so nothing grows or shrinks it",
    }),
    []
  );
  const across = widthFromContainer ? marginsAcross(style, variables) : undefined;
  for (const property of MARGINS) {
    if (widthFromContainer && !VERTICAL_MARGINS.has(property)) {
      if (across === undefined) {
        style.mark(
          property,
          "unmapped",
          "the root's width is its container's less this margin, which the build subtracts only where it holds one length in every mode",
          []
        );
      } else {
        style.mark(
          property,
          "literal",
          "the root's width is its container's less this margin, the same length in every mode",
          style.feed("sizing")
        );
      }
      continue;
    }
    style.read(
      property,
      (value) => value,
      () => ({
        outcome: "dropped",
        detail:
          "the component's root sits alone in its component set, so its margin spaces it from nothing the set draws",
      }),
      []
    );
  }
}

/** The offsets that place an absolute box in its containing block. */
const INSETS = ["top", "right", "bottom", "left"] as const;

/** Each axis of an absolute box: its size and the two insets that can set it. */
const INSET_AXES = [
  { size: "width", insets: ["left", "right"] },
  { size: "height", insets: ["top", "bottom"] },
] as const;

/**
 * Read an absolute or fixed root's position, offsets and `z-index`, which drop where they only place
 * the root, as the root sits alone in its component set. A fixed box is an absolute box whose
 * containing block is the viewport or an ancestor that contains its paint (CSS 2.1 §9.6.1), as the
 * Sidebar container is in its demo frame, and `z-index` orders it among the boxes it overlaps
 * (CSS 2.1 §9.9.1). Where the container's width would make the root fill, its
 * position stays unmapped, since an absolute box with no width shrinks to fit its content. Where
 * both insets of an axis are set and the root's size on that axis is automatic, the insets size the
 * root from its containing block (CSS 2.1 §10.3.7, §10.6.4), so they and the position stay unmapped.
 * A fixed root in a declared viewport is the exception: there its opposing insets size it to the
 * viewport less the insets, as `viewportRoom` in `root-room.ts` reads them, so they read as its size.
 *
 * @param style - The root's style.
 * @param widthFromContainer - Whether the root's width is the preview width, which an absolute box
 *   with no width of its own does not take.
 * @param fixedInViewport - Whether the root is fixed in a viewport its definition declares.
 */
function placeAbsoluteRoot(style: LayerStyle, widthFromContainer: boolean, fixedInViewport: boolean): void {
  if (widthFromContainer) {
    style.mark(
      "position",
      "unmapped",
      "an absolute root shrinks to fit its content, where the preview width would make it fill",
      []
    );
    return;
  }
  const given = (property: string): boolean => normalizeCss(style.resolved(property) ?? "auto") !== "auto";
  const insetSized = INSET_AXES.filter(({ size, insets }) => !given(size) && insets.every(given));
  const [sizing] = insetSized;
  const sized = fixedInViewport ? insetSized : [];
  const sizedInsets = new Set<string>(sized.flatMap(({ insets }) => insets));
  if (fixedInViewport) {
    for (const { size, insets } of sized) {
      for (const property of insets) {
        style.read(
          property,
          (value) => value,
          () => ({
            outcome: "literal",
            detail: `with an automatic ${size}, the opposing insets size the fixed root to the viewport its definition declares, less the insets`,
          }),
          style.feed("sizing")
        );
      }
    }
  } else if (sizing !== undefined) {
    for (const property of ["position", ...sizing.insets]) {
      style.mark(
        property,
        "unmapped",
        `with an automatic ${sizing.size}, opposing insets size the absolute root from its containing block, which the set does not draw`,
        []
      );
    }
    return;
  }
  for (const property of ["position", ...INSETS].filter((name) => !sizedInsets.has(name))) {
    style.read(
      property,
      (value) => value,
      () => ({
        outcome: "dropped",
        detail:
          "the component's root sits alone in its component set, so the offsets that place it in its containing block place it against nothing the set draws",
      }),
      []
    );
  }
  style.read(
    "z-index",
    (value) => value,
    () => ({
      outcome: "dropped",
      detail:
        "the component's root sits alone in its component set, so its stacking level orders it among nothing the set draws",
    }),
    []
  );
}

/** A part that scales as its box draws it: the slot at its layout size, and the dot the slot centers. */
export type SlotAroundDot = { readonly slot: BoxSpec; readonly dot: FrameLayerSpec };

/**
 * Draw a part that scales: a transparent slot at its layout size, centering a dot that holds the
 * part's paint and layers at the share of its size its `scale` takes, 1 where no scale applies.
 *
 * @param style - The part's style.
 * @param box - The part, mapped at its layout size.
 * @returns The slot, without its key and name, and the dot, which draws the part's box as the
 *   browser lays it out after its scale.
 */
export function slotAroundDot(style: LayerStyle, box: BoxSpec): SlotAroundDot {
  // The dot holds the part's paint and layers, and so the fields its reads filled, and the slot keeps
  // the part's size.
  style.relocateFeeds("dot", new Set(["sizing", "limits"]));
  const share = readScale(style, box);
  const { sizing, limits, cornerRadius, stroke } = box;
  const dot: FrameLayerSpec = {
    kind: "frame",
    key: "dot",
    name: "dot",
    ...box,
    sizing: {
      horizontal: scaledSize(sizing.horizontal, share),
      vertical: scaledSize(sizing.vertical, share),
    },
    limits: NO_LIMITS,
    cornerRadius: scaledCorners(cornerRadius, share),
    stroke: stroke === undefined ? undefined : scaledStroke(stroke, share),
    children: box.children.map((layer) => scaledPaddingBox(layer, share)),
  };
  const slot: BoxSpec = {
    direction: "HORIZONTAL",
    sizing,
    limits,
    clips: false,
    paddingTop: ZERO,
    paddingRight: ZERO,
    paddingBottom: ZERO,
    paddingLeft: ZERO,
    itemSpacing: ZERO,
    primaryAlign: "CENTER",
    counterAlign: "CENTER",
    cornerRadius: ZERO,
    fill: undefined,
    stroke: undefined,
    shadows: [],
    opacity: 1,
    children: [dot],
  };
  return { slot, dot };
}

/**
 * How a parent lays out its layers, as far as a positioned part needs to know: an auto layout
 * centered on both axes around this one layer, or anything else, which is also what the root has.
 */
type ParentLayout = "centers-its-one-layer" | "other";

/**
 * The constraints of the instance a box holds and places by them, as a Sidebar menu item holds its
 * badge, or undefined for a box that holds none.
 */
function anchoredConstraints(layers: readonly ChildLayerSpec[]): string | undefined {
  for (const layer of layers) {
    if (layer.kind === "instance" && layer.placement !== undefined) {
      const { horizontal, vertical } = layer.placement;
      return `${AXIS_CONSTRAINT[horizontal.kind]} × ${AXIS_CONSTRAINT[vertical.kind]}`;
    }
  }
  return undefined;
}

/** Why an absolute instance whose place would set its length stays unplaced. */
const UNSIZED_INSTANCE =
  "an instance keeps the length its main gives it, which no stretched or scaled place sets";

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
 * Read where a box sits. A `relative` box stays where the flow puts it and only anchors positioned
 * descendants, so it drops. Where it anchors an instance placed by its constraints, the coverage
 * table says so, since Figma places that instance against the frame without it. `absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2` puts
 * the box's center on its containing block's center. Inside a parent whose auto layout centers it
 * as its one layer, that is where Figma draws it too, assuming the parent sits centered in the
 * containing block, as Radio's indicator does in its root, which `keepsCenteredForBlock` in
 * `box-flow.ts` keeps centered for it until the kit places the box against that block (#1282). Every
 * other position, offset or translate stays unmapped.
 *
 * @param reader - The box's style.
 * @param parent - How the box's parent lays it out. The root passes `other`.
 * @param anchors - The constraints of the instance the box holds and places by them, or undefined
 *   for none. An instance part passes none, since its own layers are its set's.
 * @returns Whether the parent's auto layout centers the box in place of its containing block.
 */
function readPosition(reader: LayerStyle, parent: ParentLayout, anchors: string | undefined): boolean {
  const translate = translateShares(reader);
  const centered =
    parent === "centers-its-one-layer" &&
    normalizeCss(reader.raw("position") ?? "") === "absolute" &&
    ["top", "left"].every((property) => evaluatePercentage(reader.resolved(property) ?? "") === 0.5) &&
    translate.length === 2 &&
    translate.every((share) => share === -0.5);
  if (centered) {
    for (const property of ["position", "top", "left", "translate"]) {
      reader.read(
        property,
        (value) => value,
        () => ({
          outcome: "literal",
          detail: "centered on its containing block, as its parent's auto layout centers it",
        }),
        reader.feed("placement")
      );
    }
    return true;
  }
  reader.read(
    "position",
    (value) => (normalizeCss(value) === "relative" ? value : undefined),
    () => ({
      outcome: "dropped",
      detail:
        anchors === undefined
          ? "it only anchors positioned descendants, which auto layout does not need"
          : `it anchors the absolute instance it holds, whose ${anchors} constraints place it against this frame${anchors === "MAX × CENTER" ? " (N11)" : ""}`,
    }),
    []
  );
  return false;
}

/** How the coverage table names the place of an absolute part {@link endsInFlow} draws in flow. */
const IN_FLOW_END =
  "drawn in flow after the row's other layers, where the row's end padding, its gap and the part's width put it";

/** A row an absolute part can end in flow, as {@link endsInFlow} reads it. */
export type EndRow = {
  readonly style: LayerStyle;
  readonly layout: Layout;
  /** How many layers sit in the row's flow, all of them before the absolute one. */
  readonly layers: number;
  /** Whether the row's last layer in flow ends at its content box's end: one grows, or the row hugs. */
  readonly endsFlush: boolean;
};

/** The offsets and limits of an absolute part that leave its static position on the cross axis. */
const STATIC_ACROSS = ["left", "top", "bottom", "translate", "align-self", ...MARGINS] as const;

/**
 * Whether an absolute part at the end of a row draws in flow there, as a menu row's trailing check
 * does. An absolute box with `right` set and `left`, `top` and `bottom` auto sits `right` from the end
 * of its containing block, the row's padding box, and across the row at its static position, which
 * `align-items: center` centers in the content box (CSS 2.1 §10.3.7, CSS Flexbox 1 §4.1). Where the
 * row's end padding is that offset, the row's gap and the part's width, at every value of the
 * variables they read, and the row's last layer in flow ends at its content box's end, the part sits
 * exactly where the row's gap after that layer puts it with an end padding of the offset. The row
 * must be a positioned flex row with no border, centering its layers, with at least one layer in
 * flow and no label or icon of its own, so the part is its last layer, and the part must set its
 * width.
 *
 * @param row - The row.
 * @param part - The style of the row's last part.
 * @returns Whether the part draws in flow.
 */
export function endsInFlow(row: EndRow, part: LayerStyle): boolean {
  return part.has("width") && endsAt(row, part, part.resolved("width") ?? "");
}

/**
 * Whether an absolute part first in the DOM draws in flow as the row's last layer, after the row's own
 * text, as a Dropdown menu checkbox row's check does: as {@link endsInFlow} says, with the text the
 * row's layer in flow, and with the part as wide as its `width`, or else as the width it hugs, the
 * one icon it holds, as mapped.
 *
 * @param row - The row.
 * @param part - The style of the part.
 * @param hugged - The width the part hugs in pixels, or undefined where it holds other than one icon.
 * @returns Whether the part draws in flow.
 */
export function endsBesideLabel(row: EndRow, part: LayerStyle, hugged: number | undefined): boolean {
  const width = part.has("width") ? part.resolved("width") : hugged === undefined ? undefined : `${hugged}px`;
  return width !== undefined && endsAt(row, part, width);
}

/** The test {@link endsInFlow} and {@link endsBesideLabel} share, with the part's width given. */
function endsAt(row: EndRow, part: LayerStyle, width: string): boolean {
  const { style, layout } = row;
  const keyword = (reader: LayerStyle, property: string): string =>
    normalizeCss(reader.resolved(property) ?? "");
  const holds =
    layout.flex &&
    layout.direction === "HORIZONTAL" &&
    keyword(style, "align-items") === "center" &&
    !["", "static"].includes(keyword(style, "position")) &&
    (!style.has("border-width") || evaluateLength(style.resolved("border-width") ?? "") === 0) &&
    !style.has("column-gap") &&
    row.layers > 0 &&
    row.endsFlush &&
    keyword(part, "position") === "absolute" &&
    part.has("right") &&
    STATIC_ACROSS.every((property) => !part.has(property));
  return (
    holds &&
    sumsTo(style.resolved("padding-right") ?? "0px", [
      part.resolved("right") ?? "",
      style.resolved("gap") ?? "0px",
      width,
    ])
  );
}

/**
 * Read a row's end padding as the offset of the absolute part {@link endsInFlow} draws in flow, and
 * the part's `right` as that padding.
 *
 * @param row - The row's style.
 * @param part - The part's style.
 * @param variables - The synced variables the offset can bind.
 * @returns The row's end padding, or undefined where the offset reads as no number.
 */
export function padToOffset(
  row: LayerStyle,
  part: LayerStyle,
  variables: VariableIndex
): NumberSpec | undefined {
  const offset = part.read(
    "right",
    (value) => readNumber(value, variables),
    (spec) => ({
      outcome: describeNumber(spec).outcome,
      detail: `${describeNumber(spec).detail}, the row's end padding, since the part draws in flow at the row's end`,
    }),
    row.feed("paddingRight")
  );
  return row.read(
    "padding-right",
    () => offset,
    (spec) => ({
      outcome: describeNumber(spec).outcome,
      detail: `${describeNumber(spec).detail}, the indicator's offset: the indicator draws in flow after the row's other layers, in the room this padding keeps`,
    }),
    row.feed("paddingRight")
  );
}

/** Whether a length equals the sum of others wherever the variables they read take a value. */
function sumsTo(total: string, terms: readonly string[]): boolean {
  const whole = affineLength(total);
  const parts = terms.map(affineLength).filter((part): part is AffineLength => part !== undefined);
  return whole !== undefined && parts.length === terms.length && sameAffine(whole, sumAffine(parts));
}

/**
 * The width of a box's content box: its fixed width less its side borders and padding.
 *
 * @returns The width in pixels, or undefined when the width, the border or a side's padding is
 *   not a literal.
 */
function contentWidth(reader: LayerStyle, box: RowSize): number | undefined {
  const { width, stroke, paddingLeft, paddingRight } = box;
  // A border the stroke leaves out, as one with no color, takes room the spec does not say.
  const bordered = ["border-width", "border-left-width", "border-right-width"].some((property) =>
    reader.has(property)
  );
  const left = strokeRoom(stroke, "left");
  const right = strokeRoom(stroke, "right");
  return width?.kind === "literal" &&
    (stroke !== undefined || !bordered) &&
    left.kind === "literal" &&
    right.kind === "literal" &&
    paddingLeft.kind === "literal" &&
    paddingRight.kind === "literal"
    ? width.value - left.value - right.value - paddingLeft.value - paddingRight.value
    : undefined;
}

/** What a part moved along its parent's row needs to know of the row. */
type Row = {
  /** The width of the row's content box, or undefined where it is not fixed. */
  readonly contentWidth: number | undefined;
  /** Where `justify-content` packs the row's children, or `unset` where nothing sets it. */
  readonly justify: PrimaryAlignSpec | "unset";
};

/** How far apart two lengths in pixels may be and still count as one. */
const SAME_LENGTH = 1e-6;

/**
 * Read a translate on the one part of a row as the row's alignment. A row that packs its children
 * at the start, as an unset `justify-content` does, holds the part at the start of its content box,
 * and the translate moves the part's border box from there, a percentage taking the part's own
 * width. A move of 0 leaves the part at the start, MIN. A move by the content width less the part's
 * width puts it flush with the end, MAX. Every other move, a vertical one, a part without a fixed
 * size and a row without a fixed width stay unmapped, and so does a row whose `justify-content`
 * packs its children anywhere but the start.
 *
 * @param reader - The part's style.
 * @param size - The part's width and height.
 * @param row - The part's parent row.
 * @returns The row's alignment, or undefined when the part sets no translate or it does not map.
 */
function readTranslate(
  reader: LayerStyle,
  size: { readonly width: NumberSpec | undefined; readonly height: NumberSpec | undefined },
  row: Row
): PrimaryAlignSpec | undefined {
  const { width, height } = size;
  const position = normalizeCss(reader.raw("position") ?? "static");
  if (position !== "static" && position !== "relative") {
    return undefined;
  }
  return reader.read(
    "translate",
    (value): PrimaryAlignSpec | undefined => {
      // A translate with one length moves along x only.
      const [x = "", y = "0", ...z] = splitTopLevel(normalizeCss(value), " ");
      if (row.contentWidth === undefined || width?.kind !== "literal" || height?.kind !== "literal") {
        return undefined;
      }
      if (z.length > 0 || evaluateLengthOf(y, height.value) !== 0) {
        return undefined;
      }
      const moved = evaluateLengthOf(x, width.value);
      const align =
        moved === 0
          ? "MIN"
          : moved !== undefined && Math.abs(moved - (row.contentWidth - width.value)) < SAME_LENGTH
            ? "MAX"
            : undefined;
      // The move counts from the start, so a row that packs its children elsewhere moves the part
      // from another place. An unset `justify-content` and `flex-start` both pack them there.
      return row.justify === "unset" || row.justify === "MIN" ? align : undefined;
    },
    (align) => ({
      outcome: "literal",
      detail:
        align === "MIN"
          ? "at the start of its parent's row, where it sits unmoved"
          : "at the end of its parent's row, flush with the end of the content box",
    }),
    // The move places the part where its parent's alignment draws it.
    reader.feed("primaryAlign", reader.path.slice(0, -1))
  );
}

/**
 * Read a part's `scale` as the share of its size its paint takes. CSS draws a scaled box's fill,
 * border and corner at that share around its center, and leaves its layout size as it was. Only a
 * scale the same on both axes, of a box with fixed sides, literal lengths, no shadow and no layers
 * of its own maps, since Figma cannot scale a bound length or a child. The `padding box` layer that
 * holds its fill inside the border, with literal corners, scales with it.
 *
 * @param reader - The part's style.
 * @param box - The part, mapped at its layout size.
 * @returns The share, 1 where no scale applies or the scale does not map.
 */
function readScale(reader: LayerStyle, box: BoxSpec): number {
  const literal = (spec: NumberSpec | undefined): boolean => spec?.kind === "literal";
  return (
    reader.read(
      "scale",
      (value) => {
        const [x, y = x, ...z] = splitTopLevel(normalizeCss(value), " ").map(evaluateNumber);
        const scalable =
          literal(fixedLength(box.sizing.horizontal)) &&
          literal(fixedLength(box.sizing.vertical)) &&
          cornerLengths(box.cornerRadius).every(literal) &&
          (box.stroke === undefined || "sides" in box.stroke || literal(box.stroke.weight)) &&
          box.shadows.length === 0 &&
          box.children.every(scalesWithPart);
        return x !== undefined && x > 0 && y === x && z.length === 0 && scalable ? x : undefined;
      },
      (share) => ({
        outcome: "literal",
        detail: `a dot at ${Math.round(share * 10_000) / 100}% of the part's size, centered in a slot the part's size`,
      }),
      reader.feed("sizing", [...reader.path, "dot"])
    ) ?? 1
  );
}

/** A length at a share of its size. A bound length keeps its variable, which only a share of 1 reaches. */
function scaled(spec: NumberSpec, share: number): NumberSpec {
  return spec.kind === "literal" ? { kind: "literal", value: spec.value * share } : spec;
}

/** A stroke at a share of its size: its weight and each dash and gap length scale with the paint. */
function scaledStroke(stroke: StrokeSpec, share: number): StrokeSpec {
  if (stroke.sides !== undefined) {
    const { top, right, bottom, left } = stroke.sides;
    return {
      ...stroke,
      sides: { top: top * share, right: right * share, bottom: bottom * share, left: left * share },
    };
  }
  // A bare stroke's weight is bound, which keeps its variable at any share.
  if (stroke.bare !== undefined) {
    return stroke;
  }
  const weight = scaled(stroke.weight, share);
  const { dashPattern } = stroke;
  return dashPattern === undefined
    ? { ...stroke, weight }
    : { ...stroke, weight, dashPattern: dashPattern.map((length) => length * share) };
}

/** An axis's sizing at a share of its size: a fixed length scales, and hug or fill stays. */
function scaledSize(size: SizeSpec, share: number): SizeSpec {
  return size.kind === "fixed" ? { kind: "fixed", length: scaled(size.length, share) } : size;
}

/**
 * The width in pixels a mapped frame hugs where it holds one icon of a literal size between literal
 * paddings, as a menu row's indicator holds its check, or undefined for any other layer.
 *
 * @param layer - The mapped layer, or undefined for none.
 * @returns The width, or undefined.
 */
export function huggedWidth(layer: ChildLayerSpec | undefined): number | undefined {
  if (layer?.kind !== "frame" || layer.sizing.horizontal.kind !== "hug") {
    return undefined;
  }
  const [icon, ...rest] = layer.children;
  const { paddingLeft, paddingRight } = layer;
  return icon?.kind === "icon" &&
    rest.length === 0 &&
    icon.size.kind === "literal" &&
    paddingLeft.kind === "literal" &&
    paddingRight.kind === "literal"
    ? paddingLeft.value + icon.size.value + paddingRight.value
    : undefined;
}
