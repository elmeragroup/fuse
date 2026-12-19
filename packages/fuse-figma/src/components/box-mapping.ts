/**
 * Map a box, the root or a part, and the parts and icons below it onto Figma fields, from the
 * cascade of each: its display, corner and icons, assembled from what the other modules read.
 * `box-flow.ts` lays out its flow, `box-sizing.ts` sizes it, `box-room.ts` gives its parts their
 * room, `box-paint.ts` paints it, `label-layout.ts` sets its label and `placement.ts` places its
 * parts. `component-spec.ts` assembles a set from the root of each cell.
 */

import {
  centringBlock,
  PAINTED_OVER,
  placedRoom,
  planCentring,
  planPlacement,
  setsCentringOffsets,
  UNPAINTABLE,
} from "./absolute-placement";
import type { CentringBlock, PlacementPlan } from "./absolute-placement";
import { readLiftedLast } from "./block-frame";
import { drawBorderUnderLayers } from "./border-layer";
import type { BoxCascade } from "./box-cascade";
import { readCorner, setsCorner } from "./box-corners";
import type { MarkerReading } from "./box-flow";
import {
  FULL_WIDTH_COLUMN_DETAIL,
  HUGGING_ROWS_DETAIL,
  isPlainBlock,
  negativeRowSpacing,
  orderModified,
  readFlow,
  readSpaceBetween,
  settleFlow,
  settleLine,
  stretchedLayer,
} from "./box-flow";
import type { Flow, UnspacedReason } from "./box-flow";
import { describeColor, paintsAnything, readPaint } from "./box-paint";
import type { BorderWidths } from "./box-paint";
import type { BoxPaint } from "./box-paint";
import {
  absoluteRoom,
  FILL,
  fittingRoom,
  growingRoom,
  instancePlace,
  lessMargins,
  outOfFlow,
  partShare,
  roomInside,
  selfStretchedRoom,
  UNREAD_SHARE,
  unstretched,
} from "./box-room";
import type { Holder, Room, RowLayer } from "./box-room";
import { readSizing } from "./box-sizing";
import { dropIdleOrigin, readRotation } from "./box-transform";
import { KitUnmappable } from "./build-errors";
import { centresBesideSpan, foldGap, holdsOnlyLabel, padCentred } from "./centred-row";
import type {
  BoxDefinition,
  BuildContext,
  Cell,
  IconSlot,
  InstanceDefinition,
  LabelDefinition,
  PartDefinition,
} from "./component-spec";
import { labelCharacters } from "./component-spec";
import { readContentBox } from "./content-box";
import type { ContentBoxRead } from "./content-box";
import { listNames } from "./coverage";
import { movedAcross, selfAlignment, stretchesItems } from "./cross-alignment";
import {
  describeNumber,
  evaluateLength,
  evaluateNumber,
  normalizeCss,
  readColor,
  readNumber,
} from "./css-values";
import type { Viewport } from "./css-values";
import { placeDeclaredIcon } from "./declared-icon-place";
import type { DrawnAt, DrawnParts } from "./drawn-parts";
import type { Refused } from "./edge-axis";
import { EMPTY_PART, leavesNoTrace, NO_TRACE, vanishes } from "./empty-part";
import { drawRest } from "./end-frame";
import { drawsAtRoom, fitsRowRoom } from "./fitting-part";
import type { BesideLayer, FitPlace } from "./fitting-part";
import { fixedPlace, placeFixed, refuseFixedPlace } from "./fixed-placement";
import type { DrawnAmong } from "./fixed-placement";
import { DECLARED_WIDTH } from "./flex-item-width";
import type { DrawnWidth } from "./flex-item-width";
import { joinFlushLayers } from "./flush-layers";
import { readBleed, sectioned } from "./full-bleed";
import { gapReach, makesColumns } from "./gap-reach";
import { holdsEditableText, keyedCells, readGrid } from "./grid-layout";
import { growthDown, readItemSizing, readLineGrowth } from "./growing-part";
import { heldSizing, literalInsets } from "./held-size";
import { rowMinimum, rowRoom, rowsAcross } from "./hugging-rows";
import { readInlineItem } from "./inline-item";
import type { InstanceParts } from "./instance-parts";
import {
  castsSpread,
  fixedLength,
  iconKey,
  outOfLayout,
  ringFill,
  shadowCasterFill,
  weightedIconName,
  ZERO,
} from "./kit-spec";
import type {
  BoxSpec,
  ChildLayerSpec,
  ComponentRootSpec,
  CounterAlignSpec,
  FrameLayerSpec,
  IconLayerSpec,
  InstanceLayerSpec,
  LimitsSpec,
  NumberSpec,
  PrimaryAlignSpec,
  SizeSpec,
  SizingSpec,
} from "./kit-spec";
import type { PlacedLabel, TextPlacement } from "./label-alignment";
import { labelElementHolder, mapLabel, readWithoutLabel, spaceBeforeLabel } from "./label-layout";
import type { LabelScope } from "./label-layout";
import { setsLineAfterBreak } from "./label-sizing";
import { inertClamp, readLineClamp } from "./label-wrap";
import { boxHeightBounds, fitsRoom, leastContentWidth, leastHugWidth } from "./layer-bounds";
import type { CoverageNote, Feed, LayerStyle, SpecField } from "./layer-style";
import { logicalSidesOf } from "./logical-sides";
import {
  adjoinsMargin,
  foldNegativeMargin,
  foldSiblingMargins,
  NO_FOLD,
  wrapFrameMargins,
  wrapIconMargins,
  wrapInstanceMargins,
} from "./margin-box";
import type { FoldedMargins, FoldingBox, IconMarginBox } from "./margin-box";
import { boxOverflow } from "./overflow-axes";
import { drawPaddingBoxFill, ownFill } from "./padding-box-fill";
import { arrangePaint, inPaintOrder, readRaisedLevels } from "./paint-order";
import type { PaintedLayer } from "./paint-order";
import type { FramePart, PreparedParts, ShownPart } from "./part-preparation";
import { planPivot } from "./pivot-part";
import {
  endsBesideLabel,
  endsInFlow,
  huggedWidth,
  padToOffset,
  placeParts,
  slotAroundDot,
} from "./placement";
import type { Layout, ParentBox, PartPlan } from "./placement";
import { dropShownStackRest, readStackDisplay, readStackedCell, STACK_HIDDEN } from "./stacked-cell";
import { stacksFirstOnTop } from "./stacking";
import type { PaintedInstances } from "./stacking";
import { drawSubgridCell, horizontal } from "./subgrid-row";
import { tableDisplayDetail } from "./table-layout";
import { foldTranslate, sharedTranslate } from "./translate-fold";
import type { CarriedTranslates } from "./translate-fold";
import { hugsUncapped } from "./width-cap";
import {
  gapPixels,
  longhandValue,
  markWinning,
  readLonghand,
  readWinning,
  winningLonghand,
} from "./winning-longhand";
import type { LonghandWinner } from "./winning-longhand";

/** Why the gap between a flex box's lines drops where the box does not wrap. */
const SINGLE_LINE_GAP =
  "the box does not wrap, so it sets its layers on one line, and no gap between lines shows";

/** Why a gap drops on a box that is neither a flex, a grid nor a multi-column container. */
const INERT_GAP =
  "the box is neither a flex, a grid nor a multi-column container, and a gap separates nothing else (CSS Box Alignment 3 §8)";

/** Why a row's zero column gap drops where the margins between its children draw its item spacing. */
const ZERO_GAP_BESIDE_MARGINS =
  "the gap is 0, which adds nothing to the margins between the children that the item spacing draws";

function literalLayout(expected: readonly string[], detail: string) {
  return {
    map: (value: string) => (expected.includes(normalizeCss(value)) ? value : undefined),
    describe: () => ({ outcome: "literal" as const, detail }),
  };
}

/**
 * Why a list item's `list-style-type` and `list-style-image` drop where both resolve to `none`: the
 * item generates no marker (CSS Lists 3 §3), so it draws as the block box it is.
 */
const NO_MARKER = "both resolve to `none`, so the list item draws no marker";

/** Why a grid in one column drops its `column-gap`. */
const ONE_COLUMN_GAP = "the grid lays its items in one column, which has no column gap";

/**
 * Read `display` once the box's layers are known. A flex box is an auto layout along its direction.
 * A grid with no template stacks each layer in a row of its own, so a grid with
 * `place-content: center` is an auto layout centered on both axes only around one layer. A grid whose
 * items each span its columns, and a subgrid Item in it, read their own `display` in
 * `subgrid-row.ts`. Any other grid stays unmapped. A block box with no layers lays nothing out, so it
 * is a frame like any other. One that holds only its label sets the text in lines across its width, which the label's
 * own sizing draws, as `label-sizing.ts` reads it for a block box. One that stacks block-level parts
 * is a vertical auto layout where its width is fixed or fills, which its parts fill. One with any
 * other layer stays unmapped. A `-webkit-box` maps only where it clamps its label, as
 * {@link readLineClamp} decides for the label too, as a column around the label. On any other display
 * a `-webkit-box-orient` sets nothing, as {@link inertClamp} says.
 *
 * @param layers - The names of the box's layers in the cell, in its flow.
 * @param label - The name of the label the box shows in the cell, or undefined for none.
 * @param layout - The box's layout, as {@link readFlow} read it.
 * @param clamp - The lines the box clamps its label to, or undefined for none.
 * @param box - The box's width, as its sizing reads it, and the sizing of the layers inside it.
 * @returns Whether the box is a block that sets its own text in lines.
 */
function readDisplay(
  reader: LayerStyle,
  layers: readonly string[],
  label: string | undefined,
  layout: Layout,
  clamp: number | undefined,
  box: {
    readonly width: SizeSpec;
    readonly inside: Feed;
    readonly markers: MarkerReading;
    readonly inlineRow: boolean;
    /** Whether the box is a one-cell stack of icons, as `stacked-cell.ts` reads it. */
    readonly stacked: boolean;
  }
): boolean {
  const { width, inside, markers } = box;
  // The display picks the layout: its direction, the alignments an unset property leaves, whether the
  // layers inside fill or hug, and the paint order of a box that stacks blocks.
  const lays = [
    ...reader.feed("direction"),
    ...reader.feed("primaryAlign"),
    ...reader.feed("counterAlign"),
    ...inside,
    ...(layout.blocks ? reader.feed("firstOnTop") : []),
  ];
  const ownText = label !== undefined && layers.length === 1 && layers[0] === label;
  const inline = readInlineItem(reader, { inlineRow: box.inlineRow, ownText }, lays);
  if (inline !== undefined) {
    return inline;
  }
  const display = normalizeCss(reader.raw("display") ?? "");
  if (display === "-webkit-box") {
    for (const property of ["display", "-webkit-box-orient"]) {
      reader.read(
        property,
        (value) => (clamp === undefined ? undefined : value),
        () => ({ outcome: "literal", detail: "a column around its clamped label" }),
        lays
      );
    }
    return false;
  }
  if (box.stacked) {
    readStackDisplay(reader, lays);
    return false;
  }
  if (layout.grid !== undefined || layout.subgrid !== undefined) {
    // `readGrid` reads a Figma grid's display with its tracks, and `readSubgridFlow` a subgrid
    // list's or Item's.
    return false;
  }
  const inert = inertClamp(reader);
  if (inert !== undefined) {
    reader.mark("-webkit-box-orient", "dropped", inert, []);
  }
  if (display === "grid" && layout.oneColumnGrid === true) {
    reader.read(
      "display",
      (value) => value,
      () => ({ outcome: "literal", detail: "a vertical auto layout, its items in the grid's one column" }),
      lays
    );
    const columns = winningLonghand(reader, "column-gap");
    if (columns !== undefined) {
      reader.mark(columns.declaration, "dropped", ONE_COLUMN_GAP, []);
    }
    reader.mark("grid-template-columns", "dropped", FULL_WIDTH_COLUMN_DETAIL, []);
    // `readFlow` took the grid as one column only where these leave each row its item's height.
    reader.mark("grid-auto-rows", "dropped", HUGGING_ROWS_DETAIL, []);
    reader.mark("align-items", "dropped", HUGGING_ROWS_DETAIL, []);
    return false;
  }
  if (display === "grid") {
    const center = literalLayout(["center"], "centered on both axes");
    const centered =
      layers.length === 1 &&
      reader.read("place-content", center.map, center.describe, [
        ...reader.feed("primaryAlign"),
        ...reader.feed("counterAlign"),
      ]) !== undefined;
    reader.read(
      "display",
      (value) => (centered ? value : undefined),
      () => ({ outcome: "literal", detail: "an auto layout around its one layer" }),
      lays
    );
    return false;
  }
  const table = tableDisplayDetail(display, layout);
  if (table !== undefined) {
    reader.read(
      "display",
      (value) => value,
      () => ({ outcome: "literal", detail: table }),
      lays
    );
    return false;
  }
  // Blocks fill a box only across a width it has before they lay out, but one block fills a box
  // that hugs its width exactly, since the box shrinks to fit that block.
  const stacked = layout.blocks && (width.kind !== "hug" || layers.length === 1);
  // A list item with no marker lays out as the block box it is (CSS Display 3 §2.3).
  const plainBlock = isPlainBlock(reader, markers);
  // A base layer's `list-style: none` drops as every base declaration no part reads does.
  if (plainBlock && display === "list-item") {
    for (const property of ["list-style-type", "list-style-image"].filter(
      (each) => !reader.setByBase(each)
    )) {
      reader.read(
        property,
        (value) => value,
        () => ({ outcome: "dropped", detail: NO_MARKER }),
        []
      );
    }
  }
  const marker =
    display === "list-item"
      ? ", a list item whose resolved `list-style-type` and `list-style-image` are `none`, so it draws no marker"
      : "";
  const stackDetail =
    "a vertical auto layout, its block-level parts stacked down it, each as wide as the box";
  const flow =
    display === "inline-block" && ownText
      ? literalLayout(
          ["inline-block"],
          "an inline-block that holds only its own text, which it lays out inside as a block box does (CSS Display 3 §2.1), as an `<input>` holds its value"
        )
      : plainBlock && (layers.length === 0 || ownText || stacked)
        ? literalLayout(
            [display],
            (stacked
              ? stackDetail
              : ownText
                ? "a block box that sets its own text in lines"
                : "a frame with no layers to lay out") + marker
          )
        : literalLayout(
            ["inline-flex", "flex"],
            layout.direction === "VERTICAL" ? "a vertical auto layout" : "a horizontal auto layout"
          );
  reader.read("display", flow.map, flow.describe, lays);
  return plainBlock && ownText;
}

/**
 * Where a block that sets its own text in lines puts its line down the box. CSS sets the first line
 * box at the top of the content box (CSS 2.1 §9.4.1). A box that hugs its height with no limit is as
 * tall as its lines, so the row's unset centering, which every published row draws, puts the line in
 * the same place. A box with a height or a limit of its own can be taller than its lines, and the
 * line stays at the top.
 *
 * @returns MIN where the box can be taller than its lines, else the layout's own alignment.
 */
function blockLineAlign(layout: Layout, sizing: SizingSpec, limits: LimitsSpec): CounterAlignSpec {
  const hugsLines =
    sizing.vertical.kind === "hug" && limits.minHeight === undefined && limits.maxHeight === undefined;
  return hugsLines ? layout.counterAlign : "MIN";
}

/**
 * The properties that can hold a box's height apart from its content's: its height and its limits,
 * by their physical and their logical names, which a horizontal page resolves alike (CSS Logical
 * Properties 1 §4).
 */
const HEIGHT_PROPERTIES = [
  "height",
  "block-size",
  "min-height",
  "min-block-size",
  "max-height",
  "max-block-size",
];

/** {@link HEIGHT_PROPERTIES} other than the minimum, `min-height` and `min-block-size`. */
const HEIGHT_PROPERTIES_BUT_MINIMUM = HEIGHT_PROPERTIES.filter(
  (property) => property !== "min-height" && property !== "min-block-size"
);

/**
 * Whether a box declares a height or a height limit that can hold it taller or shorter than its
 * content: any of `properties` other than `auto`, `none` or 0. The declaration counts whether or not
 * Figma's sizing maps it, since an `h-[10vh]` with no viewport to read still holds the box in the
 * page. A box can take a Figma limit from elsewhere too, which the caller checks.
 *
 * @param reader - The box's style.
 * @param properties - The properties to read, {@link HEIGHT_PROPERTIES} unless the caller leaves
 *   some out.
 * @returns Whether any of them holds the box's height.
 */
function declaresHeight(reader: LayerStyle, properties: readonly string[] = HEIGHT_PROPERTIES): boolean {
  return properties.some((property) => {
    const value = normalizeCss(reader.resolved(property) ?? "");
    return !["", "auto", "none"].includes(value) && evaluateLength(value) !== 0;
  });
}

/**
 * Whether a box that holds only its text draws the same at the width its parent gives it as at its
 * text's own width, so a `fit-content` width that wraps the text there can fill it: the box paints
 * nothing, its text wraps, and it sets its text from its start, along a row by `justify-content`
 * and in its lines by `text-align`.
 */
function drawsAlikeWide(reader: LayerStyle, paint: BoxPaint): boolean {
  const value = (property: string) =>
    ["flex-direction", "justify-content"].includes(property)
      ? (longhandValue(reader, property) ?? "")
      : normalizeCss(reader.resolved(property) ?? "");
  return (
    !paintsAnything(paint) &&
    ["", "collapse"].includes(value("white-space-collapse")) &&
    value("text-wrap-mode") !== "nowrap" &&
    ["", "row"].includes(value("flex-direction")) &&
    ["", "normal", "start", "flex-start", "left"].includes(value("justify-content")) &&
    ["", "start", "left"].includes(value("text-align"))
  );
}

/** What the mapping of every layer of one cell reads besides the layer's own style. */
export type MapScope = {
  /** The variant's key, for errors. */
  readonly variant: string;
  readonly cell: Cell;
  readonly context: BuildContext;
  /** The parts that draw as a slot around a dot, the same in every cell. */
  readonly scaling: ReadonlySet<PartDefinition>;
  /** What builds the cell's instance parts in place and draws them as instance layers. */
  readonly instances: InstanceParts;
  /**
   * The TEXT and INSTANCE_SWAP values an instance part gives the inner set, which the inner root's
   * labels and icons show where it is built in place, by property name: the characters, and the
   * icon's export name. Empty for a set's own cells.
   */
  readonly values: PropertyValues;
  /** What each instance layer the mapping places paints, which the stacking of the boxes above reads. */
  readonly painted: PaintedInstances;
  /** The translate each box that paints and pads nothing carries up from its rows, as `translate-fold.ts` says. */
  readonly translates: CarriedTranslates;
  /**
   * What notes the layer each part of the set's own cell draws, as `drawn-parts.ts` records it. Absent
   * for an instance part built in place, whose layers the variant's root does not hold.
   */
  readonly drawn?: DrawnParts;
  /**
   * Whether the box's parent clips what overflows it and pads nothing across, so a box that fills it
   * across clips at its own sides too, as Select's list fills its clipping popup. Absent for a root.
   */
  readonly clipsAround?: true;
  /** Whether the box is a flex item in a row, where a negative margin across can fold. Absent for a root. */
  readonly inFlexRow?: true;
  /**
   * The box's margins a fold with the part before it settled, as {@link foldSiblingMargins} reads
   * them, which the box's own fold leaves alone. Absent where nothing folded.
   */
  readonly siblingFolded?: FoldedMargins;
  /**
   * The plan of the frame above the box as the containing block a part inside the box centres itself
   * on, or why that frame has none, as `centringBlock` in `absolute-placement.ts` reads it. The frame
   * hands it to its first part in flow alone. Absent elsewhere.
   */
  readonly centringBlock?: CentringBlock | Refused;
  /**
   * The viewport the set's root is fixed in, as its definition declares it, which an instance part
   * fixed in the same viewport takes as its containing block in place. Absent for a root that declares
   * none.
   */
  readonly viewport?: Viewport;
  /**
   * The root of the inner set's variant an instance part shows, where the box is that part's inner
   * root or a layer below it built in place. A layer whose own classes would change the layers it
   * holds keeps the main's, as a subgrid row's cell does, since an instance keeps its main's layers.
   * Absent for a set's own cells.
   */
  readonly main?: ComponentRootSpec;
};

/** A box's paddings across, which a part that fills it spans inside. */
const SIDE_PADDINGS = ["padding-left", "padding-right"] as const;

/** The TEXT and INSTANCE_SWAP values a mapping applies, by property name. */
export type PropertyValues = {
  readonly text: Readonly<Record<string, string>>;
  readonly swap: Readonly<Record<string, string>>;
};

/** No property values, as a set's own cells take their labels and icons from the definition. */
export const NO_VALUES: PropertyValues = { text: {}, swap: {} };

/** A label showing the characters a TEXT value gives its property, where one does. */
function labelWith(label: LabelDefinition, text: PropertyValues["text"]): LabelDefinition {
  const characters = label.textProperty === undefined ? undefined : text[label.textProperty];
  return characters === undefined || label.textProperty === undefined ? label : { ...label, characters };
}

/**
 * Where the browser places a form control's text, as HTML's rendering of form controls says: an
 * `<input>` on one line at the start of its content box, centred down it, and a `<textarea>` from its
 * top left, wrapped at its content box's width.
 */
const CONTROL_PLACEMENTS: ReadonlyMap<string, TextPlacement> = new Map([
  ["input", { horizontal: "start", vertical: "center", lines: "single" }],
  ["textarea", { horizontal: "start", vertical: "top", lines: "wrap" }],
]);

/** A label with the placement its box's element gives it, where the box is a form control. */
function withControlPlacement(label: LabelDefinition, tag: string | undefined): PlacedLabel {
  const placement = tag === undefined ? undefined : CONTROL_PLACEMENTS.get(tag);
  return placement === undefined ? label : { ...label, placement };
}

/** An icon slot showing the icon an INSTANCE_SWAP value picks for its property, where one does. */
function slotWith(slot: IconSlot, swap: PropertyValues["swap"]): IconSlot {
  const icon = slot.swapProperty === undefined ? undefined : swap[slot.swapProperty];
  return icon === undefined ? slot : { ...slot, icon };
}

/** Whether a box shows its own text in a cell and no icon or part beside it. */
function showsOnlyText(box: BoxDefinition, cell: Cell): boolean {
  return (
    box.label?.shownIn(cell) === true &&
    box.iconsFor(cell).length === 0 &&
    !(box.parts ?? []).some((child) => child.shownIn(cell))
  );
}

/** The plan by its parent's edges that sizes a part: its own, or its fallback where it hangs by its centre. */
function edgePlanOf(plan: PartPlan | undefined): PlacementPlan | undefined {
  switch (plan?.kind) {
    case "pivot":
      return plan.fallback.edges;
    case "pivot-refused":
      return undefined;
    case "centred":
      return undefined;
    default:
      return plan;
  }
}

/**
 * A frame part's plan: by its centre where `pivot-part.ts` plans one, else by its parent's edges.
 * Where the centre has no place, a turned part keeps the reason, since no other reader places it, and
 * so does a pseudo-element that its edges do not place. Any other part takes its edges. A
 * pseudo-element that declares no fixed width and height takes its edges too: its centre needs a
 * fixed size, and the kit draws a pseudo-element only by its place, so one its layer cannot place
 * would fail the build where an empty box with no height paints nothing.
 *
 * @param style - The part's style.
 * @param drawn - Whether the kit draws the part only by its place, as a pseudo-element, or anywhere.
 * @param parent - The box that holds it: its style and the positioned element around it, if any.
 * @param edges - The part's plan by its parent's edges.
 * @returns The plan, or undefined where the part is not absolute.
 */
function framePlan(
  style: LayerStyle,
  drawn: "by-place" | "anywhere",
  parent: Pick<ParentBox, "style" | "positionedBy">,
  edges: PlacementPlan | undefined
): PartPlan | undefined {
  const sized = ["width", "height"].every(
    (property) => evaluateLength(style.resolved(property) ?? "") !== undefined
  );
  if (drawn === "by-place" && !sized) {
    return edges;
  }
  const placesItself = drawn === "anywhere" || edges?.kind === "planned";
  const pivot = planPivot(style, parent, { edges, unsized: placesItself ? "edges" : "fails" });
  if (pivot?.kind !== "pivot-refused") {
    return pivot ?? edges;
  }
  return pivot.turned || !placesItself ? pivot : edges;
}

/**
 * Map a box, the root or a part, and the parts and icons below it, from the cascade of each.
 *
 * @param box - The root's or the part's definition.
 * @param cascade - The box's cascade.
 * @param scope - The cell, its variant's key, the build context and the parts that scale.
 * @param room - What the box's parent gives it on each axis.
 * @param prepared - The box's parts, as `prepareParts` prepares them, which the box asks for once its
 *   own lengths and icons are read.
 * @returns The box, without the root's name or a frame's key.
 */
export function mapBox(
  box: BoxDefinition,
  cascade: BoxCascade,
  scope: MapScope,
  room: Room,
  prepared: () => PreparedParts
): BoxSpec {
  const { box: mapped, clip } = mapBoxBeforeClip(box, cascade, scope, room, prepared);
  // A root, or an instance's inner root, takes no inner frame for its content box, so a content box
  // leaves its frame the content box's length.
  const contentBox = normalizeCss(cascade.style.resolved("box-sizing") ?? "") === "content-box";
  const root = clip(mapped, contentBox ? "refused" : "border box");
  return contentBox ? root : heldAtMinimum(root, cascade, scope);
}

/**
 * A border box that hugs one line between a block padding of half the gap between that line and its
 * `min-height`, less its border, draws at the minimum (CSS 2.1 §8.1 and §10.7). The check matches
 * one spelling of that padding, `calc((<min-height> - 1lh) / 2 - <border>)`, which is `h-button`'s
 * and `h-toggle`'s in `packages/fuse-core/src/styles/fuse.css` and pads a wrapping Button's label to
 * `--button-h` and a wrapping Toggle's to `--toggle-h`; change them together. An equal value spelled
 * otherwise leaves the box hugging. One line, both paddings and both borders add
 * up to the minimum while the line with both borders is no taller than the minimum. The padding
 * reads `1lh`, which no Figma field holds, so the box draws fixed at the minimum instead. A root
 * that is not a horizontal row, a label that sets a second line after a kept break, as
 * {@link setsLineAfterBreak} reads it, a declared height, or a line or icon that, with both borders,
 * is taller than the minimum in some mode leaves the box hugging.
 *
 * For an instance's inner root whose text the capture measured on one line, such as a Button that
 * fills Sheet's footer, the check reads the main's hugging label, since a filling text has no height
 * bound.
 *
 * @param root - The box as mapped.
 * @param cascade - Its cascade, for its style and what the capture measured.
 * @param scope - The build context and the main the box is an instance's inner root of, if any.
 * @returns The box fixed at its minimum height, or the box as mapped.
 */
function heldAtMinimum(root: BoxSpec, cascade: BoxCascade, scope: MapScope): BoxSpec {
  const { style } = cascade;
  const minHeight = root.limits.minHeight;
  const minHeightCss = style.resolved("min-height");
  const border = style.resolved("border-width");
  if (
    minHeight === undefined ||
    minHeightCss === undefined ||
    border === undefined ||
    root.direction !== "HORIZONTAL" ||
    root.sizing.vertical.kind !== "hug" ||
    root.limits.maxHeight !== undefined ||
    declaresHeight(style, HEIGHT_PROPERTIES_BUT_MINIMUM)
  ) {
    return root;
  }
  const centering = normalizeCss(`calc((${minHeightCss} - 1lh) / 2 - ${border})`);
  if (
    !["padding-top", "padding-bottom"].every(
      (property) => normalizeCss(style.resolved(property) ?? "") === centering
    ) ||
    !root.children.every(
      (child) =>
        child.kind === "icon" || (child.kind === "text" && !setsLineAfterBreak(style, child.characters))
    )
  ) {
    return root;
  }
  const oneLine = cascade.measured?.fitsOneLine !== undefined;
  const bounded = root.children.map((child) => {
    const mainLabel = scope.main?.children.find((layer) => layer.key === child.key);
    return oneLine && child.kind === "text" && mainLabel?.kind === "text"
      ? { ...child, sizing: mainLabel.sizing }
      : child;
  });
  const limits = { ...root.limits, minHeight: undefined };
  const tallest = boxHeightBounds({ ...root, limits, children: bounded }, scope.context.variables).max;
  const leastMinHeight =
    minHeight.kind === "literal" ? minHeight.value : scope.context.variables.minimum(minHeight.variable);
  return tallest !== undefined && leastMinHeight !== undefined && tallest <= leastMinHeight
    ? { ...root, limits, sizing: { ...root.sizing, vertical: { kind: "fixed", length: minHeight } } }
    : root;
}

/**
 * A box as {@link mapBox} maps it, with its fill still on it, and the step that moves the fill
 * inside the border where `background-clip: padding-box` asks for that (`padding-box-fill.ts`). A
 * part takes that step once its content box moves inside it (`content-box.ts`), so the layer sits
 * against the frame whose edges are the border box's.
 */
type UnclippedBox = {
  readonly box: BoxSpec;
  readonly clip: (box: BoxSpec, edges: ContentBoxRead["edges"]) => BoxSpec;
  /** The used border width on each side, as the stroke draws it. */
  readonly borders: BorderWidths;
};

/** Map a box as {@link mapBox} does, leaving the move of its fill inside the border to the caller. */
function mapBoxBeforeClip(
  box: BoxDefinition,
  cascade: BoxCascade,
  scope: MapScope,
  room: Room,
  prepared: () => PreparedParts
): UnclippedBox {
  const { variant, cell, context } = scope;
  const reader = cascade.style;
  const number = (property: string, field: SpecField): NumberSpec | undefined =>
    reader.read(
      property,
      (value) => readNumber(value, context.variables),
      describeNumber,
      reader.feed(field)
    );

  const label =
    box.label?.shownIn(cell) === true
      ? withControlPlacement(labelWith(box.label, scope.values.text), cascade.elementTag)
      : undefined;
  const inside = sizingInside(box, cell, cascade.path, label);
  const boxSizing = literalLayout(["border-box"], "strokes count in the auto layout");
  // Strokes inside the box's lengths leave its layers the room inside them. A content box reads once
  // the part maps (`content-box.ts`).
  if (normalizeCss(reader.resolved("box-sizing") ?? "") !== "content-box") {
    reader.read("box-sizing", boxSizing.map, boxSizing.describe, [
      ...reader.feed("stroke"),
      ...reader.feed("sizing"),
      ...inside,
    ]);
  }

  // `widths` are the border widths the stroke draws, which a box that hugs adds to the length it holds.
  const {
    paint,
    widths: borders,
    paddingBox,
  } = readPaint(reader, box.image, context.variables, variant, cascade.measured?.bordersCollapse === true, {
    sides: logicalSidesOf(reader, "sides", cascade.measured?.otherFlow ?? "unmeasured"),
    widths: logicalSidesOf(reader, "widths", cascade.measured?.otherFlow ?? "unmeasured"),
    styles: logicalSidesOf(reader, "styles", cascade.measured?.otherFlow ?? "unmeasured"),
    zeroWidths: cascade.measured?.zeroWidths === true,
  });
  dropIdleOrigin(reader, cascade.measured);
  const opacity = reader.read(
    "opacity",
    evaluateNumber,
    (value) => ({ outcome: "literal", detail: `opacity ${value}` }),
    reader.feed("opacity")
  );
  // The box's text color is its label's, and its icons read their own.
  const textColor = reader.read(
    "color",
    (value) => readColor(value, context.variables),
    describeColor,
    label === undefined ? [] : reader.feed("color", [...cascade.path, label.key])
  );
  const slots = box.iconsFor(cell).map((slot) => slotWith(slot, scope.values.swap));
  const onlyText = showsOnlyText(box, cell);
  // The box's lengths and layout read before its parts map, since they decide what a part can fill.
  const fit = onlyText && drawsAlikeWide(reader, paint) ? "room" : "content";
  const { sizing, limits, clips, extent, known, aspectLock, limitsRead } = readSizing(
    reader,
    room,
    context.variables,
    fit,
    inside,
    {
      underMaxWidth: cascade.measured?.underMaxWidth === true,
      ratio: cascade.measured?.ratio,
      spansBeside: cascade.measured?.spansBeside,
    }
  );

  const icons: MappedIcon[] = [];
  const iconCascades = slots.map((slot) => cascade.icon(slot));
  const iconStyles = iconCascades.map(({ style }) => style);
  const stack = readStackedCell(
    reader,
    sizing,
    iconStyles,
    label !== undefined || (box.parts ?? []).some((child) => child.shownIn(cell))
  );
  for (const [place, slot] of slots.entries()) {
    const iconCascade = iconCascades[place];
    if (iconCascade === undefined) {
      continue;
    }
    const { style } = iconCascade;
    if (stack !== undefined && place !== stack.shown) {
      style.dropOwn(STACK_HIDDEN);
      continue;
    }
    if (stack !== undefined) {
      dropShownStackRest(style);
    }
    const inFlow = mapIcon(slot, style, scope);
    if (inFlow !== undefined) {
      const icon =
        slot.placed === undefined
          ? inFlow
          : placeDeclaredIcon(slot.placed, iconCascade, inFlow, scope.variant);
      icons.push({ side: slot.side, style, icon, key: slot.key, at: iconCascade.drawnAt });
    }
  }
  // An icon its kit module places sits out of the box's flow and draws last (`declared-icon-place.ts`).
  const placedIcons = icons.filter(({ icon }) => icon.placement !== undefined);
  const onSide = (side: IconSlot["side"]) =>
    icons.filter((each) => each.side === side && each.icon.placement === undefined);
  // Every part cascades before any maps, since an absolute part sits out of the box's flow. The box's
  // flow, `holder.layers`, is the one membership every layout reader below reads: the rooms, the
  // stretch, the label, the display and the placement. The parts below whose containing block is
  // this box join its own, after the frame that holds each.
  const { parts: cascaded, liftedIn } = prepared();
  // An empty part that CSS draws 0 tall and that paints nothing draws in no layer (PE4), and so does a
  // part that leaves no trace, a frame or an instance.
  const leftOut = cascaded.flatMap((part) => {
    const reason = leftOutReason(part, reader, scope);
    return reason === undefined ? [] : [{ part, reason }];
  });
  for (const { part, reason } of leftOut) {
    part.cascade.style.dropOwn(reason);
    scope.drawn?.omit(part.cascade.drawnAt, part.key);
  }
  const empty: readonly ShownPart[] = leftOut.map(({ part }) => part);
  const inDom = orderModified(
    reader,
    cascaded.filter((part) => !empty.includes(part)),
    slots.length + (label === undefined ? 0 : 1)
  );
  // The parts the markup holds after the label draw after it and the end icons, and so does an
  // absolute part first in the DOM that may end a row beside its label in flow.
  const leading = label !== undefined && onSide("end").length === 0 ? leadingAbsolute(inDom) : undefined;
  const afterLabel = (part: ShownPart): boolean =>
    part === leading || (part.kind === "frame" ? part.child.after : part.visit.part.after) === "label";
  const before = inDom.filter((part) => !afterLabel(part));
  const trailing = inDom.filter((part) => afterLabel(part));
  const shown = [...before, ...trailing];
  const { elementChildren } = cascade;
  const flowing = shown.filter((part) => !outOfFlow(part.cascade.style));
  const flowingBefore = before.filter((part) => !outOfFlow(part.cascade.style));
  const flowingAfter = trailing.filter((part) => !outOfFlow(part.cascade.style));
  const others = [
    ...onSide("start").map(({ icon }) => icon),
    ...(label === undefined ? [] : [label]),
    ...onSide("end").map(({ icon }) => icon),
  ];
  // A part's place in `holder.layers`: the parts before the label, its icons and itself, then the rest.
  const layerIndex = (index: number): number =>
    index < flowingBefore.length ? index : index + others.length;
  const order = [
    ...flowingBefore.map(({ name }) => name),
    ...others.map(({ name }) => name),
    ...flowingAfter.map(({ name }) => name),
  ];
  // The capture resolves a list item's marker, and records a `::marker` only where it sets `content`.
  const markers: MarkerReading = cascade.markerContent === true ? "content" : "resolved";
  // A part's own `align-self` can decide the box's alignment, so the layout reads once they cascade.
  const flow = readFlow(
    reader,
    {
      parts: flowing.map((part) => ({
        key: part.key,
        name: part.name,
        style: part.cascade.style,
        sizing: sizingOf(part.kind === "instance" ? part.visit.part : part.child, cascade.path),
        editable: holdsEditableText(part.kind === "instance" ? part.visit.part : part.child),
        onlyText: part.kind === "frame" && part.pseudo !== true && showsOnlyText(part.child, cell),
        optional: (part.kind === "instance" ? part.visit.part : part.child).optional !== undefined,
        instance: part.kind === "instance",
      })),
      others,
      icons: [...onSide("start"), ...onSide("end")].map(({ style }) => style),
      // The flow ends with the last part after the label, else the last end icon, else the label, else
      // the last start icon or part.
      last:
        flowingAfter.at(-1)?.cascade.style ??
        onSide("end").at(-1)?.style ??
        (label === undefined
          ? (onSide("start").at(-1)?.style ?? flowingBefore.at(-1)?.cascade.style)
          : undefined),
      labelBeforeLast:
        label !== undefined &&
        order.length > 2 &&
        flowingBefore.length + others.indexOf(label) === order.length - 2,
    },
    {
      sizing,
      limits,
      inside,
      markers,
      lineFits: cascade.measured?.lineFits === true,
      trackFits: cascade.measured?.trackFits === true,
      freeAlongMain: cascade.measured?.freeAlongMain === true,
      fitsAlongMain: cascade.measured?.fitsAlongMain === true,
      tableTiles: cascade.measured?.tableTiles === true,
      grid: {
        hugs: cascade.measured?.gridHugs ?? [],
        holds: cascade.measured?.gridHolds ?? [],
        widest: cascade.measured?.gridWidest ?? [],
        tallest: cascade.measured?.gridTallest ?? [],
        items: cascade.measured?.gridItems,
        places: flowing.map((part) => part.cascade.measured?.gridItem),
      },
      outOfFlow: shown.length - flowing.length + placedIcons.length,
    }
  );
  const { layout } = flow;
  // An icon's margins draw once the layout says whether the box is a flex box.
  const drawIcons = (side: IconSlot["side"]): readonly DrawnIcon[] =>
    onSide(side).map(({ style, icon, key, at }) => {
      const drawn = wrapIconMargins(style, icon, layout, context.variables);
      scope.drawn?.note(at, key, drawn.icon);
      return { style, name: icon.name, ...drawn };
    });
  const start = drawIcons("start");
  const end = drawIcons("end");
  // A class that spaces every child but the last draws as the item spacing only where each element
  // child is a part in the row's flow with no margin of its own, which would beat the class's
  // `:where()`, beside no icon or text, and the column gap that wins adds nothing to it.
  const columnGap = winningLonghand(reader, "column-gap");
  const spacedRow =
    layout.flex &&
    layout.direction === "HORIZONTAL" &&
    elementChildren === flowing.length &&
    others.length === 0 &&
    gapPixels(columnGap) === 0 &&
    flowing.every(({ cascade: { style } }) => !style.has("margin-left") && !style.has("margin-right"));
  const spaced = cascade.spaceChildren(
    elementChildren,
    spacedRow ? negativeRowSpacing(context.variables) : undefined
  );
  if (spaced !== undefined && columnGap !== undefined) {
    reader.mark(columnGap.declaration, "dropped", ZERO_GAP_BESIDE_MARGINS, []);
  }
  const partLayer = ({ name, cascade: { style, elementTag, measured } }: ShownPart): RowLayer => ({
    kind: "part",
    name,
    share: partShare(style),
    style,
    tag: elementTag,
    underMaxWidth: measured?.underMaxWidth === true,
  });
  const iconLayer = ({ name, share, style }: DrawnIcon): RowLayer => ({
    kind: "icon",
    name,
    share,
    style,
    tag: undefined,
    underMaxWidth: false,
  });
  const holder: Holder = {
    style: reader,
    layout,
    sizing,
    limits,
    extent,
    layers: [
      ...flowingBefore.map(partLayer),
      ...start.map(iconLayer),
      ...(label === undefined
        ? []
        : [
            {
              kind: "label" as const,
              name: label.name,
              share: UNREAD_SHARE,
              style: undefined,
              tag: undefined,
              underMaxWidth: false,
            },
          ]),
      ...end.map(iconLayer),
      ...flowingAfter.map(partLayer),
    ],
    widthCap: room.widthCap,
    unbounded: room.unbounded,
    widthKnown: known.horizontal,
    oneFlexLine: cascade.measured?.oneFlexLine === true && longhandValue(reader, "flex-wrap") === "wrap",
    underMaxWidth: cascade.measured?.underMaxWidth === true,
  };
  const growth = readItemSizing(
    holder,
    flowing.map((part) => part.cascade.style),
    {
      underMaxHeight: cascade.measured?.underMaxHeight,
      itemsAtContent: cascade.measured?.itemsAtContent === true,
      labelOnly: flowing.map(holdsOnlyLabel),
      awaitsLine: room.awaitsLine,
    },
    isPlainBlock(reader, markers)
  );
  const growing = growth?.kind === "fills" ? growth.place : undefined;
  const centred = growth?.kind === "centred" ? growth : undefined;
  // An absolute part that ends the row draws in flow there where the row's end padding keeps its room.
  const last = shown.at(-1);
  const inFlowEnd =
    last?.kind === "frame" &&
    last.pseudo !== true &&
    holder.layers.length === flowing.length &&
    endsInFlow(
      {
        style: reader,
        layout,
        layers: flowing.length,
        endsFlush: growing !== undefined || sizing.horizontal.kind === "hug",
      },
      last.cascade.style
    )
      ? last.cascade.style
      : undefined;
  const fitsOneLine = cascade.measured?.fitsOneLine;
  const oneLine = wrapsOnOneLine(holder);
  const grower = growing === undefined ? undefined : flowing[growing];
  readWraps(
    holder,
    grower === undefined ? undefined : { name: grower.name, style: grower.cascade.style },
    oneLine ? ONE_FLEX_LINE : fitsOneLine
  );
  const lines = oneLine || (longhandValue(reader, "flex-wrap") ?? "nowrap") === "nowrap" ? "one" : "several";
  const flush = SIDE_PADDINGS.every((property) => evaluateLength(reader.resolved(property) ?? "0px") === 0);
  const {
    clipsAround: _parent,
    inFlexRow: _row,
    centringBlock: _block,
    siblingFolded: _folded,
    ...own
  } = scope;
  const clipped: MapScope = clips && flush ? { ...own, clipsAround: true } : own;
  const partScope: MapScope =
    layout.flex && layout.direction === "HORIZONTAL" ? { ...clipped, inFlexRow: true } : clipped;
  // A popup that hugs its rows hugs the one that sets its width and fills the others.
  const across = rowsAcross(
    { layout, width: sizing.horizontal, limits },
    flowing.map((part) => part.cascade.measured?.holdsWidest === true)
  );
  const minimum =
    across === undefined ? undefined : rowMinimum(limits.minWidth, room, reader, context.variables);
  // An absolute part, frame or instance, is planned before it maps, so the sizing leaves a frame the
  // length its place stretches it to, and reads its place once it maps. A frame placed by its centre
  // takes that plan, and keeps its plan by its parent's edges to size it and as its fallback.
  const parentBox = { style: reader, positionedBy: box.positionedBy };
  // The box's paddings as its frame reads them, which a part centred on the box or in it compares.
  const [paddingTopRead, paddingRightRead, paddingBottomRead, paddingLeftRead] = [
    "padding-top",
    "padding-right",
    "padding-bottom",
    "padding-left",
  ].map((property) => readNumber(reader.resolved(property) ?? "0px", context.variables));
  const ownPaddings = {
    top: paddingTopRead,
    right: paddingRightRead,
    bottom: paddingBottomRead,
    left: paddingLeftRead,
  };
  const planned = new Map(
    shown.flatMap((part): (readonly [LayerStyle, PartPlan])[] => {
      if (flowing.includes(part)) {
        return [];
      }
      const edges = planPlacement(part.cascade.style, part.kind, {
        parent: reader,
        positionedBy: box.positionedBy,
        parentSpansBlock: part.cascade.measured?.parentSpansBlock === true,
        oneLength: part.cascade.measured?.oneLength ?? new Set(),
        flow: flowing.map((each) => each.cascade.style),
        layers: holder.layers.length,
        paddingBox: paddingBoxOf(absoluteRoom(holder)),
      });
      const plan =
        part.kind === "frame"
          ? framePlan(part.cascade.style, part.pseudo === true ? "by-place" : "anywhere", parentBox, edges)
          : edges;
      // A frame that sets the centring offsets and no other plan places takes its place from them.
      const centred =
        part.kind === "frame" && part.pseudo !== true && (plan === undefined || plan.kind === "refused")
          ? planCentring(
              {
                style: part.cascade.style,
                depth: part.cascade.depth,
                oneLength: new Set(part.cascade.measured?.oneLength ?? []),
              },
              {
                style: reader,
                positionedBy: box.positionedBy,
                depth: cascade.depth,
                sizing,
                clips,
                paddings: ownPaddings,
              },
              scope.centringBlock
            )
          : undefined;
      if (centred !== undefined) {
        return [[part.cascade.style, { kind: "centred", place: centred }]];
      }
      return plan === undefined ? [] : [[part.cascade.style, plan]];
    })
  );
  // A part's style says whether it is absolute, or in the flow and positioned itself.
  const position = (part: ShownPart) => normalizeCss(part.cascade.style.resolved("position") ?? "static");
  // An absolute part CSS paints where Figma's order cannot, as the paint order says, has no place.
  const arrangement = arrangePaint([
    ...before.map((part) => paintedPart(part, position(part))),
    ...others.map((layer) => ({ key: layer.key, placed: false, positioned: false })),
    ...trailing.map((part) => paintedPart(part, position(part))),
  ]);
  const plans = new Map<LayerStyle, PartPlan>(
    shown.flatMap((part) => {
      const plan = planned.get(part.cascade.style);
      if (arrangement.unplaceable.has(part.key)) {
        return [[part.cascade.style, UNPAINTABLE] as const];
      }
      // A lifted part draws last in the block's frame, which the order of its layers must keep.
      if (liftedIn.has(part) && arrangement.order.at(-1) !== part.key) {
        return [[part.cascade.style, PAINTED_OVER] as const];
      }
      if (liftedIn.has(part) && plan?.kind === "planned") {
        return [[part.cascade.style, { ...plan, lifted: true as const }] as const];
      }
      return plan === undefined ? [] : [[part.cascade.style, plan] as const];
    })
  );
  // A pseudo-element the kit draws only by its place, so one with no place draws no layer.
  const unplaced = shown.filter((part) => {
    const kind = plans.get(part.cascade.style)?.kind;
    return part.kind === "frame" && part.pseudo === true && kind !== "planned" && kind !== "pivot";
  });
  for (const part of unplaced) {
    const plan = plans.get(part.cascade.style);
    const why =
      plan?.kind === "refused" || plan?.kind === "pivot-refused"
        ? plan.why
        : "the pseudo-element is not absolute";
    for (const property of part.cascade.style.ownProperties()) {
      part.cascade.style.mark(
        property,
        "unmapped",
        `the kit draws no layer for the pseudo-element: ${why}`,
        []
      );
    }
  }
  const drawn = shown.filter((part) => !unplaced.includes(part));
  // A box plans where it lays out its one part in flow for a part inside it that centres itself on
  // the box (`centringBlock`), and only where that part holds one, so every other box lays out as it
  // would with no plan. The frame lays the part out by its own alignments and paddings, which the
  // plan's refusals leave as the plan reads them.
  const [lone] = flowing;
  const held =
    lone?.kind === "frame" && lone.pseudo !== true && holder.layers.length === 1 ? lone.parts().parts : [];
  const centres = held.some(
    (part) => part.kind === "frame" && part.pseudo !== true && setsCentringOffsets(part.cascade.style)
  );
  const centring =
    lone?.kind !== "frame" ||
    !centres ||
    paddingTopRead === undefined ||
    paddingRightRead === undefined ||
    paddingBottomRead === undefined ||
    paddingLeftRead === undefined
      ? undefined
      : centringBlock({
          style: reader,
          positionedBy: box.positionedBy,
          depth: cascade.depth,
          drawnAs: cascade.path.length === 0 ? "root" : "part",
          flex: layout.flex,
          frame: {
            direction: layout.direction,
            primaryAlign: layout.primaryAlign,
            counterAlign: layout.counterAlign,
            sizing,
            stroke: paint.stroke,
            paddingTop: paddingTopRead,
            paddingRight: paddingRightRead,
            paddingBottom: paddingBottomRead,
            paddingLeft: paddingLeftRead,
          },
          borders,
          inFlow: holder.layers.length,
          placedIcons: placedIcons.length,
          drawn: drawn.map((part) => ({
            style: part.cascade.style,
            positionedBy: part.kind === "frame" ? part.child.positionedBy : undefined,
            framePart: part.kind === "frame" && part.pseudo !== true,
          })),
          centredAlone:
            held.length === 1 &&
            lone.cascade.elementChildren === 1 &&
            lone.child.label?.shownIn(cell) !== true &&
            lone.child.iconsFor(cell).length === 0,
        });
  const drawnBefore = before.filter((part) => !unplaced.includes(part));
  const flowingStyles = flowing.map((each) => each.cascade.style);
  const besideIcon = ({ style, share }: DrawnIcon): BesideLayer => ({ kind: "icon", style, share });
  // A row whose parts set an alignment of their own settles its layers' heights through its flow. The
  // row decides whether it may stretch any part before any part maps, so no part maps awaiting a line
  // the row then refuses.
  const gate =
    flow.self === undefined && hugsToLine(holder)
      ? lineGate(
          holder,
          limits,
          flowing,
          [...start, ...end].map(({ style }) => style),
          scope
        )
      : undefined;
  // A wrapping row that sets its items on one line stretches its parts to that line.
  const lineCount = lines === "one" || setsOneFlexLine(holder) ? "one" : "several";
  // A part that stretches itself across a row that hugs its height takes the row's line. Beside a
  // layer that keeps its own height, an icon, the label, a part the row does not stretch or a frame
  // the open row stretches that maps at its own height, which may set the line, it fills, as
  // `selfStretchedRoom` in `box-room.ts` gives it, and the line checks the fill once the layers map.
  // With no such layer the line picks its height first, as `lineTake` decides, or in a row that settles
  // no line, as a reversed row or one whose parts set their own alignments, the part keeps its height,
  // since a fill alone in the row would draw at no height.
  const hugsDown = layout.flex && layout.direction === "HORIZONTAL" && sizing.vertical.kind === "hug";
  const keepsOwnHeight = (part: ShownPart): boolean => {
    const stretch = lineStretch(holder, part.cascade.style);
    if (stretch !== "unset") {
      return stretch === "none";
    }
    const take =
      gate === "open" && part.kind === "frame" ? lineTake(holder, part, lineCount, gate, scope) : KEEPS;
    return take.kind === "held" && take.setsLine;
  };
  const besideHeight = start.length + end.length > 0 || label !== undefined || flowing.some(keepsOwnHeight);
  const ownTake = (part: ShownPart): OwnTake | undefined =>
    !hugsDown || !flowing.includes(part) || lineStretch(holder, part.cascade.style) !== "own"
      ? undefined
      : besideHeight
        ? "beside"
        : gate === undefined
          ? "unsettled"
          : "line";
  // A part's negative start margin that pulls it into the end margin of the part before it folds
  // into that margin, as a Breadcrumb separator sits after its item.
  const folds = foldSiblingMargins(
    flowingStyles,
    layout.flex &&
      layout.direction === "HORIZONTAL" &&
      normalizeCss(reader.resolved("flex-direction") ?? "row") === "row",
    context.variables
  );
  const fitted = drawn.map((part): FittedPart => {
    const index = flowing.indexOf(part);
    const place =
      index === -1
        ? undefined
        : fitsRowRoom(
            holder,
            flowingStyles,
            index,
            {
              growing,
              frame: part.kind === "frame" && part.pseudo !== true,
              tag: part.cascade.elementTag,
              ownText:
                part.kind === "frame" &&
                part.child.label !== undefined &&
                (part.child.parts ?? []).length === 0 &&
                part.child.iconsFor(cell).length === 0 &&
                part.child.image === undefined,
              layer: layerIndex(index),
              beside: [
                ...start.map(besideIcon),
                ...(label === undefined ? [] : [{ kind: "label" } as const]),
                ...end.map(besideIcon),
              ],
            },
            context.variables
          );
    const fits = place !== undefined;
    const inFlow = (): Room => {
      const inside = roomInside(holder, layerIndex(index));
      const room = rowRoom(inside, across?.[index], minimum);
      if (fits) {
        return fittingRoom(holder, layerIndex(index), room);
      }
      return index === growing ? growingRoom(holder, layerIndex(index), room) : room;
    };
    const own = ownTake(part);
    // How the part takes the line of a row that hugs its height, as `lineTake` decides before it maps.
    const take =
      index === -1 || gate === undefined
        ? undefined
        : own === "beside"
          ? KEEPS
          : lineTake(holder, part, lineCount, gate, scope);
    const unsettled = own === "unsettled";
    if (unsettled) {
      markWinning(part.cascade.style, "align-self", "unmapped", UNSETTLED_OWN_LINE);
    }
    // A layer its auto margins centre takes them as zero in the width it may hug up to (CSS Sizing 3
    // §2.3), which `centredRoom` in `box-room.ts` gives it. A part that takes the row's line by
    // `lineTake` maps at its own height, and the line settles its stretch.
    const room =
      index === -1
        ? placedRoom(absoluteRoom(holder), part.cascade.style, edgePlanOf(plans.get(part.cascade.style)))
        : holder.layout.centresLone === true
          ? inFlow()
          : unsettled || (take !== undefined && take.kind !== "keeps")
            ? lessMargins(inFlow(), part.cascade.style)
            : selfStretchedRoom(
                holder,
                part.cascade.style,
                lessMargins(inFlow(), part.cascade.style),
                own === "beside" && gate === "open" ? lineCount : lines,
                own === undefined ? "now" : "after-line"
              );
    const styles = flowing.map((each) => each.cascade.style);
    // The one layer of a box leaves the box its size when it hides: a box fixed or filling on both
    // axes keeps it, and one that hugs is drawn at the layer's literal size with its literal insets.
    const hugs = (axis: "horizontal" | "vertical") => sizing[axis].kind === "hug";
    const keepsRoom: KeptRoom =
      index === -1 ||
      holder.layers.length !== 1 ||
      (["horizontal", "vertical"] as const).some(
        (axis) => hugs(axis) && !literalInsets(reader, borders, axis)
      )
        ? { kind: "none" }
        : {
            kind: "kept",
            hugs: {
              horizontal: hugs("horizontal"),
              vertical: hugs("vertical"),
            },
          };
    const result = mapPart(
      part,
      take?.kind === "fills" && take.grower !== undefined
        ? { ...room, awaitsLine: take.grower.cascade.style }
        : room,
      layout,
      centring !== undefined && part === lone ? { ...partScope, centringBlock: centring } : partScope,
      layout.blocks && adjoinsMargin(styles, index),
      reader,
      // A fixed part sits out of the flow, so its place among the parts is where it shows.
      { index: drawn.indexOf(part), count: drawn.length },
      keepsRoom,
      folds.get(part.cascade.style) ?? NO_FOLD
    );
    // The fill draws the part's fitted width only where nothing in it paints, moves or keeps it wider at the room's.
    const fit =
      place === undefined
        ? undefined
        : { place, drawn: drawsAtRoom(result.layer, room.horizontal.length, context.variables) };
    if (fit?.drawn === false) {
      part.cascade.style.missing("width", "display", UNFITTED);
    }
    // The row's one growing layer is as wide as its least width where that is wider than the row.
    if (
      growth?.kind === "fills" &&
      growth.alone &&
      index === growing &&
      !fitsRoom(result.layer, leastContentWidth(holder, context.variables), context.variables)
    ) {
      part.cascade.style.missing("width", "flex-grow", OVERGROWN);
    }
    return {
      mapped:
        index === centred?.place
          ? withLayer(result, padCentred(result.layer, result.framed === true, centred.padding, variant))
          : result,
      fit,
      line: take === undefined ? undefined : mappedTake(take, part, result),
      own,
    };
  });
  const mapped = fitted.map((each) => each.mapped);
  const drawnWidths = new Map(mapped.map(({ style, width }) => [style, width]));
  // A first part that fits takes the room its row spaces out, as `fitsRowRoom` says.
  const spacedFit = fitted.find((each) => each.fit?.place === "spaced-first")?.fit;
  const parts = settledParts(reader, flow, mapped, scope);
  const missing = unstretched(
    holder,
    flowing.map((part) => part.cascade.style)
  );
  if (missing !== undefined) {
    reader.missing(missing.property, missing.neededBy, missing.detail);
  }
  const clamp = readLineClamp(holder, label);
  const labelSource = labelBox(holder, cascade, label, cell, growing, clips);
  const labelHolder = labelSource.holder;
  const labelScope = (shown: LabelDefinition): LabelScope => {
    const own: LabelScope = {
      cell,
      variables: context.variables,
      context,
      color: textColor,
      clamp,
      variant,
      path: [...cascade.path, shown.key],
      fitsOneLine,
      ellipsisFits: labelSource.ellipsisFits,
      drawnWidths,
      captured: cascade.capturedText(shown.textAttribute?.(cell)),
      textStyle: labelSource.textStyle,
      runs: shown.textAttribute?.(cell) === undefined ? cascade.textRuns(shown.key) : undefined,
    };
    // A TEXT value gave the label other characters in place, so its layout follows its variant's.
    return shown === box.label || box.label === undefined
      ? own
      : { ...own, variantCharacters: labelCharacters(box.label, cell) };
  };
  const placed = label === undefined ? undefined : mapLabel(labelHolder, label, labelScope(label));
  // A label whose element fills the room the row leaves it takes all the room there is, so the row's
  // alignment shows only where its layers overflow it, and an unset one packs them at the start
  // there, as a collapsed Sidebar row keeps its icon at its start.
  const packsAtStart = labelHolder !== holder && labelHolder.sizing.horizontal.kind === "fill";
  if (placed === undefined) {
    readWithoutLabel(reader);
  }
  const space =
    label === undefined || placed === undefined
      ? undefined
      : spaceBeforeLabel(holder, label, placed.layer, start.length, variant);
  // An absolute part first in the DOM ends the row in flow where the row ends flush: one layer grows,
  // the row hugs, or the label fills.
  const leadingEnd =
    leading !== undefined &&
    endsBesideLabel(
      {
        style: reader,
        layout,
        layers: holder.layers.length,
        endsFlush:
          growing !== undefined ||
          sizing.horizontal.kind === "hug" ||
          placed?.layer.sizing.horizontal.kind === "fill",
      },
      leading.cascade.style,
      huggedWidth(mapped[drawn.indexOf(leading)]?.layer)
    )
      ? leading.cascade.style
      : undefined;
  const endInFlow = inFlowEnd ?? leadingEnd;
  const after: readonly ChildLayerSpec[] = [
    ...start.map(({ layer }) => layer),
    ...(placed === undefined ? [] : [placed.layer]),
    ...end.map(({ layer }) => layer),
  ];
  // The line checks the fill of a part that fills beside a layer that keeps its height, in a row
  // whose gate refuses its line too, as Toolbar's separator fills.
  const checksFill = (own: OwnTake | undefined, layer: ChildLayerSpec) =>
    own === "beside" && layer.kind !== "icon" && layer.sizing.vertical.kind === "fill";
  const gateRefusal =
    gate === "refused" ? unreadLine : gate === "unmapped-margins" ? unmappedMarginsLine : undefined;
  // A row whose gate refuses its line refuses each part the row stretches, which then keeps its own
  // height, so the line checks only the fill of a part that stretches itself against those heights.
  const rowStretched = fitted.filter(
    ({ mapped: { style, layer }, line, own }) =>
      !outOfFlow(style) && !checksFill(own, layer) && line !== undefined && line.kind !== "keeps"
  );
  const lineLayers = [
    ...fitted.flatMap(({ mapped: { style, layer, stacked }, line, own }) =>
      outOfFlow(style)
        ? []
        : [
            {
              layer,
              take: checksFill(own, layer)
                ? ("fills" as const)
                : gateRefusal === undefined
                  ? (line?.kind ?? "keeps")
                  : ("keeps" as const),
              drawn: layer.kind === "instance" && layer.sizing.vertical.kind === "hug" ? stacked : undefined,
              setsLine: layer.kind !== "instance" && (line?.kind !== "held" || line.setsLine),
            },
          ]
    ),
    ...after.map((layer) => ({ layer, take: "keeps" as const, drawn: undefined, setsLine: true })),
  ];
  const lined = settleLine(lineLayers, context.variables, context.modes ?? []);
  const lineRefusal = lined.kind === "refused" ? (gateRefusal ?? unsettledLine)(lined.names) : undefined;
  const refusal =
    gateRefusal !== undefined && rowStretched.length > 0
      ? gateRefusal(rowStretched.map(({ mapped: { layer } }) => layer.name))
      : lineRefusal;
  // A row that sets its stretch notes it on its own declaration, which the flow left unread.
  if (refusal !== undefined && longhandValue(reader, "align-items") === undefined) {
    reader.missing("align-items", "display", refusal);
  }
  // A part that stretches itself across a row that hugs its height draws as the line settles. One
  // that fills beside a layer that keeps its height fills to the height the row's other layers set,
  // and keeps its own height where the line refuses it.
  const prefilled = new Set<string>();
  for (const { mapped, own } of fitted) {
    if (own === "line") {
      readOwnStretch(mapped.style, refusal);
    } else if (own === "beside" && checksFill(own, mapped.layer) && lineRefusal !== undefined) {
      prefilled.add(mapped.layer.key);
      readOwnStretch(mapped.style, lineRefusal);
    } else if (own === "beside") {
      readOwnStretch(mapped.style, mapped.layer.sizing.vertical.kind === "fill" ? undefined : SEVERAL_LINES);
    }
  }
  if (layout.stretchUnread === true) {
    const breaks =
      lineCount === "several" && flowing.some((part) => lineStretch(holder, part.cascade.style) === "unset");
    // A row that settles no line, as one of a fixed height or one that fills, draws the stretch only
    // where each part it stretches maps filling down, and where no part it may stretch sets a height
    // the build does not read.
    const unfilled =
      gate === undefined &&
      fitted.some(
        ({ mapped: { style, layer } }) =>
          flowing.some((part) => part.cascade.style === style) &&
          ((lineStretch(holder, style) === "unset" && layer.sizing.vertical.kind !== "fill") ||
            (selfAlignment(style) === "defers" && heightUnread(style)))
      );
    readStretch(reader, refusal ?? (breaks ? SEVERAL_LINES : unfilled ? UNFILLED_STRETCH : undefined));
  }
  const stretchedToLine = lined.kind === "settled" ? lined.stretched : new Set<string>();
  // A column whose part grows down it fills with that part where the row stretches it, and its part
  // keeps its own height otherwise.
  const growers = new Map(
    fitted.flatMap(({ mapped: { layer }, line }) => {
      if (line === undefined || line.kind === "keeps" || line.grower === undefined) {
        return [];
      }
      const grows = line.kind === "fills" && stretchedToLine.has(layer.key);
      readLineGrowth(line.grower.cascade.style, grows ? "fills" : "hugs");
      return grows ? [[layer.key, line.grower.key] as const] : [];
    })
  );
  // The copy of each frame a refused line turns back to its own height, by the frame it replaces.
  const unfilled = new Map<ChildLayerSpec, FrameLayerSpec | InstanceLayerSpec>();
  const linedLayer = (layer: FrameLayerSpec | InstanceLayerSpec) => {
    const stretched = prefilled.has(layer.key)
      ? unfilledDown(layer, scope.drawn, unfilled)
      : stretchedLayer(layer, stretchedToLine);
    const grower = growers.get(layer.key);
    return stretched.kind === "frame" && grower !== undefined
      ? { ...stretched, children: stretched.children.map((child) => grownDown(child, grower, scope.drawn)) }
      : stretched;
  };
  for (const { at, key, icon } of placedIcons) {
    scope.drawn?.note(at, key, icon);
  }
  // The display reads once the layers are known, since a grid maps only around one item.
  const textBlock = readDisplay(reader, order, label?.name, layout, clamp, {
    width: across === undefined ? sizing.horizontal : FILL_ACROSS,
    inside,
    markers,
    inlineRow: cascade.measured?.inlineRow === true,
    stacked: stack !== undefined,
  });
  const width = fixedLength(sizing.horizontal);
  // Separators that cancel a column's padding move the padding onto sections around the runs between them.
  const bleed = readBleed(
    {
      style: reader,
      layout,
      clips: clips || (scope.clipsAround === true && sizing.horizontal.kind === "fill"),
      drawsOthers: after.length > 0,
    },
    parts,
    context.variables
  );
  const sections = bleed.kind === "sections" ? bleed : undefined;
  const folding: FoldingBox = {
    paints: paintsAnything(paint),
    hugs: {
      horizontal: sizing.horizontal.kind === "hug",
      vertical:
        sizing.vertical.kind === "hug" &&
        known.vertical &&
        limits.minHeight === undefined &&
        limits.maxHeight === undefined &&
        !declaresHeight(reader),
    },
    inFlexRow: scope.inFlexRow === true,
    siblingFolded: scope.siblingFolded ?? NO_FOLD,
    placesAbsolute: shown.some(
      (part) => normalizeCss(part.cascade.style.raw("position") ?? "") === "absolute"
    ),
  };
  // Rows that share a translate across move a column's content box, or a wrapper carries it up.
  const shared =
    layout.direction === "VERTICAL" && sections === undefined && endInFlow === undefined
      ? sharedTranslate(
          flowing.map((part) => part.cascade.style),
          scope.translates
        )
      : undefined;
  const moved = shared && foldTranslate(reader, shared, context.variables);
  if (shared !== undefined && moved === undefined && !folding.paints && !clips && flush) {
    scope.translates.set(reader, shared);
  }
  const paddingLeft =
    sections?.paddingLeft ??
    moved?.left ??
    foldNegativeMargin(reader, "left", folding, context.variables) ??
    number("padding-left", "paddingLeft") ??
    ZERO;
  const paddingRight =
    sections?.paddingRight ??
    (endInFlow === undefined
      ? (moved?.right ??
        foldNegativeMargin(reader, "right", folding, context.variables) ??
        number("padding-right", "paddingRight"))
      : padToOffset(reader, endInFlow, context.variables)) ??
    ZERO;
  const placement = placeParts(
    {
      style: reader,
      layout,
      layers: holder.layers.length,
      size: { width, stroke: paint.stroke, paddingLeft, paddingRight },
      positionedBy: box.positionedBy,
    },
    parts.map((part) => {
      const lined = withLayer(part, linedLayer(part.layer));
      const border = unfilled.get(part.border);
      return border === undefined ? lined : { ...lined, border };
    }),
    endInFlow,
    plans
  );
  for (const { source, layer, border } of placement.placed) {
    // Each part's border box is drawn where placement leaves it.
    scope.drawn?.note(source.part.at, source.part.key, border);
    // Placement gives an absolute instance a new layer, which paints what the layer it replaces does,
    // and the instance a placement wrapper holds paints it too.
    const before = source.layer;
    const drawn = before.kind === "instance" && layer !== before ? scope.painted.resolve(before) : undefined;
    const [held] = layer.kind === "frame" ? layer.children : [layer];
    if (held?.kind === "instance" && drawn?.kind === "frame") {
      scope.painted.note(held, drawn);
    }
  }
  const placedLayers = placement.placed.map(({ layer }) => layer);
  // A Figma grid spaces its tracks by its own gaps, which `readGrid` reads.
  const grid =
    layout.grid === undefined
      ? undefined
      : readGrid(
          reader,
          layout.grid,
          flowing.map((part) => part.cascade.style),
          context.variables
        );
  // A row spaces its layers by `column-gap` and a column, a grid in one column included, by `row-gap`
  // (CSS Box Alignment 3 §8.1), each from the declaration that wins it, a `gap` or the longhand. A box
  // whose gaps separate nothing, as a block or a table row, spaces its layers by none.
  const reach = gapReach(reader);
  const separates = reach === "items";
  // A multi-column box's gap separates its columns, which the kit does not draw, so it stays unmapped,
  // and so does a gap beside a `display` the build does not read.
  if (reach === "nothing" && !makesColumns(reader)) {
    for (const longhand of ["row-gap", "column-gap"]) {
      const inert = winningLonghand(reader, longhand);
      if (inert !== undefined) {
        reader.mark(inert.declaration, "dropped", INERT_GAP, []);
      }
    }
  }
  const spacing = separates
    ? winningLonghand(reader, layout.direction === "HORIZONTAL" ? "column-gap" : "row-gap")
    : undefined;
  const itemSpacing =
    (grid === undefined ? undefined : ZERO) ??
    (centred === undefined ? undefined : foldGap(reader)) ??
    space ??
    spaced ??
    (spacing === undefined
      ? undefined
      : readLonghand(
          reader,
          spacing,
          (value) => readNumber(value, context.variables),
          describeNumber,
          reader.feed("itemSpacing")
        )) ??
    ZERO;
  const counterAlign =
    placed?.counterAlign ??
    centresBesideSpan(layout, sizing.horizontal, flowing, (part) => mapped[drawn.indexOf(part)]?.layer) ??
    (textBlock ? blockLineAlign(layout, sizing, limits) : layout.counterAlign);
  // The parts before the label sit first, sectioned where separators cancel the box's padding, and
  // the parts after the label last.
  const first = placedLayers.slice(0, drawnBefore.length);
  const laid: readonly ChildLayerSpec[] = [
    ...(sections === undefined
      ? first
      : sectioned(reader, first, sections, {
          itemSpacing,
          counterAlign,
          hugs: new Set(
            flowing.flatMap((part, index) => (across?.[index]?.kind === "hug" ? [part.key] : []))
          ),
        })),
    ...after,
    ...placedLayers.slice(drawnBefore.length),
    ...placedIcons.map(({ icon }) => icon),
  ];
  const joined = joinFlushLayers(
    reader,
    layout,
    flowing.map((part) => ({ key: part.key, style: part.cascade.style })),
    laid,
    counterAlign
  );
  // A row whose first part's auto margin ends the others, or whose last part's starts them, draws
  // them in a frame of their own.
  const children =
    layout.restAt === undefined
      ? joined
      : drawRest(reader, joined, { itemSpacing, counterAlign }, sizing.vertical, layout.restAt);
  // A row spaced around a first part that fits packs at its start, and where a fill does not draw
  // that part, the row's spacing stays unmapped with it.
  const unspaced =
    spacedFit === undefined ? spacesNothingOut(layout, placement.primaryAlign, children) : "fits";
  if (spacedFit?.drawn === false) {
    markWinning(reader, "justify-content", "unmapped", UNFITTED);
  } else if (layout.spaceBetweenUnread === true) {
    readSpaceBetween(reader, unspaced);
  }
  let laidOut: BoxSpec = {
    direction: grid === undefined ? layout.direction : "GRID",
    // A box whose one layer hides keeps the length that layer holds, which Figma's auto layout would
    // give back where the box hugs it.
    sizing: children.some((child) => child.kind === "frame" && child.hidden === true)
      ? heldSizing(reader, { sizing, limits, borders }, children)
      : sizing,
    limits,
    clips,
    paddingTop:
      foldNegativeMargin(reader, "top", folding, context.variables) ??
      number("padding-top", "paddingTop") ??
      ZERO,
    paddingRight: sections === undefined ? paddingRight : ZERO,
    paddingBottom:
      foldNegativeMargin(reader, "bottom", folding, context.variables) ??
      number("padding-bottom", "paddingBottom") ??
      ZERO,
    paddingLeft: sections === undefined ? paddingLeft : ZERO,
    itemSpacing,
    // A native control's placement of its label wins over the box's own alignment.
    primaryAlign:
      placed?.primaryAlign ??
      (centred === undefined ? undefined : "SPACE_BETWEEN") ??
      (packsAtStart ||
      leavesRoomAtEnd(layout, sizing, placement.primaryAlign, children) ||
      unspaced !== undefined
        ? "MIN"
        : placement.primaryAlign),
    counterAlign,
    cornerRadius: ZERO,
    ...paint,
    opacity: opacity ?? 1,
    children,
  };
  if (aspectLock !== undefined) {
    laidOut = { ...laidOut, aspectLock };
  }
  // The corners read last, since a radius per corner can take its side's least length from the box
  // as laid out.
  const corner = readCorner(
    reader,
    {
      sizing,
      held: heldSizing(reader, { sizing, limits, borders }, children),
      leastWidth: leastHugWidth(laidOut, context.variables),
      holdsCorners: cascade.measured?.cornersFit === true,
      logical: logicalSidesOf(reader, "corners", cascade.measured?.otherFlow ?? "unmeasured"),
      leastHeight: boxHeightBounds(
        grid === undefined ? laidOut : { ...laidOut, grid: keyedCells(grid, children) },
        context.variables
      ).min,
      limits: limitsRead ? limits : undefined,
    },
    context.variables
  );
  laidOut = { ...laidOut, cornerRadius: corner ?? ZERO };
  // A grid frame aligns MIN, the one value Figma takes on a grid, and places its items by their cells.
  const mappedBox: BoxSpec =
    grid === undefined
      ? laidOut
      : { ...laidOut, primaryAlign: "MIN", counterAlign: "MIN", grid: keyedCells(grid, children) };
  const stacks = mapped.map(({ stacked, style, paints }) => ({
    layer: scope.painted.resolveBox(stacked),
    style,
    paints,
  }));
  const firstOnTop = layout.blocks && stacksFirstOnTop(reader, stacks);
  // Each placed layer paints where CSS paints it among the in-flow ones, whose flow order stays. A box
  // that paints its first layer on top reads its order the other way round, so it keeps the markup's.
  const positioned = new Set(
    flowing.flatMap((part) => (POSITIONED_IN_FLOW.has(position(part)) ? [part.key] : []))
  );
  const painting = arrangePaint(
    children.map((child) => ({
      key: child.key,
      placed: outOfLayout(child),
      positioned: positioned.has(child.key),
    }))
  );
  const ordered =
    firstOnTop || painting.unplaceable.size > 0 ? children : inPaintOrder(children, painting.order);
  readRaisedLevels(
    drawn.map((part) => ({
      key: part.key,
      paintsLast: part.cascade.measured?.paintsLast === true,
      style: part.cascade.style,
    })),
    { order: ordered.map(({ key }) => key), firstOnTop }
  );
  readLiftedLast(
    drawn
      .filter((part) => liftedIn.has(part) && plans.get(part.cascade.style)?.kind === "planned")
      .map((part) => ({ key: part.key, style: part.cascade.style })),
    { order: ordered, firstOnTop }
  );
  const painted: BoxSpec = { ...mappedBox, children: ordered };
  const stacked: BoxSpec = firstOnTop ? { ...painted, firstOnTop: true } : painted;
  // The fill moves onto a layer inside the border once the layers are in paint order, beneath them.
  const corners = corner === undefined && setsCorner(reader) ? "unread" : "read";
  return {
    box: stacked,
    borders,
    clip:
      paddingBox === undefined
        ? (unclipped) => unclipped
        : (unclipped, edges) =>
            drawPaddingBoxFill(
              reader,
              unclipped,
              { insets: paddingBox, corners, edges },
              context.variables,
              context.modes ?? []
            ),
  };
}

/** A part as the paint order reads it: absolute, or in the flow and positioned itself. */
function paintedPart(part: ShownPart, position: string): PaintedLayer {
  return { key: part.key, placed: position === "absolute", positioned: POSITIONED_IN_FLOW.has(position) };
}

/** The parent's padding box lengths an absolute part's percentages take, where the room knows them. */
function paddingBoxOf(room: Room) {
  const length = ({ percent }: Room["horizontal"]) => (percent.kind === "length" ? percent.value : undefined);
  return { horizontal: length(room.horizontal), vertical: length(room.vertical) };
}

/** The positions of an in-flow box that is positioned, which paints among the absolute ones. */
const POSITIONED_IN_FLOW: ReadonlySet<string> = new Set(["relative", "sticky"]);

/**
 * Whether a flex row with no `justify-content` has room beside its layers, so CSS packs them at its
 * start (CSS Box Alignment 3 §5.1.3: `normal` acts as `stretch`, which acts as `flex-start` in a flex container), where the
 * unset alignment {@link readFlow} gives a row centers them. Such a row is a fixed length or fills
 * its parent, no layer in its flow fills the row, and one hugs its content, as Select's item text
 * hugs its label. A row that fills its parent, where every in-flow layer has a fixed width and none is a direct icon
 * layer, packs them at its start too, as Data table filter's bar sets its Trigger at the start of its 768px row. A row that hugs its
 * layers or holds one that fills it draws alike at either alignment, and so may a fixed row of fixed
 * layers, as a Radio's 16px indicator overflows the 14px content box of its 16px circle, so those
 * keep their own.
 *
 * @param layout - The row's layout.
 * @param sizing - The row's sizing.
 * @param aligned - The alignment the row's placement gives it, which a translate may have moved.
 * @param children - The row's layers.
 * @returns True where the row packs its layers at its start.
 */
function leavesRoomAtEnd(
  layout: Layout,
  sizing: SizingSpec,
  aligned: PrimaryAlignSpec,
  children: readonly ChildLayerSpec[]
): boolean {
  const flowing = children.filter((child) => !outOfLayout(child));
  return (
    layout.flex &&
    layout.direction === "HORIZONTAL" &&
    layout.justify === "unset" &&
    aligned === layout.primaryAlign &&
    sizing.horizontal.kind !== "hug" &&
    flowing.every((child) => child.kind === "icon" || child.sizing.horizontal.kind !== "fill") &&
    (flowing.some((child) => child.kind !== "icon" && child.sizing.horizontal.kind === "hug") ||
      (sizing.horizontal.kind === "fill" &&
        flowing.length > 0 &&
        flowing.every((child) => child.kind !== "icon" && child.sizing.horizontal.kind === "fixed")))
  );
}

/**
 * Whether a flex box that spaces its layers out between its ends has no free space to share out
 * between two layers, so `space-between` packs its layers at the start with the gap between them
 * (CSS Box Alignment 3 §5.3, §8):
 *
 * - It holds one layer in its flow, which `space-between` places as `flex-start` does, as Select
 *   field's heading row holds its lone label.
 * - It holds a layer that fills it along its direction, which takes the free space (CSS Flexbox 1
 *   §9.7), as Select field's filling trigger packs its growing value and its caret. Figma's
 *   SPACE_BETWEEN would drop the gap beside a filling layer (PV), so the box draws MIN with its gap.
 *
 * A layer a BOOLEAN hides stays in the flow here, since the property shows it again, and SPACE_BETWEEN
 * packs the lone visible layer at the start while it is hidden (W5-P1).
 *
 * @param layout - The box's layout.
 * @param aligned - The alignment the box's placement gives it.
 * @param children - The box's layers.
 * @returns Why the box packs its layers at its start, or undefined where it spaces them out.
 */
function spacesNothingOut(
  layout: Layout,
  aligned: PrimaryAlignSpec,
  children: readonly ChildLayerSpec[]
): UnspacedReason | undefined {
  if (!layout.flex || aligned !== "SPACE_BETWEEN") {
    return undefined;
  }
  const along = layout.direction === "HORIZONTAL" ? "horizontal" : "vertical";
  const flowing = children.filter((child) => !outOfLayout(child));
  if (flowing.length < 2) {
    return "lone";
  }
  return flowing.some((child) => child.kind !== "icon" && child.sizing[along].kind === "fill")
    ? "grows"
    : undefined;
}

/** How the coverage table names a `flex-wrap` that {@link wrapsOnOneLine} reads. */
const ONE_FLEX_LINE =
  "the capture measured the row's items on one line in every mode, where forcing nowrap moves none of them, so CSS collects them into one line (CSS Flexbox 1 §9.3 step 1) and align-content stretches it to the row's height (§9.4), as a row that does not wrap lays them out, and a Figma row never wraps";

/** The `align-content` values that stretch a wrapping row's lines to its height, `normal` among them (CSS Box Alignment 3 §5.1). */
const STRETCHES_LINES: ReadonlySet<string> = new Set(["", "normal", "stretch"]);

/**
 * Whether a wrapping flex row sets its items on one line (CSS Flexbox 1 §9.3 step 1): the capture
 * measured them there in every mode (`oneFlexLine`), or the row hugs its width with nothing bounding
 * it, as {@link hugsUncapped} says, so it is as wide as its items' max-content widths (CSS Sizing 3
 * §5.1). A `w-fit` row, as Toolbar's bar, leaves no room past its last item, short of the clearance
 * `oneFlexLine` needs, so the capture never records that fact on it. `wrap-reverse` stacks its line
 * from the row's bottom, which the build does not read.
 *
 * @param holder - The box.
 * @returns True where the row sets its items on one line.
 */
function setsOneFlexLine(holder: Holder): boolean {
  const { style, layout } = holder;
  return (
    holder.oneFlexLine ||
    (layout.flex &&
      layout.direction === "HORIZONTAL" &&
      longhandValue(style, "flex-wrap") === "wrap" &&
      hugsUncapped(holder))
  );
}

/**
 * Whether a wrapping flex row lays its items out as a row that does not wrap: it sets them on one
 * line, as {@link setsOneFlexLine} says. A wrapping row sizes that line to its items, and
 * `align-content: normal`, which stretches in a flex container, grows it to the row's definite inner
 * height (§9.4, "Handle 'align-content: stretch'"), the one line a row that does not wrap has (§9.4
 * step 15). So the row must be of a fixed height and leave `align-content` stretching. Its items then
 * stretch and centre across as they do in a row that does not wrap. A narrower row may break a line
 * in CSS, where a Figma row clips, which is a known limit.
 *
 * @param holder - The box.
 * @returns True where the row lays its items out as a row that does not wrap.
 */
function wrapsOnOneLine(holder: Holder): boolean {
  const { style, layout, sizing } = holder;
  return (
    setsOneFlexLine(holder) &&
    layout.flex &&
    layout.direction === "HORIZONTAL" &&
    sizing.vertical.kind === "fixed" &&
    STRETCHES_LINES.has(longhandValue(style, "align-content") ?? "")
  );
}

/**
 * Read a flex row's `flex-wrap` where the row never breaks a line. A wrapping row breaks a line only
 * where its layers overflow it (CSS Flexbox 1 §9.3), while a Figma row never wraps.
 *
 * - A row whose one layer grows sets that layer on its one line, since a line holds at least one
 *   item (CSS Flexbox 1 §9.3 step 1).
 * - A row that hugs its width with nothing bounding the width CSS gives it lays its layers out on one
 *   line, so it never runs out of room, as {@link hugsUncapped} says.
 * - A row with no layer that grows, which the capture measured on one line, drops it with that
 *   measurement, as {@link BoxDefinition.fitsOneLine} says.
 *
 * Any other row with a layer that grows keeps its `flex-wrap` unmapped, naming the layer and its
 * minimum. CSS sets that layer on a line at its flex base size clamped by its minimum (§9.2), so a
 * minimum wider than the room the others leave breaks the line. No measurement rules that out. The
 * capture measures one line in its cell's mode, where a minimum that grows with density, such as
 * 16px dense and 64px comfortable, still fits, and it reads a second line that a negative margin
 * lifts over the first as one line. A row with no layer that grows and no measurement stays unread,
 * so it lands unmapped. Where it drops, so does the `row-gap` beside it, which spaces lines the row
 * never breaks into.
 *
 * @param holder - The box.
 * @param grower - The box's layer that grows, as `readGrowth` found it: its name and style.
 * @param fitsOneLine - The measurement that the row's layers fit on one line, or undefined. It drops
 *   the wrap only in a row with no layer that grows.
 */
function readWraps(
  holder: Holder,
  grower: { readonly name: string; readonly style: LayerStyle } | undefined,
  fitsOneLine: string | undefined
): void {
  const { style, layout } = holder;
  if (!layout.flex) {
    return;
  }
  // A flex box that does not wrap is single-line (CSS Flexbox 1 §6), so the gap that spaces its lines,
  // `row-gap` in a row and `column-gap` in a column (CSS Box Alignment 3 §8.1), has none to space,
  // whichever declaration sets the wrap, `flex-wrap` or `flex-flow`. A declaration that wins the other
  // gap too, as a whole `gap`, keeps what the box's spacing makes of it.
  const horizontal = layout.direction === "HORIZONTAL";
  const lines = winningLonghand(style, horizontal ? "row-gap" : "column-gap");
  const wrap = winningLonghand(style, "flex-wrap");
  if (
    lines !== undefined &&
    lines.declaration !== winningLonghand(style, horizontal ? "column-gap" : "row-gap")?.declaration &&
    (wrap === undefined || wrap.value === "nowrap")
  ) {
    style.mark(lines.declaration, "dropped", SINGLE_LINE_GAP, []);
  }
  // A shorthand that sets the wrap or the lines' alignment of a box that may wrap notes the part the
  // build does not read as unmapped, as the longhand left unread lands. `readFlow` reads a
  // `flex-flow`'s direction and a `place-content`'s `justify-content`, which would note it whole.
  const wraps = wrap !== undefined && wrap.value !== "nowrap";
  const lineAlign = winningLonghand(style, "align-content");
  if (wraps && lineAlign !== undefined && lineAlign.declaration !== "align-content") {
    noteUnread(style, lineAlign);
  }
  const wrapUnread = () => {
    if (wraps && wrap.declaration !== "flex-wrap") {
      noteUnread(style, wrap);
    }
  };
  if (!horizontal) {
    wrapUnread();
    return;
  }
  const detail =
    grower !== undefined && holder.layers.length === 1
      ? "the row's one layer grows, and a line holds at least one item (CSS Flexbox 1 §9.3 step 1), so the row breaks no line, and a Figma row never wraps"
      : hugsUncapped(holder)
        ? "the row hugs its layers and nothing bounds the width CSS gives it, so it never runs out of room to break a line, and a Figma row never wraps"
        : grower === undefined
          ? fitsOneLine
          : undefined;
  const note: CoverageNote | undefined =
    detail !== undefined
      ? { outcome: "dropped", detail }
      : grower === undefined
        ? undefined
        : { outcome: "unmapped", detail: breaksBeside(grower) };
  if (note === undefined) {
    wrapUnread();
    return;
  }
  // A `flex-flow` that leaves the row unwrapped reads through its direction, as `readFlow` reads it.
  if (wraps) {
    readWinning(
      style,
      "flex-wrap",
      (value) => (value === "wrap" ? value : undefined),
      () => note,
      []
    );
  }
  // `row-gap` spaces the lines a wrapping row breaks into (CSS Box Alignment 3 §8.1), so a row on one
  // line leaves it nothing to space.
  if (wraps && detail !== undefined && lines !== undefined) {
    style.mark(
      lines.declaration,
      "dropped",
      `the row sets its layers on one line, as ${detail}, so no gap between lines shows`,
      []
    );
  }
}

/**
 * Note the part of a shorthand's value that sets a longhand the build does not read as unmapped.
 *
 * @param style - The box's style.
 * @param winner - The longhand's winner, a shorthand.
 */
function noteUnread(style: LayerStyle, winner: LonghandWinner): void {
  readLonghand(
    style,
    winner,
    (): string | undefined => undefined,
    () => ({ outcome: "unmapped", detail: "" }),
    []
  );
}

/**
 * Why a wrapping row's `flex-wrap` stays unmapped beside its layer that grows: CSS collects items
 * into a line until the next one's outer hypothetical main size would not fit (CSS Flexbox 1 §9.3
 * step 1), and the grower's is its flex base size clamped by its minimum (§9.2), so that minimum can
 * break the line. An unset or `auto` minimum is its content-based minimum (§4.5), except on a scroll
 * container, where it is zero.
 *
 * @param grower - The row's layer that grows: its name and style.
 */
function breaksBeside(grower: { readonly name: string; readonly style: LayerStyle }): string {
  const written = grower.style.resolved("min-width");
  const minimum =
    written !== undefined && normalizeCss(written) !== "auto"
      ? `keeps a min-width of ${written}`
      : boxOverflow(grower.style).scrollContainer
        ? "keeps a min-width of auto, which is zero on a scroll container (CSS Flexbox 1 §4.5)"
        : "keeps its content-based minimum size (CSS Flexbox 1 §4.5)";
  return `the layer that grows, ${grower.name}, ${minimum}, and CSS collects items into a line until the next one's outer hypothetical main size, its flex base size clamped by its minimum, would not fit the row's inner width (CSS Flexbox 1 §9.3 step 1), so the row breaks a line where its other layers leave less than that, and a Figma row never wraps`;
}

/** A width a box's blocks fill, as a popup's rows fill it where `rowsAcross` sizes them. */
const FILL_ACROSS: SizeSpec = { kind: "fill" };

/**
 * The absolute part first in a box's DOM that may end the row in flow beside the box's label, as
 * {@link endsBesideLabel} decides once the box maps: a frame part, out of the flow, with no other
 * part after it.
 */
function leadingAbsolute(parts: readonly ShownPart[]): ShownPart | undefined {
  const [first] = parts;
  return first?.kind === "frame" &&
    first.pseudo !== true &&
    parts.length === 1 &&
    outOfFlow(first.cascade.style)
    ? first
    : undefined;
}

/**
 * Map one part in the room its box gives it. An instance part draws as its instance layer, and its
 * box's stacking reads its inner root as built in place. A frame part maps as a box, with the ring
 * fill a spread ring needs, as a slot around a dot where it scales, linked to its BOOLEAN property,
 * turned, and inside a frame that draws its margins.
 *
 * @param part - The part, as `prepareParts` cascaded it.
 * @param room - What the box gives the part on each axis.
 * @param layout - The box's layout, which a part's margins read.
 * @param scope - The cell, the build context, the parts that scale and the instance parts.
 * @param collapses - Whether a vertical margin of the part adjoins another margin in a block box, as
 *   {@link adjoinsMargin} says.
 * @param parent - The box's style, which a fixed instance part's place and its margins read.
 * @param among - Where the part sits among the parts the box draws.
 * @param keepsRoom - Whether the box keeps its size with the part hidden, as {@link readHidden} needs.
 * @param folded - The part's margins a fold with a sibling settled, as {@link foldSiblingMargins} reads them.
 * @returns The part as mapped.
 */
function mapPart(
  part: ShownPart,
  room: Room,
  layout: Layout,
  scope: MapScope,
  collapses: boolean,
  parent: LayerStyle,
  among: DrawnAmong,
  keepsRoom: KeptRoom,
  folded: FoldedMargins
): MappedPart {
  // The row that sets a popup's width keeps the popup's minimum, which no class of its own sets.
  const minimum = part.cascade.measured?.widest === true ? room.rowMinimum : undefined;
  if (part.kind === "instance") {
    const fixed = fixedPlace(
      { own: part.visit.part.of.viewport, composite: scope.viewport, style: part.cascade.style },
      layout,
      parent,
      among
    );
    const { layer: built, painted } =
      fixed?._tag === "placed"
        ? scope.instances.map(part, fixed.room, "elsewhere")
        : scope.instances.map(part, room, instancePlace({ style: parent, layout }, part.cascade.style, room));
    if (fixed?._tag === "placed") {
      placeFixed(part.cascade.style, fixed);
    } else if (fixed?._tag === "refused") {
      refuseFixedPlace(part.cascade.style);
    }
    const drawn = minimum === undefined ? built : { ...built, minWidth: minimum };
    const { layer, instance } = wrapInstanceMargins(
      part.cascade.style,
      drawn,
      parent,
      layout,
      scope.context.variables,
      collapses,
      scope.clipsAround === true,
      folded
    );
    // The stacking reads what the instance draws, its inner root as built in place.
    const mapped: MappedPart = {
      layer,
      stacked: painted,
      style: part.cascade.style,
      paints: ownFill(painted) !== undefined,
      width: DECLARED_WIDTH,
      border: instance,
      part: { key: part.key, at: part.cascade.drawnAt },
    };
    return instance === layer ? mapped : { ...mapped, wrapped: instance };
  }
  const {
    box: frame,
    clip,
    borders,
  } = mapBoxBeforeClip(
    part.child,
    part.cascade,
    folded === NO_FOLD ? scope : { ...scope, siblingFolded: folded },
    room,
    part.parts
  );
  const floored =
    minimum === undefined ? frame : { ...frame, limits: { ...frame.limits, minWidth: minimum } };
  const own =
    room.subgridCell === undefined
      ? floored
      : drawSubgridCell(part.cascade.style, floored, room.subgridCell, scope.main);
  // The fill moves inside the border once the content box moves inside the frame, so the layer sits
  // against the border box's edges. Figma draws a part's spread ring only over a visible fill with
  // clipping on (PR2), so the ring's clear fill comes last. A part that casts a shadow and paints
  // nothing else takes the same clear fill, since Figma draws no shadow from an empty frame (FR1).
  const content = readContentBox(part.cascade.style, own, part.cascade.inPlace() !== undefined);
  const clipped = clip(content.box, content.edges);
  const bordered = drawBorderUnderLayers(part.cascade.style, scope.context.variables, clipped, borders);
  const box = castsSpread(bordered.shadows)
    ? { ...bordered, fill: ringFill(bordered), clips: true }
    : { ...bordered, fill: shadowCasterFill(bordered) };
  const scaled = scope.scaling.has(part.child) ? slotAroundDot(part.cascade.style, box) : undefined;
  const drawn: FrameLayerSpec = {
    kind: "frame",
    key: part.child.key,
    name: part.name,
    ...(scaled?.slot ?? box),
  };
  const { optional } = part.child;
  const linked = optional === undefined ? drawn : { ...drawn, visibleProperty: optional.name };
  const rotation = readRotation(part.cascade.style);
  const turned = rotation === undefined ? linked : { ...linked, rotation };
  const { layer: wrapped, box: inMargins } = wrapFrameMargins(
    part.cascade.style,
    turned,
    layout,
    scope.context.variables,
    collapses,
    scope.clipsAround === true,
    folded
  );
  // The layer its box holds hides, the frame that draws the part's margins where it has one, once
  // its size is known, since that is the size the box keeps.
  const layer =
    optional === undefined && readHidden(part.cascade.style, keepsRoom, wrapped)
      ? { ...wrapped, hidden: true as const }
      : wrapped;
  const framed = wrapped !== turned;
  const { horizontal } = frame.sizing;
  // The browser measures a part that scales at its scaled size, which its dot draws; any other part's
  // border box is its own frame, inside the frame of its margins where it has one.
  const border = scaled?.dot ?? (framed ? inMargins : layer);
  return {
    layer,
    stacked: layer,
    style: part.cascade.style,
    paints: own.fill !== undefined,
    framed,
    width:
      horizontal.kind === "fixed" && horizontal.length.kind === "literal"
        ? { kind: "fixed", value: horizontal.length.value }
        : DECLARED_WIDTH,
    border,
    part: { key: part.key, at: part.cascade.drawnAt },
  };
}

/**
 * Whether a box keeps its size with its part hidden: `none` where the part is not its one layer in
 * flow, and `kept` with the axes the box hugs, which the box holds at the part's literal length.
 */
type KeptRoom =
  | { readonly kind: "none" }
  | { readonly kind: "kept"; readonly hugs: { readonly horizontal: boolean; readonly vertical: boolean } };

/**
 * Why a row's last part that fits its content to the room the row leaves it stays unmapped where a
 * fill would draw it otherwise, as `fitting-part.ts` says.
 */
const UNFITTED =
  "the part fits its content to the room the row leaves it, and a fill draws that room, where it or a layer inside it paints, turns, does not start at its start, holds a text that does not wrap or may be wider than the room, so it would draw wider or elsewhere";

/** Why the width of a row's one growing layer stays unmapped where it may not fit the row. */
const OVERGROWN =
  "the row's one layer grows into the row and keeps its least width, and that width may be wider than the row in a mode or is unknown, so the layer would draw wider than the fill";

/**
 * Whether a flex row hugs its height and its `flex-direction` is `row`, from the declaration that wins
 * it, the longhand or `flex-flow`, so CSS stretches each part of `auto` height that asks for no other
 * alignment to its line, as tall as its tallest layer. A reversed row or column, which the kit lays
 * out as a row, is not one, nor a row whose auto margins center its one layer.
 */
function hugsToLine(holder: Holder): boolean {
  return (
    holder.layout.flex &&
    holder.layout.direction === "HORIZONTAL" &&
    (longhandValue(holder.style, "flex-direction") ?? "row") === "row" &&
    holder.sizing.vertical.kind === "hug" &&
    holder.layout.centresLone !== true
  );
}

/**
 * Whether a row that hugs its height may stretch its parts to its line, decided before any part maps:
 *
 * - `refused`: the row sets a `height`, `min-height` or `max-height`, in either spelling, which sets
 *   the line apart from its layers' heights (CSS Flexbox 1 §9.4 step 8), or a vertical `writing-mode`,
 *   which turns its line down the page. The build reads neither line. A part may not set the line
 *   either where {@link heightUnreadWithin} finds a height below it that the build does not read, and
 *   neither may an icon in the row's flow that sets a `min-height` or `max-height` or its height
 *   through a logical property. Every part keeps its height, and the row's `align-items` stays
 *   unmapped where CSS stretches any.
 * - `unmapped-margins`: a part's own height leaves out margins, as {@link spacedByUnmappedMargins}
 *   finds them, so the build reads the line short or long where that part sets it. Every part keeps
 *   its height, and the row's `align-items` stays unmapped where CSS stretches any.
 * - `held`: the row draws a part's `auto` margin by grouping its layers in frames that hug them, as
 *   `restAt` says. Every part keeps its height, and the row says where CSS stretches one past it, as
 *   {@link settleLine} does. An `auto` margin the row draws without the frames, or leaves unmapped,
 *   holds nothing.
 * - `open`: the row may stretch the parts {@link lineTake} picks.
 *
 * @param holder - The row.
 * @param limits - The row's limits.
 * @param parts - The parts in the row's flow.
 * @param icons - The style of each icon in the row's flow.
 * @param scope - The cell and the variables, which decide the parts the build leaves out.
 * @returns Whether the row may stretch its parts.
 */
function lineGate(
  holder: Holder,
  limits: LimitsSpec,
  parts: readonly ShownPart[],
  icons: readonly LayerStyle[],
  scope: PartsScope
): LineGate {
  const { style } = holder;
  if (
    !horizontal(style) ||
    limits.minHeight !== undefined ||
    limits.maxHeight !== undefined ||
    limitsHeight(style) ||
    normalizeCss(winningValue(style, "height") ?? "auto") !== "auto" ||
    icons.some(heightUnread) ||
    parts.some((part) => heightUnreadWithin(part, scope))
  ) {
    return "refused";
  }
  if (parts.some((part) => spacedByUnmappedMargins(part, scope))) {
    return "unmapped-margins";
  }
  return holder.layout.restAt === undefined ? "open" : "held";
}

/**
 * Whether a box sets a `min-height` or a `max-height`, as the physical longhand or through the
 * logical property that wins it, as {@link winningValue} reads it.
 */
function limitsHeight(style: LayerStyle): boolean {
  return HEIGHT_LIMITS.some((limit) => style.has(limit) || style.winnerOf(limit) !== undefined);
}

/**
 * Whether a box sets a height the build may draw apart from the one CSS gives it: a `min-height` or a
 * `max-height` in either spelling, or a `height` through the logical property that wins it, as
 * `block-size` wins `height` on a horizontal page, which the build leaves unmapped.
 */
function heightUnread(style: LayerStyle): boolean {
  const winner = style.winnerOf("height");
  return limitsHeight(style) || (winner !== undefined && winner !== "height");
}

/**
 * Whether a part, or a part the build draws at any depth below it, sets a height {@link heightUnread}
 * finds, and so does an icon a frame part holds. An instance part counts by its root's own style. The
 * scan enters only the parts {@link drawnBelow} gives, each of which the row maps, so it cascades
 * nothing the build would not.
 *
 * @param part - A part in the row's flow, or a part below one.
 * @param scope - The cell and the variables, which decide the parts the build leaves out.
 * @returns True where the part may not set the row's line.
 */
function heightUnreadWithin(part: ShownPart, scope: PartsScope): boolean {
  if (heightUnread(part.cascade.style)) {
    return true;
  }
  if (part.kind !== "frame") {
    return false;
  }
  return (
    part.child.iconsFor(scope.cell).some((slot) => heightUnread(part.cascade.icon(slot).style)) ||
    drawnBelow(part, scope).some((each) => heightUnreadWithin(each, scope))
  );
}

/**
 * The parts a frame part holds that the build draws, which leaves out the ones
 * {@link leftOutReason} names and reads nothing below.
 *
 * @param part - The frame part.
 * @param scope - The cell and the variables, which decide the parts the build leaves out.
 * @returns The parts, in DOM order.
 */
function drawnBelow(part: FramePart, scope: PartsScope): readonly ShownPart[] {
  return part.parts().parts.filter((each) => leftOutReason(each, part.cascade.style, scope) === undefined);
}

/**
 * Why the build draws a part in no layer: an empty part CSS draws 0 tall that paints nothing, or a
 * part that leaves no trace (`empty-part.ts`).
 *
 * @param part - The part.
 * @param parent - The style of the box that holds it.
 * @param scope - The cell and the variables.
 * @returns The reason, or undefined for a part the build draws.
 */
function leftOutReason(part: ShownPart, parent: LayerStyle, scope: PartsScope): string | undefined {
  if (part.kind === "frame" && vanishes(part.child, part.cascade.style, parent, scope.cell)) {
    return EMPTY_PART;
  }
  return leavesNoTrace(part.cascade.style, parent, scope.context.variables) ? NO_TRACE : undefined;
}

/** What tells the parts the build leaves out: the cell, and the synced variables. */
type PartsScope = Pick<MapScope, "cell" | "context">;

/**
 * The value of the declaration that wins a physical longhand on a box: the longhand's own, or the
 * logical property the capture records winning it, as `block-size` wins `height` on a horizontal page
 * (CSS Logical Properties 1 §4.2).
 *
 * @param style - The box's style.
 * @param longhand - The physical longhand.
 * @returns The value, or undefined where no declaration of the box sets it.
 */
function winningValue(style: LayerStyle, longhand: string): string | undefined {
  return style.resolved(style.winnerOf(longhand) ?? longhand);
}

/** The physical longhands that limit a box's height. */
const HEIGHT_LIMITS = ["min-height", "max-height"] as const;

/** Why a row's stretch stays unmapped where the row may break its layers into lines. */
const SEVERAL_LINES =
  "the row may break its layers into lines, each as tall as its own tallest layer, and stretches a layer of auto height to its line's height, which no fill draws";

/** Why a part's own stretch stays unmapped across a row that hugs its height and settles no line. */
const UNSETTLED_OWN_LINE =
  "CSS stretches the item to the row's line, the height of its tallest layer, and the build settles no line for a reversed row or one whose parts set their own alignments, beside which no layer keeps its height for a fill to follow, so the item keeps its own height";

/** Why a row's stretch stays unmapped where a part it stretches keeps its own height. */
const UNFILLED_STRETCH =
  "the row stretches a layer of auto height across its height, and the layer keeps its own height, since the row's height is not fixed";

/** How the coverage table names a part's own `stretch` or `normal` across a row that hugs its height. */
const OWN_LINE_STRETCH =
  "the item stretches across the row's line, which a fill draws or the item's own height sets";

/**
 * Read a part's own `align-self` of `stretch` or `normal` across a row that hugs its height, once the
 * row's line settles: literal where the line draws, and unmapped with the reason otherwise.
 *
 * @param style - The part's style.
 * @param refusal - Why the row draws no stretch, or undefined where its line draws.
 */
function readOwnStretch(style: LayerStyle, refusal: string | undefined): void {
  if (refusal !== undefined) {
    markWinning(style, "align-self", "unmapped", refusal);
    return;
  }
  readWinning(
    style,
    "align-self",
    (value) => value,
    () => ({ outcome: "literal", detail: OWN_LINE_STRETCH }),
    style.feed("sizing")
  );
}

/** How the coverage table names a row's `stretch` or `normal` that draws. */
const ROW_STRETCH =
  "each layer of auto height stretches across the row's line, which a fill draws, and every other layer sits at the start of the counter axis";

/**
 * Read the `align-items` of `stretch` or `normal` that `readFlow` in `box-flow.ts` leaves unread on a
 * row that starts its layers across, once its layers map: literal where every stretch draws, and
 * unmapped with the reason otherwise.
 *
 * @param reader - The row's style.
 * @param refusal - Why the row draws no stretch, or undefined where it draws each.
 */
function readStretch(reader: LayerStyle, refusal: string | undefined): void {
  if (refusal !== undefined) {
    markWinning(reader, "align-items", "unmapped", refusal);
    return;
  }
  readWinning(
    reader,
    "align-items",
    (value) => value,
    () => ({ outcome: "literal", detail: ROW_STRETCH }),
    reader.feed("counterAlign")
  );
}

/** Whether a row that hugs its height may stretch its parts, as {@link lineGate} decides. */
type LineGate = "open" | "held" | "refused" | "unmapped-margins";

/**
 * Whether a part is a flex column whose height, as the build maps it, leaves out the margins that
 * space its parts: a rule of its classes that styles its children, as `space-y-2` puts an end margin
 * on every child but the last, or a negative or percentage margin on a part in its flow, which no
 * frame around that part draws as padding. Either moves the parts below by a length the column's
 * frame does not hug. It reads only the parts the build draws, as {@link drawnBelow} gives them.
 *
 * @param part - A part in the row's flow.
 * @param scope - The cell and the variables, which decide the parts the build leaves out.
 * @returns True for such a column.
 */
function spacedByUnmappedMargins(part: ShownPart, scope: PartsScope): boolean {
  if (part.kind !== "frame" || !flexColumn(part.cascade.style)) {
    return false;
  }
  return (
    part.cascade.spacesChildren ||
    drawnBelow(part, scope).some(
      (each) =>
        !outOfFlow(each.cascade.style) &&
        MARGIN_SIDES.some((margin) => {
          const value = normalizeCss(each.cascade.style.resolved(margin) ?? "0px");
          return value !== "auto" && (evaluateLength(value) ?? -1) < 0;
        })
    )
  );
}

/** A box's margins on its four sides. */
const MARGIN_SIDES = ["margin-top", "margin-right", "margin-bottom", "margin-left"] as const;

/**
 * How a part takes the line of a row that hugs its height, before it maps. A part CSS does not
 * stretch, since its alignments ask for no stretch, as {@link lineStretch} reads them, `keeps` its
 * height. A part CSS stretches, by the row's alignment or by its own beside no layer that keeps its
 * height, `fills` only where the kit draws the stretch the same, and is `held` at its own height
 * otherwise. It fills only where every one of these holds:
 *
 * - the row is `open`, as {@link lineGate} says, and lays its parts out on one line, since each line of
 *   a wrapping row is as tall as its own tallest part;
 * - the part is a frame, not an instance, which draws at its component's height, and sets no ratio,
 *   which CSS stretches past, so a part with one is `held` and may not set the line either;
 * - it sets no margin, which CSS stretches it less and a frame around it carries, and no vertical
 *   `writing-mode`;
 * - it holds nothing, or it is a flex column that holds no icon, sets no row gap, which the column's
 *   own height may leave out, and whose parts each keep their height or whose one part grows into
 *   the free space, as {@link growthDown} reads them. A growing part holds no part or text, so its
 *   own height is the column's least;
 * - nothing below it sits out of its flow or sets a percentage height, which would resolve against
 *   the stretched height where the part mapped at its own height gives it none (CSS Flexbox 1 §9.8).
 *
 * A column whose part grows maps awaiting the line, and the row reads that part's `flex` once its line
 * settles.
 *
 * @param holder - The row.
 * @param part - The part, in the row's flow.
 * @param lines - Whether the row lays its parts out on one line, as a row that does not wrap does,
 *   and a wrapping row that sets them on one line, as `setsOneFlexLine` says.
 * @param gate - Whether the row may stretch its parts.
 * @param scope - The cell, which picks the icons a column holds, and the variables, which decide the
 *   parts the build leaves out.
 * @returns How the part takes the line.
 */
function lineTake(
  holder: Holder,
  part: ShownPart,
  lines: "one" | "several",
  gate: LineGate,
  scope: PartsScope
): PartLine {
  const { style } = part.cascade;
  const stretch = lineStretch(holder, style);
  if (stretch === "none") {
    return KEEPS;
  }
  if (normalizeCss(style.resolved("aspect-ratio") ?? "auto") !== "auto") {
    return { kind: "held", setsLine: false };
  }
  if (
    gate !== "open" ||
    part.kind !== "frame" ||
    lines !== "one" ||
    !horizontal(style) ||
    MARGIN_SIDES.some((margin) => evaluateLength(style.resolved(margin) ?? "0px") !== 0)
  ) {
    return HELD;
  }
  const { parts } = part.parts();
  const flowing = parts.filter((each) => !outOfFlow(each.cascade.style));
  const take = ((): PartLine => {
    if (!flexColumn(style)) {
      return parts.length === 0 && part.child.label === undefined ? FILLS : HELD;
    }
    if (part.child.iconsFor(scope.cell).length > 0 || spacesRows(style)) {
      return HELD;
    }
    const growth = growthDown(
      style,
      flowing.map((each) => each.cascade.style)
    );
    if (growth.kind !== "one") {
      return growth.kind === "none" ? FILLS : HELD;
    }
    const grower = flowing.find((each) => each.cascade.style === growth.grower);
    return grower?.kind === "frame" && grower.parts().parts.length === 0 && grower.child.label === undefined
      ? { kind: "fills", grower }
      : HELD;
  })();
  return take.kind === "fills" && readsStretchedHeight(part, scope) ? HELD : take;
}

/**
 * How CSS stretches a part of a flex row across the row, from the alignment declarations that win
 * `align-self` on the part and `align-items` on the row, as the longhand or through `place-self` and
 * `place-items` (CSS Box Alignment 3 §5.3, §6.3), as `cross-alignment.ts` reads them. A part of
 * `auto` height with no `auto` margin down the row stretches to the row's line (CSS Flexbox 1 §9.4
 * step 11) by its own `stretch` or `normal` (`own`), or where it defers to a row whose `align-items`
 * stretches, unset, `normal` or `stretch` (CSS Box Alignment 3 §6.1) (`unset`). Every other part
 * keeps its height (`none`) or takes an alignment the row reads elsewhere.
 *
 * @param holder - The row.
 * @param style - The part's style.
 * @returns How CSS stretches the part.
 */
function lineStretch(holder: Holder, style: LayerStyle): "own" | "unset" | "none" {
  if (normalizeCss(winningValue(style, "height") ?? "auto") !== "auto" || movedAcross(style, "HORIZONTAL")) {
    return "none";
  }
  const self = selfAlignment(style);
  if (self === "stretches") {
    return "own";
  }
  return self === "defers" && stretchesItems(holder.style) ? "unset" : "none";
}

/**
 * Whether a flex column sets a gap between its rows, from the declaration that wins `row-gap`, a `gap`
 * or the longhand, which the build may not draw as the column's spacing in a column that hugs its
 * height. A gap of `normal` or 0 sets none, and one the build cannot read in pixels may set one.
 */
function spacesRows(style: LayerStyle): boolean {
  return gapPixels(winningLonghand(style, "row-gap")) !== 0;
}

/**
 * Whether a box is a flex column that sets its direction as a longhand and does not wrap, so it lays
 * its layers down one line however tall it is.
 */
function flexColumn(style: LayerStyle): boolean {
  return (
    ["flex", "inline-flex"].includes(normalizeCss(style.resolved("display") ?? "")) &&
    (longhandValue(style, "flex-direction") ?? "row") === "column" &&
    (longhandValue(style, "flex-wrap") ?? "nowrap") === "nowrap"
  );
}

/**
 * Whether anything below a frame part sits out of its flow or sets its `height`, `min-height` or
 * `max-height` as a percentage, at any depth, so it may read the part's height once a stretch makes it
 * definite (CSS Flexbox 1 §9.8). It reads only the parts the build draws, as {@link drawnBelow}
 * gives them. An instance part counts by its root's own style.
 *
 * @param part - The part.
 * @param scope - The cell and the variables, which decide the parts the build leaves out.
 * @returns True for such a part.
 */
function readsStretchedHeight(part: FramePart, scope: PartsScope): boolean {
  return drawnBelow(part, scope).some(
    (each) =>
      outOfFlow(each.cascade.style) ||
      ["height", ...HEIGHT_LIMITS].some((height) =>
        normalizeCss(winningValue(each.cascade.style, height) ?? "").includes("%")
      ) ||
      (each.kind === "frame" && readsStretchedHeight(each, scope))
  );
}

/**
 * A layer of a column the row that holds it stretches to its line: the part that grows down the
 * column fills down, by its key, and the copy draws the part where its layer did.
 *
 * @param layer - A layer of the column, as mapped.
 * @param grower - The key of the part that grows down the column.
 * @param drawn - Where the mapping notes the layer that draws each part.
 * @returns The layer.
 */
function grownDown(layer: ChildLayerSpec, grower: string, drawn: DrawnParts | undefined): ChildLayerSpec {
  if (layer.key !== grower || layer.kind !== "frame") {
    return layer;
  }
  const filled: FrameLayerSpec = { ...layer, sizing: { ...layer.sizing, vertical: FILL } };
  drawn?.renote(layer, filled);
  return filled;
}

/**
 * A layer that filled down by its own stretch, at its own height where no layer of its row sets the
 * line: it hugs, and so does each layer inside it that filled down with it, as the margin box's part
 * does. The drawn parts follow each copy.
 *
 * @param layer - The layer, as mapped.
 * @param drawn - Where the build notes the layers that draw the cell's parts.
 * @param copies - Where each copy is kept by the layer it replaces, for the part's border box.
 * @returns The layer, hugging down.
 */
function unfilledDown<Layer extends FrameLayerSpec | InstanceLayerSpec>(
  layer: Layer,
  drawn: DrawnParts | undefined,
  copies: Map<ChildLayerSpec, FrameLayerSpec | InstanceLayerSpec>
): Layer {
  const sizing = { ...layer.sizing, vertical: { kind: "hug" } as const };
  const copy: Layer =
    layer.kind === "frame"
      ? {
          ...layer,
          sizing,
          children: layer.children.map((child) =>
            (child.kind === "frame" || child.kind === "instance") && child.sizing.vertical.kind === "fill"
              ? unfilledDown(child, drawn, copies)
              : child
          ),
        }
      : { ...layer, sizing };
  drawn?.renote(layer, copy);
  copies.set(layer, copy);
  return copy;
}

/**
 * How a part takes the line of a row that hugs its height once it maps, from how {@link lineTake}
 * said it would. A part that `fills` keeps doing so only where its layer is its border box, with no
 * frame around it, and nothing in it sits outside an auto layout. A part that is no flex column holds
 * no layer, and a flex column lays its layers down from its top, a vertical auto layout at MIN, each at
 * its own height but the growing part, which sits directly in it and holds no layer, as an icon,
 * which the part's own alignments would place down its grown height. It is `held` otherwise, with its
 * growing part, whose `flex` the row reads once its line settles.
 *
 * @param take - How the part takes the line before it maps.
 * @param part - The part.
 * @param mapped - The part, as mapped.
 * @returns How the part takes the line.
 */
function mappedTake(take: PartLine, part: ShownPart, { layer, border }: MappedPart): PartLine {
  if (take.kind !== "fills") {
    return take;
  }
  const growerKey = take.grower?.key;
  const drawsAlike =
    layer.kind === "frame" &&
    border === layer &&
    !holdsPlaced(layer) &&
    (flexColumn(part.cascade.style)
      ? layer.direction === "VERTICAL" &&
        layer.primaryAlign === "MIN" &&
        layer.children.every(
          (child) => child.kind === "icon" || child.key === growerKey || child.sizing.vertical.kind !== "fill"
        ) &&
        (growerKey === undefined ||
          layer.children.some(
            (child) => child.key === growerKey && child.kind === "frame" && child.children.length === 0
          ))
      : layer.children.length === 0);
  if (drawsAlike) {
    return take;
  }
  return take.grower === undefined ? HELD : { kind: "held", setsLine: true, grower: take.grower };
}

/** Whether a frame holds a layer outside its auto layout at any depth, which its own height may place. */
function holdsPlaced(frame: FrameLayerSpec): boolean {
  return frame.children.some((child) => outOfLayout(child) || (child.kind === "frame" && holdsPlaced(child)));
}

/**
 * Why a row that hugs its height leaves `align-items` unmapped where its line cannot draw as CSS
 * stretches it, as `settleLine` in `box-flow.ts` says.
 *
 * @param names - The names of the parts CSS stretches.
 */
function unsettledLine(names: readonly string[]): string {
  return `CSS stretches ${listNames(names)} to the row's line, the height of its tallest layer, but Figma stretches a fill across a hugging row only to the height its other layers set, and no layer that keeps its height sets that line in every mode with each of them filling it or as tall as it`;
}

/**
 * Why a row that hugs its height leaves `align-items` unmapped where {@link lineGate} refuses its line.
 *
 * @param names - The names of the parts CSS may stretch.
 */
function unreadLine(names: readonly string[]): string {
  return `CSS may stretch ${listNames(names)} to the row's line, which the row's height, min-height or max-height sets apart from its layers' heights, a vertical writing-mode turns down the page, or a layer's height limit or logical height may set, and the build reads no such line, so each keeps its own height`;
}

/**
 * Why a row that hugs its height leaves `align-items` unmapped where {@link spacedByUnmappedMargins}
 * finds a column whose height leaves out its margins.
 *
 * @param names - The names of the parts CSS may stretch.
 */
function unmappedMarginsLine(names: readonly string[]): string {
  return `CSS may stretch ${listNames(names)} to the row's line, which a flex column's margins between its parts may set, from a class that spaces its children or a negative or percentage margin, and the column's frame leaves those margins out of its height, so each keeps its own height`;
}

/** Why a hidden part draws as a hidden layer. */
const HIDDEN =
  "the layer is hidden, which paints nothing of it or of what it holds, and the box it fills keeps its size without it";

/**
 * Read a part's `visibility: hidden`, which `invisible` sets, as a hidden layer. CSS paints nothing
 * of a hidden box, and nothing of its descendants that inherit the value, while the box keeps its room
 * in the layout (CSS Display 3 §4.1). Figma paints nothing of a hidden layer or of what it holds, but
 * its auto layout lays the layer out as if it were gone, so the two draw alike only where the room
 * the part keeps changes nothing: the part is the one layer of a box whose width and height are fixed
 * or fill, which keeps its size without it, or that hugs it on an axis where the part has a literal
 * length, as a calendar's outside day button holds its cell, so the box is drawn at that length and
 * its insets, as `held-size.ts` reads it. Anywhere else the
 * value stays unread, so it lands unmapped, and so does a descendant's own `visibility: visible`,
 * which CSS shows inside the hidden box and Figma hides with it.
 *
 * @param style - The part's style.
 * @param keepsRoom - Whether the box that holds the part keeps its size with the part hidden.
 * @param drawn - The layer the box holds for the part, its margin frame where it has one, whose literal
 *   lengths a box that hugs it keeps.
 * @returns Whether the part draws hidden.
 */
function readHidden(style: LayerStyle, keepsRoom: KeptRoom, drawn: FrameLayerSpec): boolean {
  const literal = (axis: "horizontal" | "vertical"): boolean => {
    const size = drawn.sizing[axis];
    return size.kind === "fixed" && size.length.kind === "literal";
  };
  const kept =
    keepsRoom.kind === "kept" &&
    (!keepsRoom.hugs.horizontal || literal("horizontal")) &&
    (!keepsRoom.hugs.vertical || literal("vertical"));
  return (
    style.read(
      "visibility",
      (value) => (kept && normalizeCss(value) === "hidden" ? value : undefined),
      () => ({ outcome: "literal", detail: HIDDEN }),
      []
    ) !== undefined
  );
}

/**
 * The parts as their box places them once its flow settles: each layer the row stretches across its
 * height, by its key, as {@link settleFlow} decides from the heights the parts mapped to, and each
 * instance noted with what it paints, through its layer as the box holds it, which the boxes above
 * read.
 *
 * @param reader - The box's style.
 * @param flow - The box's flow, as {@link readFlow} read it.
 * @param mapped - The box's parts, as {@link mapPart} mapped them.
 * @param scope - The mapping's scope: the synced variables, whose values bound the parts' heights, and
 *   what each instance layer of the mapping paints.
 * @returns Each part's style and layer.
 */
function settledParts(
  reader: LayerStyle,
  flow: Flow,
  mapped: readonly MappedPart[],
  scope: MapScope
): readonly Pick<MappedPart, "layer" | "style" | "border" | "part">[] {
  const { painted } = scope;
  const stretched = settleFlow(
    reader,
    flow,
    mapped.filter(({ style }) => !outOfFlow(style)).map(({ layer }) => layer),
    scope.context.variables
  );
  return mapped.map((part) => {
    const { layer, stacked, wrapped } = part;
    const settled = withLayer(part, stretchedLayer(layer, stretched));
    if (settled.layer.kind === "instance") {
      painted.note(settled.layer, stacked);
    }
    if (wrapped !== undefined) {
      painted.note(wrapped, { ...stacked, key: wrapped.key, name: wrapped.name });
    }
    return settled;
  });
}

/**
 * A part with a copy of its layer in the layer's stead: the copy draws the part's border box where
 * the layer did, and a layer inside it still does.
 *
 * @param part - The part.
 * @param copy - A copy of the part's layer with fields changed, or the layer itself.
 * @returns The part with the copy.
 */
function withLayer<Part extends Pick<MappedPart, "layer" | "border">>(
  part: Part,
  copy: FrameLayerSpec | InstanceLayerSpec
): Part {
  return { ...part, layer: copy, border: part.border === part.layer ? copy : part.border };
}

/**
 * A part as its box mapped it: the layer it draws, the frame the box's stacking reads, which is the
 * layer for a frame and the inner root as built in place for an instance, with the instances inside it
 * drawn so, its style, and whether it paints a fill of its own.
 */
type MappedPart = {
  readonly layer: FrameLayerSpec | InstanceLayerSpec;
  readonly stacked: FrameLayerSpec;
  readonly style: LayerStyle;
  readonly paints: boolean;
  /**
   * The instance inside the frame that draws an instance part's margins, as the margin box returned
   * it, absent for any other part.
   */
  readonly wrapped?: InstanceLayerSpec;
  /** Whether a frame part's layer is the frame that draws its margins. */
  readonly framed?: boolean;
  /** The width the part draws, as a label beside it in a row reads it. */
  readonly width: DrawnWidth;
  /** The layer that draws the part's border box: `layer` itself, or a layer inside it. */
  readonly border: FrameLayerSpec | InstanceLayerSpec;
  /** The part's key and where its element sits, which the cell's record of drawn parts notes. */
  readonly part: { readonly key: string; readonly at: DrawnAt | undefined };
};

/**
 * A part as its box mapped it, with its fit where it fits the room its row leaves it: its place in
 * the row, as `fitsRowRoom` reads it, and whether a fill of that room draws it.
 */
type FittedPart = {
  readonly mapped: MappedPart;
  readonly fit: { readonly place: FitPlace; readonly drawn: boolean } | undefined;
  /**
   * How the part takes the line of a row that hugs its height, as {@link lineTake} and
   * {@link mappedTake} decide, or undefined in any other box or out of its flow.
   */
  readonly line: PartLine | undefined;
  /** How the part takes the line by its own stretch, as `ownTake` decides, or undefined where it does not. */
  readonly own: OwnTake | undefined;
};

/**
 * How a part that stretches itself across a row that hugs its height takes the row's line: it fills
 * `beside` a layer that keeps its own height, its fill checked once the line settles; it takes the
 * `line` its row settles first; or it keeps its height, `unsettled`, in a row that settles no line.
 */
type OwnTake = "beside" | "line" | "unsettled";

/**
 * How a part takes the line of a row that hugs its height, as `LineTake` in `box-flow.ts` says. A part
 * `held` at its own height may set the line only where its height is its own, not one a ratio gives
 * it. A column that fills or is held with the part that grows down it carries that part.
 */
type PartLine =
  | { readonly kind: "keeps" }
  | {
      readonly kind: "held";
      /** Whether the part's own height may set the line. */
      readonly setsLine: boolean;
      /** The part that grows down the column, whose `flex` the row reads once its line settles. */
      readonly grower?: FramePart;
    }
  | {
      readonly kind: "fills";
      /** The part that grows down the column, whose `flex` the row reads once its line settles. */
      readonly grower?: FramePart;
    };

const KEEPS: PartLine = { kind: "keeps" };
const FILLS: PartLine = { kind: "fills" };
const HELD: PartLine = { kind: "held", setsLine: true };

/**
 * The field a part's sizing fills, in the coordinates of the box that holds it: a frame's sizing, or
 * an instance layer as a whole, whose sizing in its parent's auto layout the instance carries.
 *
 * @param part - The part.
 * @param path - The keys of the layers from the root down to the box that holds it.
 * @returns The feed.
 */
function sizingOf(part: PartDefinition | InstanceDefinition, path: readonly string[]): Feed {
  return "kind" in part
    ? [{ path: [...path, part.key], field: "instance" }]
    : [{ path: [...path, part.key], field: "sizing" }];
}

/**
 * The sizing of the layers inside a box in a cell, which the box's layout decides: each part the cell
 * shows, absolute ones too, and the label. An icon draws at its own size.
 *
 * @param box - The box's definition.
 * @param cell - The cell.
 * @param path - The keys of the layers from the root down to the box.
 * @param label - The label the box shows in the cell, or undefined for none.
 * @returns The feed.
 */
function sizingInside(
  box: BoxDefinition,
  cell: Cell,
  path: readonly string[],
  label: { readonly key: string } | undefined
): Feed {
  return [
    ...(box.parts ?? []).filter((part) => part.shownIn(cell)).flatMap((part) => sizingOf(part, path)),
    ...(label === undefined ? [] : [{ path: [...path, label.key], field: "sizing" as const }]),
  ];
}

/**
 * The box a label sits in: the element the box holds it in where a class of the box styles that
 * element and the element ends a row that {@link labelElementHolder} draws, as
 * `[&>span:last-child]:truncate` styles a Sidebar row's `<span>`, or else the box itself.
 *
 * @param holder - The box.
 * @param cascade - The box's cascade, which cascades the label's element.
 * @param label - The label the box shows in the cell, or undefined for none.
 * @param cell - The cell.
 * @param growing - The index of the box's layer that grows, or undefined for none.
 * @param clips - Whether the box clips what overflows it.
 * @returns The holder whose style and layout the label maps from, whether the capture measured
 *   room there for the label's first character and an ellipsis, and the style its text renders by.
 */
function labelBox(
  holder: Holder,
  cascade: BoxCascade,
  label: LabelDefinition | undefined,
  cell: Cell,
  growing: number | undefined,
  clips: boolean
) {
  const box = { holder, ellipsisFits: cascade.measured?.ellipsisFits === true, textStyle: holder.style };
  if (label === undefined) {
    return box;
  }
  const element = cascade.labelElement({ last: holder.layers.at(-1)?.kind === "label", key: label.key });
  if (element === undefined) {
    return box;
  }
  // The measurement is the element's whose style the label maps from.
  const { ellipsisFits } = element.measured;
  const own = labelElementHolder(holder, element.style, label, labelCharacters(label, cell), growing, {
    ellipsisFits,
    rowClips: clips,
  });
  return own._tag === "Own"
    ? { holder: own.holder, ellipsisFits, textStyle: own.holder.style }
    : { ...box, textStyle: own.textStyle };
}

/** An icon the box shows, as it maps before the box's layout: its side, its style and its layer. */
type MappedIcon = {
  readonly side: IconSlot["side"];
  readonly style: LayerStyle;
  readonly icon: IconLayerSpec;
  /** The icon's key and where the element the probe measures for it sits. */
  readonly key: string;
  readonly at: DrawnAt | undefined;
};

/**
 * An icon as the box draws it once its layout is known: its style, the layer the box holds, which
 * draws its margins where they map, and the width it takes along a row, as `margin-box.ts` gives them.
 */
type DrawnIcon = IconMarginBox & { readonly style: LayerStyle; readonly name: string };

/**
 * What an icon's `display` makes of it, by the value Tailwind compiles. An icon in a flex box is a
 * flex item, which lays out as a block whatever its display (CSS Display 3 §2.7), so `block` shows it
 * as `inline-block` does.
 */
const ICON_DISPLAYS = new Map([
  ["none", { shown: false, detail: "the icon is left out" }],
  ["inline-block", { shown: true, detail: "the icon shows where its box's auto layout places it" }],
  ["block", { shown: true, detail: "the icon shows where its box's auto layout places it" }],
]);

/**
 * Map one icon. A slot whose computed style is `display: none` is left out, as the pending
 * Button leaves out its own leading icon while its spinner takes the place, and `inline-block`
 * shows it. The icon's glyph takes the text color it inherits, as a Fuse icon paints with
 * `currentColor`. Its `vertical-align` drops, since Figma has no line of text, and the box's auto
 * layout places the icon across its row instead.
 *
 * @returns The icon layer, or undefined for an icon the cell hides.
 */
function mapIcon(
  slot: IconSlot,
  style: LayerStyle,
  { variant, context }: MapScope
): IconLayerSpec | undefined {
  const display = style.read(
    "display",
    (value) => ICON_DISPLAYS.get(normalizeCss(value)),
    ({ detail }) => ({ outcome: "literal", detail }),
    // Whether the icon shows decides the layers its box holds.
    style.feed("layers", style.path.slice(0, -1))
  );
  style.read(
    "vertical-align",
    (value) => value,
    () => ({
      outcome: "dropped",
      detail: "Figma has no line of text, so the box's auto layout places the icon",
    }),
    []
  );
  if (display?.shown === false) {
    for (const property of ["width", "height"]) {
      style.mark(property, "dropped", "the icon is left out", []);
    }
    return undefined;
  }
  const size = style.feed("size");
  const width = style.read("width", (value) => readNumber(value, context.variables), describeNumber, size);
  const height = style.read("height", (value) => readNumber(value, context.variables), describeNumber, size);
  const color = style.read(
    "color",
    (value) => readColor(value, context.variables),
    describeColor,
    style.feed("color")
  );
  if (width === undefined || color === undefined || JSON.stringify(width) !== JSON.stringify(height)) {
    throw new KitUnmappable({ message: `${variant}: the ${slot.name} needs a square size and a text color` });
  }
  const layer: IconLayerSpec = {
    kind: "icon",
    key: slot.key,
    name: slot.name,
    icon: iconKey(weightedIconName(slot.icon, slot.weight)),
    swapProperty: slot.swapProperty,
    size: width,
    color,
  };
  const linked = slot.optional === undefined ? layer : { ...layer, visibleProperty: slot.optional.name };
  const rotation = readRotation(style);
  return rotation === undefined ? linked : { ...linked, rotation };
}
