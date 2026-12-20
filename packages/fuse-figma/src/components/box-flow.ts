/**
 * How a box lays out the layers in its flow, as `box-mapping.ts` maps it: the direction and the
 * alignments its flex, grid or block layout gives them, a column's stretch, and the alignment a row's
 * parts set through `align-self`, which settles once the parts map.
 */
import { readAutoMargins } from "./auto-margins";
import type { FlexDirection } from "./auto-margins";
import type { ChildSpacing } from "./box-cascade";
import { usedLength } from "./box-limits";
import { listNames } from "./coverage";
import { movedAcross, selfAlignment, stretchesItems } from "./cross-alignment";
import { canonicalCss, describeNumber, evaluateLength, normalizeCss, readNumber } from "./css-values";
import type { ModeView, VariableIndex } from "./css-values";
import { gapReach, makesColumns } from "./gap-reach";
import { planGrid } from "./grid-layout";
import type { GridMeasure } from "./grid-layout";
import type {
  ChildLayerSpec,
  CounterAlignSpec,
  FrameLayerSpec,
  InstanceLayerSpec,
  LimitsSpec,
  PrimaryAlignSpec,
  SizeSpec,
  SizingSpec,
} from "./kit-spec";
import { heightBounds } from "./layer-bounds";
import type { CoverageNote, Feed, LayerStyle } from "./layer-style";
import type { Layout } from "./placement";
import { BLOCK_LEVEL } from "./root-room";
import { readSubgridFlow } from "./subgrid-row";
import { readTableFlow } from "./table-layout";
import { longhandValue, markWinning, readLonghand, readWinning, winningLonghand } from "./winning-longhand";

/**
 * Where `align-items` places a box's children across its direction, by the value Tailwind compiles:
 * `start` and `end` place them as `flex-start` and `flex-end` do on a left-to-right page, as
 * `place-items-start` and `place-items-end` compile to them.
 */
const ALIGNMENTS = new Map<string, { readonly align: CounterAlignSpec; readonly where: string }>([
  ["flex-start", { align: "MIN", where: "at the start of" }],
  ["start", { align: "MIN", where: "at the start of" }],
  ["center", { align: "CENTER", where: "centered on" }],
  ["flex-end", { align: "MAX", where: "at the end of" }],
  ["end", { align: "MAX", where: "at the end of" }],
]);

/**
 * Where `align-items` places the children of a column that does not hug its width across it: as
 * {@link ALIGNMENTS} places them, and at `stretch` or `normal` across the column, as its unset
 * `align-items` does, which `roomInside` in `box-room.ts` draws as a fill for each part of `auto`
 * width that defers to it (CSS Box Alignment 3 §6.1).
 */
const COLUMN_ALIGNMENTS = new Map<string, { readonly align: CounterAlignSpec; readonly where: string }>([
  ...ALIGNMENTS,
  ...["stretch", "normal"].map(
    (value) => [value, { align: "MIN" as const, where: "stretched across, from the start of" }] as const
  ),
]);

/**
 * Where `justify-content` places a box's children along its direction. `space-between` puts the
 * first and last child flush with the ends and the spare room between the children. `safe flex-end`,
 * as `justify-end-safe` compiles, places them as `flex-end` does until they overflow the box, and
 * then at its start (CSS Box Alignment 3 §4.4). A Figma frame at MAX overflows at its start instead,
 * so the two draw alike only while the children fit. `safe center`, as `justify-center-safe`
 * compiles, centers them in the same way, and a Figma frame at CENTER overflows both ends.
 */
const PRIMARY_ALIGNMENTS = new Map<string, { readonly align: PrimaryAlignSpec; readonly where: string }>([
  ...ALIGNMENTS,
  ["safe flex-end", { align: "MAX", where: "while they fit, at the end of" }],
  ["safe center", { align: "CENTER", where: "while they fit, centered on" }],
  ["space-between", { align: "SPACE_BETWEEN", where: "spaced out between the ends of" }],
]);

/**
 * Where `justify-content` places the children of a box that hugs them along its direction with no
 * minimum there. Such a box has no free space, so `space-between` packs them at its start with the
 * gap between them (CSS Box Alignment 3 §5.3, §8). Figma's SPACE_BETWEEN would drop the gap: a real
 * file drew no gap under it beside a filling text on 2026-10-23 (PV), and the owner's Select triggers
 * drew the caret against the value.
 */
const HUGGED_ALIGNMENTS = new Map<string, { readonly align: PrimaryAlignSpec; readonly where: string }>([
  ...PRIMARY_ALIGNMENTS,
  ["space-between", { align: "MIN", where: "with no room to space them out, so packed at the start of" }],
]);

/**
 * Why a box of fixed or filling length that `space-between` sets spaces nothing out, as the box
 * mapping finds once its layers map: it holds one layer in its flow, or one that fills it along its
 * direction. Undefined where it spaces its layers out.
 */
export type UnspacedReason = "lone" | "grows" | "fits";

/** What a box's `space-between` became, by why it spaces nothing out, or where it spaces its layers out. */
const SPACE_BETWEEN_DETAILS = {
  spaced: "spaced out between the ends of the primary axis",
  lone: "with one layer, which `space-between` places as `flex-start` does, so packed at the start of the primary axis",
  grows:
    "beside a layer that grows into the free space, so packed at the start of the primary axis with the gap, which Figma's SPACE_BETWEEN would drop (PV, W5-P3)",
  fits: "the first layer fits its content to the room the other leaves, so the other ends the row either way, and a fill of that room leaves nothing to space out, so packed at the start of the primary axis with the gap, which Figma's SPACE_BETWEEN would drop (PV)",
} as const satisfies Record<UnspacedReason | "spaced", string>;

/**
 * Read the `justify-content: space-between` that {@link readFlow} leaves unread on a box of fixed or
 * filling length, once its layers map and the box mapping knows whether it spaces anything out.
 *
 * @param reader - The box's style.
 * @param unspaced - Why the box spaces nothing out, or undefined where it spaces its layers out.
 */
export function readSpaceBetween(reader: LayerStyle, unspaced: UnspacedReason | undefined): void {
  readWinning(
    reader,
    "justify-content",
    (value) => (value === "space-between" ? value : undefined),
    () => ({ outcome: "literal", detail: SPACE_BETWEEN_DETAILS[unspaced ?? "spaced"] }),
    reader.feed("primaryAlign")
  );
}

/**
 * Read an alignment along one axis, `justify-content` along the box's direction or `align-items`
 * across it, whichever declaration spells it, filling the fields `feed` names.
 */
function readAlign<Align extends PrimaryAlignSpec>(
  reader: LayerStyle,
  longhand: string,
  axis: string,
  alignments: ReadonlyMap<string, { readonly align: Align; readonly where: string }>,
  feed: Feed
): Align | undefined {
  return readWinning(
    reader,
    longhand,
    (value) => alignments.get(value),
    ({ where }) => ({ outcome: "literal", detail: `${where} the ${axis} axis` }),
    feed
  )?.align;
}

/** The direction `flex-direction` gives a flex box, by the value Tailwind compiles. */
const DIRECTIONS = new Map<string, { readonly direction: FlexDirection; readonly detail: string }>([
  ["row", { direction: "HORIZONTAL", detail: "a row, its layers left to right" }],
  ["column", { direction: "VERTICAL", detail: "a column, its layers top to bottom" }],
]);

/**
 * Read the direction and alignments a box lays out its layers by, before its layers map, since they
 * decide how much room each layer has. A flex box is an auto layout along its `flex-direction`, a row
 * unless a column is set, that places its layers by `align-items` and `justify-content`. In a row an
 * unset `justify-content` stays centered, as every published row was drawn. CSS packs a row's layers
 * at the start, which shows only where a row has room to spare. A fixed or filling row with room
 * beside a hugging layer, or a filling row of fixed layers, packs at its start once its layers map,
 * as `leavesRoomAtEnd` in `box-mapping.ts` decides. A row that sets no `align-items` puts its layers
 * at the start across where {@link startsAcross} says, and stays centered elsewhere. A column takes
 * CSS's start on both axes, and
 * its unset `align-items` stretches its layers across it, which {@link roomInside} gives them. A grid
 * that puts every item in one column, as {@link placesInOneColumn} says, and whose capture measured
 * its column as wide as its content box (`trackFits`), is such a column. A grid whose items each
 * span its columns `min(50%, <length>) auto` is a column too, and each such item that is a subgrid
 * a row, as `subgrid-row.ts` reads them. Any other
 * grid places its layers by `place-content`, which {@link readDisplay} reads, so its alignments stay
 * unread. `line-clamp-*` makes a `-webkit-box` column, which sets its text from the top left. A row
 * whose parts set their own `align-self` aligns as {@link readSelfAlignment} says. A block box that
 * {@link stacksBlocks} is a column from the top left, where alignments do not apply.
 *
 * @param flow - The parts in the box's flow, and its icons and label. Only {@link startsAcross}
 *   reads an icon's own alignment.
 * @param box - The box's sizing and limits, which say whether it hugs its layers along its
 *   direction with no minimum, so `justify-content` has no free space to distribute, and the sizing
 *   of the layers inside it, which a column's `align-items` decides as it stretches them or not, and
 *   how its cascade knows whether a list item draws a marker, whether the capture measured a
 *   one-column grid's column as wide as its content box, whether it measured the box's flex line
 *   leaving room for auto margins along it in every mode, and what it measured of a wider grid's
 *   columns and how many of its parts sit out of its flow, which `planGrid` in `grid-layout.ts`
 *   reads.
 * @returns The box's layout, and the alignment its parts set, which {@link settleFlow}
 *   settles once the parts map.
 */
export function readFlow(
  reader: LayerStyle,
  flow: FlowLayers,
  box: {
    readonly sizing: SizingSpec;
    readonly limits: LimitsSpec;
    readonly inside: Feed;
    readonly markers: MarkerReading;
    readonly lineFits: boolean;
    readonly trackFits: boolean;
    readonly freeAlongMain: boolean;
    readonly fitsAlongMain: boolean;
    readonly tableTiles: boolean;
    readonly grid: GridMeasure;
    readonly outOfFlow: number;
  }
): Flow {
  const table = readTableFlow(reader, box.tableTiles);
  if (table !== undefined) {
    return { layout: table, self: undefined };
  }
  const subgrid = readSubgridFlow(
    reader,
    flow.parts.map(({ style }) => style),
    {
      others: flow.others.length,
      instances: flow.parts.filter((part) => part.instance).length,
      outOfFlow: box.outOfFlow,
      sizing: box.sizing,
      limits: box.limits,
      inside: box.inside,
    }
  );
  if (subgrid !== undefined) {
    return { layout: subgrid, self: undefined };
  }
  const grid = planGrid(reader, flow.parts, flow.others.length, {
    sizing: box.sizing,
    limits: box.limits,
    measure: box.grid,
    outOfFlow: box.outOfFlow,
  });
  if (grid !== undefined) {
    return {
      layout: {
        flex: false,
        blocks: false,
        direction: "HORIZONTAL",
        primaryAlign: "MIN",
        counterAlign: "MIN",
        justify: "unset",
        grid,
      },
      self: undefined,
    };
  }
  const display = normalizeCss(reader.raw("display") ?? "");
  const rowsHug = box.sizing.vertical.kind === "hug" && box.limits.minHeight === undefined;
  if (display === "grid" && box.trackFits && placesInOneColumn(reader, flow, rowsHug)) {
    return { layout: ONE_COLUMN_GRID, self: undefined };
  }
  const blocks = stacksBlocks(reader, flow, box);
  if (display === "grid" || display === "-webkit-box" || blocks) {
    const column = display !== "grid";
    return {
      layout: {
        flex: false,
        blocks,
        direction: column ? "VERTICAL" : "HORIZONTAL",
        primaryAlign: column ? "MIN" : "CENTER",
        counterAlign: column ? "MIN" : "CENTER",
        justify: "unset",
      },
      self: undefined,
    };
  }
  const flex = display === "flex" || display === "inline-flex";
  const direction = flex
    ? (readWinning(
        reader,
        "flex-direction",
        (value) => DIRECTIONS.get(value),
        ({ detail }) => ({ outcome: "literal", detail }),
        reader.feed("direction")
      )?.direction ?? "HORIZONTAL")
    : "HORIZONTAL";
  const unset = direction === "VERTICAL" ? "MIN" : "CENTER";
  const self = flex && direction === "HORIZONTAL" ? readSelfAlignment(reader, flow, box) : undefined;
  const column = direction === "VERTICAL";
  const atStart = flex && !column && startsAcross(reader, flow);
  // A row that starts its layers across sets no `align-items` but one that stretches them, which the
  // box mapping reads once its layers map. A set `align-items` stops a column stretching its layers,
  // as `roomInside` reads it.
  // A column that hugs its width stretches each layer of `auto` width to its widest, which no fill
  // draws, so its stretch stays unread there, as `unstretched` in `box-room.ts` notes it, unless every
  // layer sets its own width or its own alignment, as the vertical Button group's members do.
  const stretchable =
    column &&
    (box.sizing.horizontal.kind !== "hug" ||
      (flow.others.length === 0 &&
        flow.parts.every(({ style }) => selfAlignment(style) !== "defers" || style.has("width"))));
  const counterAlign =
    self?.align ??
    (atStart
      ? "MIN"
      : (readAlign(reader, "align-items", "counter", stretchable ? COLUMN_ALIGNMENTS : ALIGNMENTS, [
          ...reader.feed("counterAlign"),
          ...(column ? box.inside : []),
        ]) ?? unset));
  const stretchUnread = atStart && self === undefined && longhandValue(reader, "align-items") !== undefined;
  const hugged =
    flex &&
    (column ? box.sizing.vertical : box.sizing.horizontal).kind === "hug" &&
    (column ? box.limits.minHeight : box.limits.minWidth) === undefined;
  const autoMargins = flex
    ? readAutoMargins(reader, flow, {
        direction,
        free: box.freeAlongMain,
        fits: box.fitsAlongMain,
        hugsRow: box.sizing.horizontal.kind === "hug",
        hugsHeight: box.sizing.vertical.kind === "hug",
        outOfFlow: box.outOfFlow,
      })
    : undefined;
  if (autoMargins?.kind === "centred") {
    return {
      layout: {
        flex,
        blocks: false,
        direction,
        primaryAlign: "CENTER",
        counterAlign: "CENTER",
        justify: "CENTER",
        centresLone: true,
      },
      self: undefined,
    };
  }
  const alignments = hugged ? HUGGED_ALIGNMENTS : PRIMARY_ALIGNMENTS;
  // A box with free space spaces its layers out only where they map to leave it some, so the box
  // mapping reads its `space-between` once they map.
  const spaceBetweenUnread =
    flex &&
    !hugged &&
    autoMargins === undefined &&
    longhandValue(reader, "justify-content") === "space-between";
  // A label that fills before the margin leaves no free space, so the row packs at its start, and so
  // does a row whose layers on one side of a margin fill the rest of it in a frame of their own.
  const restAt = autoMargins?.kind === "rest" ? autoMargins.restAt : undefined;
  const primaryAlign =
    autoMargins?.kind === "label-fills" || restAt !== undefined
      ? "MIN"
      : autoMargins?.kind === "spaced"
        ? (alignments.get("space-between")?.align ?? unset)
        : spaceBetweenUnread
          ? "SPACE_BETWEEN"
          : (readAlign(reader, "justify-content", "primary", alignments, reader.feed("primaryAlign")) ??
            unset);
  const layout: Layout = {
    flex,
    blocks: false,
    direction,
    primaryAlign,
    counterAlign,
    justify:
      restAt !== undefined
        ? "MIN"
        : autoMargins !== undefined
          ? "SPACE_BETWEEN"
          : longhandValue(reader, "justify-content") !== undefined
            ? primaryAlign
            : "unset",
  };
  // A flex item sits in no line box, so `vertical-align` does not apply to it (CSS Flexbox 1 §3), as
  // an avatar's `align-middle` in an Avatar group.
  for (const { style } of flex ? flow.parts : []) {
    style.read(
      "vertical-align",
      (value) => value,
      () => ({ outcome: "dropped", detail: "a flex item sits in no line box, so no line aligns it" }),
      []
    );
  }
  // An `align-self: auto` defers to the box's `align-items` (CSS Box Alignment 3 §6.1), as an unset
  // one does, so the box's alignment draws the item.
  for (const style of flex ? [...flow.parts.map((part) => part.style), ...flow.icons] : []) {
    if (longhandValue(style, "align-self") === "auto") {
      readWinning(
        style,
        "align-self",
        (value) => value,
        () => ({
          outcome: "dropped",
          detail: "`auto` defers to the box's `align-items`, as an unset `align-self` does",
        }),
        []
      );
    }
  }
  const settled = stretchUnread ? { ...layout, stretchUnread: true as const } : layout;
  if (autoMargins?.kind === "label-fills") {
    return { layout: { ...settled, labelFills: true }, self };
  }
  if (restAt !== undefined) {
    return { layout: { ...settled, restAt }, self };
  }
  return { layout: spaceBetweenUnread ? { ...settled, spaceBetweenUnread: true } : settled, self };
}

/**
 * The properties of a grid that size, place or align its tracks or items, which a grid in one column
 * from its start leaves unset. Tailwind writes some as shorthands, as `grid-cols-2` sets
 * `grid-template-columns` and `col-span-2` sets `grid-column`, so the list names both forms.
 */
const GRID_TRACKS = [
  "grid",
  "grid-template",
  "grid-template-columns",
  "grid-template-rows",
  "grid-template-areas",
  "grid-auto-columns",
  "grid-auto-rows",
  "place-items",
  "justify-items",
  "align-items",
  "place-content",
  "justify-content",
  "align-content",
] as const;

/**
 * The properties of a grid item that place or align it in the grid, or that would read as a flex
 * item's share, which a grid item ignores and the column {@link ONE_COLUMN_GRID} draws would not.
 */
const ITEM_PLACEMENT = [
  "grid-area",
  "grid-column",
  "grid-column-start",
  "grid-column-end",
  "grid-row",
  "grid-row-start",
  "grid-row-end",
  "place-self",
  "justify-self",
  "align-self",
  "flex",
  "flex-grow",
  "flex-shrink",
  "flex-basis",
] as const;

/**
 * The row properties a grid in one column may set where its height hugs its rows, each with the
 * values that leave every row its item's height, as {@link placesInOneColumn} reads them.
 *
 * - `grid-auto-rows` at `auto`, `min-content` or `max-content`: a grid of indefinite height has no
 *   free space to stretch an `auto` row into (CSS Grid 1 §11.8), and a block-level item's min-content
 *   and max-content heights are both its height at the column's width (CSS Sizing 3 §5.1), so each
 *   row takes its item's height.
 * - `align-items` at any value but `baseline`: it places each item within its row on the block axis
 *   (CSS Box Alignment 3 §6.1), and a row as tall as its one item leaves no room to place it in.
 */
const HUGGING_ROWS = new Map<string, (value: string) => boolean>([
  ["grid-auto-rows", (value) => ["auto", "min-content", "max-content"].includes(value)],
  ["align-items", (value) => !value.includes("baseline")],
]);

/** Why a grid in one column whose height hugs its rows drops a property of {@link HUGGING_ROWS}. */
export const HUGGING_ROWS_DETAIL =
  "the grid's height hugs its rows, so each row is its one item's height and leaves the item nowhere to move";

/**
 * A `grid-template-columns` a grid in one column may set: a single `100%` track, as the date
 * pickers' Root sets. In layout the track is the grid's content width (CSS Grid 1 §7.2.1), and while
 * the grid's own width depends on its content the track sizes as `auto`, so it draws as the `auto`
 * column does wherever the capture measured `trackFits`.
 */
const FULL_WIDTH_COLUMN = "100%";

/**
 * The other templates a grid in one column may set, as {@link canonicalCss} spells them: a single
 * `minmax(0, 1fr)` track, alone or as `grid-cols-1` compiles it, `repeat(1, minmax(0, 1fr))`, as the
 * Dialog popup sets. Inside a definite grid width the flexible track takes all the free space
 * (CSS Grid 1 §11.7), and its `0` floor keeps an item's least width from widening it, where a bare
 * `1fr` keeps an `auto` floor that does (§12.5). Chromium and WebKit lay a 256px grid whose item holds
 * a 400px box out with a 256px column under either template. While the grid's own width depends on
 * its content, the track takes its items' width, so it too draws as the `auto` column does wherever
 * the capture measured `trackFits`.
 */
const FLEXIBLE_FULL_COLUMNS: ReadonlySet<string> = new Set(["minmax(0,1fr)", "repeat(1,minmax(0,1fr))"]);

/**
 * Why a grid in one column drops a `grid-template-columns` of {@link FULL_WIDTH_COLUMN} or
 * {@link FLEXIBLE_FULL_COLUMNS}.
 */
export const FULL_WIDTH_COLUMN_DETAIL =
  "the grid's one column is its content box's width, as its `100%` or `minmax(0, 1fr)` track sets";

/**
 * Whether a grid puts every item in one column, one row each, in one of two shapes. It sets no
 * track, template or alignment of its own beyond the ones below, and its one `auto` column then
 * stretches to a definite grid width (CSS Grid 1 §7.1, §8.5, §11.8), but no narrower than its widest
 * item's least width (§11.5), so {@link readFlow} takes the grid as a column only where the capture
 * measured that width inside the grid (`trackFits`). Each item stretches across the column (CSS Box
 * Alignment 3 §6.1), and each row takes its item's height. Where the grid's height hugs its rows, a
 * property of {@link HUGGING_ROWS} at a value it lists keeps that so. The templates it may set are
 * {@link FULL_WIDTH_COLUMN} and {@link FLEXIBLE_FULL_COLUMNS}.
 *
 * - A column of parts: the grid flows its items in rows, which is the default, and holds only parts
 *   that set no placement.
 * - A lone text: the grid holds only its own text, with no part or icon, which makes the text its one
 *   anonymous item (CSS Grid 1 §6.1), as Selection item's title does. One item takes one cell
 *   whichever way the grid flows it, and that cell's column is the grid's only one, so the grid may
 *   also set `grid-auto-flow` and size the column with `grid-auto-columns`. The item stretches across
 *   the column `trackFits` measured, so its text sets its lines across the column by its
 *   `text-align`, as a text that fills the column does.
 *
 * Any other box, icon or label that is no part may sit in the grid as an anonymous item, which the
 * rule does not model.
 */
function placesInOneColumn(reader: LayerStyle, flow: FlowLayers, rowsHug: boolean): boolean {
  const autoFlow = normalizeCss(reader.raw("grid-auto-flow") ?? "row");
  const columnOfParts = flow.parts.length > 0 && flow.others.length === 0 && autoFlow === "row";
  const ownTextAlone = flow.parts.length === 0 && flow.icons.length === 0 && flow.others.length === 1;
  const keeps = (property: string): boolean => {
    const value = normalizeCss(reader.raw(property) ?? "");
    if (property === "grid-template-columns") {
      return value === FULL_WIDTH_COLUMN || FLEXIBLE_FULL_COLUMNS.has(canonicalCss(value));
    }
    if (property === "grid-auto-columns") {
      return ownTextAlone;
    }
    return rowsHug && HUGGING_ROWS.get(property)?.(value) === true;
  };
  return (
    (columnOfParts || ownTextAlone) &&
    GRID_TRACKS.every((property) => !reader.has(property) || keeps(property)) &&
    flow.parts.every(({ style }) => ITEM_PLACEMENT.every((property) => !style.has(property)))
  );
}

/**
 * A grid in one column, drawn as a vertical auto layout packed at its start whose unset alignment
 * across stretches its parts, as a flex column's does: {@link roomInside} fills them across a definite
 * width. Grid items and flex items paint alike, in their order (CSS Grid 1 §9, CSS Flexbox 1 §4.3).
 */
const ONE_COLUMN_GRID: Layout = {
  flex: true,
  blocks: false,
  direction: "VERTICAL",
  primaryAlign: "MIN",
  counterAlign: "MIN",
  justify: "unset",
  oneColumnGrid: true,
};

/**
 * How a box's cascade knows whether a list item draws a marker: `resolved` where it read the element
 * and the page's style sheets, as a capture does, and its `::marker` sets no `content` beyond
 * `normal` or `none`, so the item's own `list-style-type` and `list-style-image` say; `content`
 * where its `::marker` sets other `content`, which draws whatever they say (CSS Lists 3 §3.2).
 */
export type MarkerReading = "resolved" | "content";

/**
 * Whether a box lays out as a block container that draws no more than a block box does: a `block`,
 * a `table-caption`, or a `list-item`, a block box with a marker (CSS Display 3 §2.3), that generates no marker: its
 * resolved `list-style-type` and `list-style-image` are both `none` (CSS Lists 3 §3), as Tailwind
 * preflight's `list-style: none` leaves every item of every list the kit draws, and its `::marker`
 * sets no `content` of its own. A list item that draws a marker, or whose marker the cascade cannot
 * resolve, is no such container.
 *
 * @param reader - The box's style.
 * @param markers - How the cascade knows whether a list item draws a marker.
 * @returns True for a block box or a list item with no marker.
 */
export function isPlainBlock(reader: LayerStyle, markers: MarkerReading): boolean {
  const display = normalizeCss(reader.raw("display") ?? "");
  // A caption lays out as a block box in its table's wrapper box (CSS 2.1 §17.4).
  if (display === "block" || display === "table-caption") {
    return true;
  }
  if (display !== "list-item") {
    return false;
  }
  return (
    markers === "resolved" &&
    normalizeCss(reader.resolved("list-style-type") ?? "disc").toLowerCase() === "none" &&
    normalizeCss(reader.resolved("list-style-image") ?? "none").toLowerCase() === "none"
  );
}

/** The gaps a box can declare. */
const GAPS = ["gap", "row-gap", "column-gap"] as const;

/**
 * Whether a block box stacks its layers as blocks: every layer in its flow is a part whose display
 * is block-level, or its one layer is an icon whose display is, as preflight makes an `<svg>` a
 * block, and the box sets no gap that separates its content. A gap separates the columns of a
 * multi-column block and nothing in any other (CSS Box Alignment 3 §8), so elsewhere it leaves the
 * blocks stacked. A part whose display nothing sets may be inline, so it leaves the box as it was.
 */
function stacksBlocks(
  reader: LayerStyle,
  flow: FlowLayers,
  box: { readonly sizing: SizingSpec; readonly markers: MarkerReading; readonly lineFits: boolean }
): boolean {
  const blockLevel = (style: LayerStyle): boolean =>
    BLOCK_LEVEL.has(normalizeCss(style.raw("display") ?? ""));
  const parts =
    flow.parts.length > 0 &&
    flow.others.length === 0 &&
    (flow.parts.every(({ style }) => blockLevel(style)) ||
      spansItsLine(flow, box.sizing.horizontal.kind === "hug", box.lineFits));
  const icon =
    flow.parts.length === 0 && flow.others.length === 1 && flow.last !== undefined && blockLevel(flow.last);
  return (
    isPlainBlock(reader, box.markers) &&
    (parts || icon) &&
    ((gapReach(reader) === "nothing" && !makesColumns(reader)) ||
      GAPS.every((property) => !reader.has(property)))
  );
}

/**
 * Whether a block container's one layer is an inline-level box with a height of its own that spans
 * the container's one line, so it lays out as a block would (CSS 2.1 §9.2.2, §10.3.9):
 *
 * - An inline-block as wide as the container, as TextField's `relative` container holds its
 *   `<input>`. Chromium measured the container exactly as tall and wide as its 36px and 44px input at
 *   both densities, in a 16px `normal` line, on 2026-10-27, and a real file drew the container 384×36
 *   at Dense and 384×44 at Comfortable around the Input set's instance (W5-P4).
 * - An inline-block, inline flex or inline grid box in a container that hugs its width, which shrinks
 *   to fit it (CSS 2.1 §10.3.7), as a Pagination item holds its link, where the capture measured that
 *   the line box adds nothing to it: the container's strut and the layer's baseline decide the line
 *   box's height (CSS 2.1 §10.8), which a 10px box in a 40px line leaves 40px tall, so the layout
 *   rests on the `lineFits` fact. On 2026-11-17 Chromium measured each Pagination item as tall as
 *   its 36px and 44px link in a 24px line, and, with the link's own line height held, first taller
 *   at a 32px line for Previous, whose caret sets its baseline, and 37px for a page link at Dense,
 *   40px and 45px at Comfortable.
 * - An inline flex or inline grid box at a `width` of `100%`, where the capture measured that the
 *   line box adds nothing to it, as List detail's `<li>` holds its `w-full` Button. The box is as
 *   wide as the container's content box, so it fills the one line (CSS 2.1 §10.3.9), and the line
 *   box is as tall as the box, as `lineFits` measures in every mode.
 *
 * @param flow - The box's layers.
 * @param hugs - Whether the box hugs its width.
 * @param lineFits - Whether the capture measured the box's line box adding nothing to its layer.
 */
function spansItsLine(flow: FlowLayers, hugs: boolean, lineFits: boolean): boolean {
  const [only, ...rest] = flow.parts;
  if (only === undefined || rest.length > 0 || !only.style.has("height")) {
    return false;
  }
  const display = normalizeCss(only.style.raw("display") ?? "");
  const full = normalizeCss(only.style.resolved("width") ?? "") === "100%";
  if (display === "inline-block" && full) {
    return true;
  }
  return lineFits && (display === "inline-block" || INLINE_BOXES.has(display)) && (hugs || full);
}

/** The inline-level displays whose box lays out its own content, as a block would sit on a line. */
const INLINE_BOXES: ReadonlySet<string> = new Set(["inline-flex", "inline-grid"]);

/** The reverse flag Tailwind's `space-x-*` multiplies its margins by, 0 unless `space-x-reverse` sets it. */
const SPACE_X_REVERSE = "--tw-space-x-reverse";

/**
 * Read a negative `space-x-*` as the item spacing of a left-to-right flex row that draws every
 * element child as a layer in its flow. Tailwind compiles `-space-x-2` to `--tw-space-x-reverse: 0`,
 * `margin-inline-start: calc(L * var(--tw-space-x-reverse))` and `margin-inline-end: calc(L * calc(1 -
 * var(--tw-space-x-reverse)))` on every child but the last, L being `calc(0.25rem * -2)`. So each
 * child but the last ends -L early, and each child starts that far over the one before (CSS Flexbox 1
 * §9.4), a later sibling painting over an earlier one (§5.4). A Figma row with that negative item
 * spacing draws the same, the later layer on top (probe N7). L binds a synced variable whose code
 * syntax it equals, else it is a literal. Any other shape, a positive `space-x-*` among them, reads
 * nothing, so its rows stay unmapped.
 *
 * @param variables - The synced variables.
 * @returns The reading `BoxCascade.spaceChildren` takes.
 */
export function negativeRowSpacing(variables: VariableIndex): ChildSpacing {
  return (declarations) => {
    const values = new Map(declarations.map(({ property, value }) => [property, normalizeCss(value)]));
    const end = /^calc\((.+) \* calc\(1 - var\(--tw-space-x-reverse\)\)\)$/.exec(
      values.get("margin-inline-end") ?? ""
    )?.[1];
    if (
      end === undefined ||
      values.size !== 3 ||
      values.get(SPACE_X_REVERSE) !== "0" ||
      values.get("margin-inline-start") !== `calc(${end} * var(${SPACE_X_REVERSE}))` ||
      (evaluateLength(end) ?? 0) >= 0
    ) {
      return undefined;
    }
    const itemSpacing = readNumber(end, variables);
    if (itemSpacing === undefined) {
      return undefined;
    }
    const { outcome, detail } = describeNumber(itemSpacing);
    const notes = new Map<string, CoverageNote>([
      [
        SPACE_X_REVERSE,
        {
          outcome: "dropped",
          detail: "0 keeps the margins on the end side of each child, which the item spacing draws",
        },
      ],
      [
        "margin-inline-start",
        {
          outcome: "dropped",
          detail: `0 while \`${SPACE_X_REVERSE}\` is 0, so the start side keeps no margin`,
        },
      ],
      [
        "margin-inline-end",
        {
          outcome,
          detail: `${detail}, the item spacing: every child but the last ends that far early, and a later layer draws on top as a later sibling does`,
        },
      ],
    ]);
    return { itemSpacing, notes };
  };
}

/** An axis that fills the room its parent gives it, as a stretched part fills its row's height. */
const FILL_SIZE: SizeSpec = { kind: "fill" };

/**
 * One layer in a box's flow: its key, which tells it from the box's other layers, as the keys of two
 * instance parts of one set do where both take the set's slot as their name, and its name, which the
 * coverage table names.
 */
export type FlowLayer = { readonly key: string; readonly name: string };

/**
 * The layers in a box's flow: its parts, each with its style and the sizing a stretch across the box
 * fills, and its icons and label.
 */
export type FlowLayers = {
  /**
   * The parts, each with whether it holds text a TEXT property sets, which a grid's tracks read, and
   * whether it shows its own text and no icon or part, which `readCentredLone` in `auto-margins.ts`
   * reads, and whether a BOOLEAN property shows or hides it, which `readRest` there reads, and
   * whether it is an instance part, which a subgrid row cannot regroup into its inset.
   */
  readonly parts: readonly (FlowLayer & {
    readonly style: LayerStyle;
    readonly sizing: Feed;
    readonly editable: boolean;
    readonly onlyText: boolean;
    readonly optional: boolean;
    readonly instance: boolean;
  })[];
  readonly others: readonly FlowLayer[];
  /** The styles of the box's icons in its flow, which {@link startsAcross} reads. */
  readonly icons: readonly LayerStyle[];
  /**
   * The style of the box's last layer in flow, a part or an icon, which `readAutoStart` in
   * `auto-margins.ts` reads, or undefined where the label ends the flow or the box holds no layer.
   */
  readonly last: LayerStyle | undefined;
  /** Whether the box's own label sits right before the last of three or more layers in flow. */
  readonly labelBeforeLast: boolean;
};

/** How a box lays out its layers, and the alignment its parts set, where they set one. */
export type Flow = {
  readonly layout: Layout;
  readonly self: SelfAlignment | undefined;
};

/**
 * A row's alignment that its parts set through `align-self`, beside the row's own `align-items`,
 * which the row draws once its parts map.
 */
type SelfAlignment = {
  /** The alignment the parts that set one ask for, which the row takes. */
  readonly align: CounterAlignSpec;
  /** The row's own `align-items`, where the layers that set none take it. */
  readonly own: { readonly align: CounterAlignSpec; readonly where: string } | undefined;
  /** The keys of the parts that set an alignment. */
  readonly setters: ReadonlySet<string>;
  /** The layers that set none, the icons and the label among them. */
  readonly loose: readonly FlowLayer[];
  /** The keys of the loose parts that draw the same stretched, as {@link stretchesAlike} says. */
  readonly stretchable: ReadonlySet<string>;
  /** The sizing of the loose parts, which the row's `align-items` fills where they stretch. */
  readonly stretching: Feed;
};

/**
 * Whether a part a row places by its `align-items` draws the same stretched across the row's height:
 * a flex row that sets no height or margin of its own, paints nothing, pads the same above and below,
 * and places its own layers across the way the row places it, as Item's `flex items-center` actions
 * do. Stretched, it centers what it holds where the row would center it.
 */
function stretchesAlike(style: LayerStyle, own: CounterAlignSpec): boolean {
  const display = normalizeCss(style.raw("display") ?? "");
  const direction = longhandValue(style, "flex-direction") ?? "row";
  const placed = ALIGNMENTS.get(longhandValue(style, "align-items") ?? "")?.align;
  const unset = (properties: readonly string[]) => properties.every((property) => !style.has(property));
  return (
    (display === "flex" || display === "inline-flex") &&
    direction === "row" &&
    placed === own &&
    unset([
      "height",
      "min-height",
      "max-height",
      "margin-top",
      "margin-right",
      "margin-bottom",
      "margin-left",
    ]) &&
    unset(["background-color", "border-width", "box-shadow", "outline-width"]) &&
    style.resolved("padding-top") === style.resolved("padding-bottom")
  );
}

/**
 * Read the counter alignment of a row whose parts set their own `align-self`, which places a part
 * across the row in place of the row's `align-items` (CSS Box Alignment 3 §6.1), as Item's
 * `item-described:self-start` tops the media and the content beside a description. A Figma auto
 * layout aligns all its layers one way, so the row takes the alignment its parts ask for, where they
 * all ask for one, and each part's `align-self` reads as literal. What becomes of the row's own
 * `align-items` waits for the parts to map, as {@link settleFlow} says. Two alignments, one Figma has
 * no form for, a row that leaves a layer to an unset `align-items`, or an icon that sits elsewhere
 * leave `align-self` unread, so unmapped. An icon as tall as the line sits at its top under any
 * alignment, so it never sits elsewhere. A part whose `auto` margin across places it counts for
 * neither the setters nor the loose layers, and its `align-self` stays unread. Where the row's own
 * alignment draws such a part where its margins place it, the parts' alignment may not move it, and
 * leaves `align-self` unread too.
 *
 * @returns The alignment, or undefined where no part sets one, where it is the row's own, or where the
 *   row cannot draw it, which leaves the row's own `align-items` to decide.
 */
function readSelfAlignment(reader: LayerStyle, flow: FlowLayers, box: RowBox): SelfAlignment | undefined {
  const { parts, others, icons } = flow;
  const selfOf = (style: LayerStyle) => longhandValue(style, "align-self") ?? "auto";
  // Parts agree where their values place them alike, as `start` and `flex-start` do. A row that wraps
  // in reverse sets `flex-start` at its line's end and `start` at its start (CSS Flexbox 1 §5.2), so
  // there they agree only where they are the same value.
  const reversed = longhandValue(reader, "flex-wrap") === "wrap-reverse";
  const alignOf = (value: string) => (reversed ? value : (ALIGNMENTS.get(value)?.align ?? value));
  // A part's `auto` margin across places it in place of its alignment (CSS Flexbox 1 §8.1), so the
  // row's alignment draws it neither way, and its own `align-self` stays unread. A stretch sizes the
  // part across the row, which `selfStretchedRoom` in `box-room.ts` reads.
  const aligned = parts.filter((part) => !movedAcross(part.style, "HORIZONTAL"));
  const setters = aligned.filter((part) => selfAlignment(part.style) === "placed");
  const values = new Set(setters.map((part) => alignOf(selfOf(part.style))));
  const [first] = setters;
  const self = values.size === 1 && first !== undefined ? ALIGNMENTS.get(selfOf(first.style)) : undefined;
  const looseParts = aligned.filter((part) => !setters.includes(part));
  const loose = [...looseParts, ...others];
  const own = ALIGNMENTS.get(longhandValue(reader, "align-items") ?? "");
  // An icon keeps its own height, so it sits where its own alignment places it, or the row's, a
  // stretch at the line's start. The row's one alignment draws it only where that is the parts'.
  const iconAt = (style: LayerStyle): CounterAlignSpec | undefined => {
    const placing = selfAlignment(style);
    if (placing === "placed") {
      return ALIGNMENTS.get(selfOf(style))?.align;
    }
    return placing === "stretches" || (own === undefined && stretchesItems(reader)) ? "MIN" : own?.align;
  };
  // The row's alignment draws a part its auto margins place where they place it: at the end below an
  // `auto` top margin, at the start above an `auto` bottom one, and centered between two. The parts'
  // alignment may not move such a part from where the row's own draws it, its `align-items`, or the
  // center a row draws where that is a stretch or unset, since a part sets its own alignment here.
  const moved = parts
    .filter((part) => movedAcross(part.style, "HORIZONTAL"))
    .map((part) => marginPlace(part.style));
  const fallback = own?.align ?? "CENTER";
  if (
    self === undefined ||
    (loose.length > 0 && own === undefined) ||
    icons.some((style) => iconAt(style) !== self.align && !fillsLine(reader, box, flow, style)) ||
    moved.some((place) => place === fallback && place !== self.align)
  ) {
    return undefined;
  }
  for (const part of setters) {
    const winner = winningLonghand(part.style, "align-self");
    if (winner === undefined) {
      continue;
    }
    // On an instance part the row draws the alignment around the instance, as `readPlacing` says.
    readLonghand(
      part.style,
      winner,
      (read) => read,
      () => ({
        outcome: "literal",
        detail: `${self.where} the counter axis, where the row places its layers`,
      }),
      // The part places itself where the row's alignment draws it.
      reader.feed("counterAlign"),
      reader
    );
  }
  for (const style of icons.filter((icon) => selfAlignment(icon) === "placed")) {
    readWinning(
      style,
      "align-self",
      (read) => read,
      () => ({
        outcome: "literal",
        detail: `${self.where} the counter axis, where the row places its layers`,
      }),
      reader.feed("counterAlign")
    );
  }
  if (own?.align === self.align) {
    return undefined;
  }
  return {
    align: self.align,
    own,
    setters: new Set(setters.map((part) => part.key)),
    loose: loose.map(({ key, name }) => ({ key, name })),
    stretchable: new Set(
      own === undefined
        ? []
        : looseParts.filter((part) => stretchesAlike(part.style, own.align)).map((part) => part.key)
    ),
    stretching: looseParts.flatMap((part) => part.sizing),
  };
}

/** A row's sizing and limits, which set its line's height. */
type RowBox = { readonly sizing: SizingSpec; readonly limits: LimitsSpec };

/**
 * Whether a layer is as tall as a row's line, so every alignment sets it at the line's top. The row
 * lays its layers out on one line, and the layer sets no margin down and a used height in pixels, its
 * `height` within its `min-height` and `max-height` with its padding and border down, which is the
 * line's: in a row of a fixed height, the row's content height, its height less its padding and border
 * down (CSS Flexbox 1 §9.4 step 15), and in a row that hugs its height and sets no height but `auto`
 * and no limit of its own, where every other layer in its flow sets a used height and margins down in
 * pixels no taller than the layer, so the layer is the tallest (§9.4 step 8). The row's own label sets
 * an unknown height.
 */
function fillsLine(
  reader: LayerStyle,
  { sizing, limits }: RowBox,
  { parts, others, icons }: FlowLayers,
  style: LayerStyle
): boolean {
  const valueOf = (layer: LayerStyle, property: string, initial: string) =>
    normalizeCss(layer.resolved(layer.winnerOf(property) ?? property) ?? initial);
  const pixels = (layer: LayerStyle, property: string, initial: string) =>
    evaluateLength(valueOf(layer, property, initial));
  // A limit left at its initial value sets no bound; one that is no length in pixels leaves the used
  // height unknown. A row's cross axis has no automatic least size (CSS Flexbox 1 §4.5).
  const limit = (layer: LayerStyle, property: string, initial: string, none: number) =>
    valueOf(layer, property, initial) === initial ? none : pixels(layer, property, initial);
  const insetsDown = (layer: LayerStyle) => {
    const insets = INSETS_DOWN.map((property) => pixels(layer, property, "0px"));
    return insets.every((inset) => inset !== undefined)
      ? insets.reduce((total, inset) => total + inset, 0)
      : undefined;
  };
  // The border-box height: the `height` within its limits, which the padding and border floor under
  // `border-box` and add to under `content-box` (CSS Sizing 3 §5.2).
  const used = (layer: LayerStyle) => {
    const height = pixels(layer, "height", "auto");
    const least = limit(layer, "min-height", "auto", 0);
    const most = limit(layer, "max-height", "none", Number.POSITIVE_INFINITY);
    const insets = insetsDown(layer);
    if (height === undefined || least === undefined || most === undefined || insets === undefined) {
      return undefined;
    }
    const length = usedLength(height, least, most);
    return valueOf(layer, "box-sizing", "content-box") === "border-box"
      ? Math.max(length, insets)
      : length + insets;
  };
  const outer = (layer: LayerStyle) => {
    const height = used(layer);
    const margins = [pixels(layer, "margin-top", "0px"), pixels(layer, "margin-bottom", "0px")];
    return height === undefined || margins.some((length) => length === undefined)
      ? undefined
      : margins.reduce<number>((total, length) => total + (length ?? 0), height);
  };
  const own = used(style);
  if (
    own === undefined ||
    outer(style) !== own ||
    (longhandValue(reader, "flex-wrap") ?? "nowrap") !== "nowrap"
  ) {
    return false;
  }
  const { vertical } = sizing;
  if (vertical.kind === "fixed") {
    const insets = insetsDown(reader);
    return (
      vertical.length.kind === "literal" && insets !== undefined && vertical.length.value - insets === own
    );
  }
  return (
    vertical.kind === "hug" &&
    limits.minHeight === undefined &&
    limits.maxHeight === undefined &&
    valueOf(reader, "height", "auto") === "auto" &&
    ["min-height", "max-height"].every(
      (property) => !reader.has(property) && reader.winnerOf(property) === undefined
    ) &&
    // The row's other layers are its icons and its label, which holds no height in pixels.
    others.length === icons.length &&
    [...parts.map((part) => part.style), ...icons].every(
      (layer) => layer === style || (outer(layer) ?? Number.POSITIVE_INFINITY) <= own
    )
  );
}

/** The padding and border of a box down a row. */
const INSETS_DOWN = ["padding-top", "padding-bottom", "border-top-width", "border-bottom-width"] as const;

/** Where a row's `auto` margins across set a layer down its line (CSS Flexbox 1 §8.1). */
function marginPlace(style: LayerStyle): CounterAlignSpec {
  const auto = (margin: string) => normalizeCss(style.resolved(margin) ?? "") === "auto";
  const top = auto("margin-top");
  const bottom = auto("margin-bottom");
  return top && bottom ? "CENTER" : top ? "MAX" : "MIN";
}

/** The `align-content` values that leave a wrapping row's first line at its content box's start. */
const LINE_AT_START: ReadonlySet<string> = new Set([
  "normal",
  "stretch",
  "start",
  "flex-start",
  "space-between",
]);

/**
 * Whether a flex row puts its layers at the start across, where its `align-items` is unset or
 * stretches, at `normal` or `stretch` in either spelling, and it runs left to right, as
 * `flex-direction: row` does, in either spelling. A layer of definite height then sits at its line's
 * start, and a layer of `auto` height stretches from there (CSS Flexbox 1 §9.4 step 11). The line
 * starts at the content box's start in a `nowrap` row, whose one line spans the content box (§9.4
 * step 15), and in a `wrap` row whose `align-content`, in either spelling, packs or stretches its
 * lines from the start or puts its first line there with `space-between` (CSS Box Alignment 3 §5.1).
 * Every other row keeps the centered default, as it drew before: a reversed row or column, which
 * `readFlow` takes for a row, one that holds no layer in its flow, one where a part or an icon sets
 * an `align-self` that neither defers to the row nor stretches as the row does, in either spelling,
 * and one where a part or an icon sets an `auto` margin across, which takes the room the line leaves
 * (CSS Flexbox 1 §8.1). The label is the box's own text, an anonymous flex item, which sets neither.
 *
 * @param reader - The row's style.
 * @param flow - The row's layers in flow.
 * @returns Whether the row's layers start at its content box's start across.
 */
function startsAcross(reader: LayerStyle, { parts, others, icons }: FlowLayers): boolean {
  const direction = longhandValue(reader, "flex-direction") ?? "row";
  const wrap = longhandValue(reader, "flex-wrap") ?? "nowrap";
  const line =
    wrap === "nowrap" ||
    (wrap === "wrap" && LINE_AT_START.has(longhandValue(reader, "align-content") ?? "normal"));
  const items = [...parts.map(({ style }) => style), ...icons];
  return (
    direction === "row" &&
    parts.length + others.length > 0 &&
    stretchesItems(reader) &&
    line &&
    !items.some((style) => selfAlignment(style) === "placed" || movedAcross(style, "HORIZONTAL"))
  );
}

/**
 * Settle a box's flow once its parts map: in a row that takes the alignment its parts set, which of
 * its layers stretch across its height, as {@link settleSelfAlignment} decides. Every other box
 * stretches none here.
 *
 * @param reader - The box's style.
 * @param flow - The box's flow, as {@link readFlow} read it.
 * @param layers - The layers of the box's parts in its flow, as mapped.
 * @param variables - The synced variables, whose values across their modes bound the layers' heights.
 * @returns The keys of the layers that stretch.
 */
export function settleFlow(
  reader: LayerStyle,
  flow: Flow,
  layers: readonly ChildLayerSpec[],
  variables: VariableIndex
): ReadonlySet<string> {
  return flow.self === undefined ? new Set() : settleSelfAlignment(reader, flow.self, layers, variables);
}

/**
 * A part's layer as its row draws it once the flow settles: filling the row's height where the row
 * stretches it, by its key, and as it was otherwise.
 *
 * @param layer - The part's layer, as mapped.
 * @param stretched - The keys of the layers the row stretches, as {@link settleFlow} or
 *   {@link settleLine} gives them.
 * @returns The layer.
 */
export function stretchedLayer(
  layer: FrameLayerSpec | InstanceLayerSpec,
  stretched: ReadonlySet<string>
): FrameLayerSpec | InstanceLayerSpec {
  return stretched.has(layer.key) ? { ...layer, sizing: { ...layer.sizing, vertical: FILL_SIZE } } : layer;
}

/**
 * A frame as tall as what it holds: the frame and every frame below it that fills down hugs instead.
 *
 * @param frame - The frame, as mapped.
 * @returns The frame with each fill down turned to a hug.
 */
function huggingDown(frame: FrameLayerSpec): FrameLayerSpec {
  return {
    ...frame,
    sizing: frame.sizing.vertical.kind === "fill" ? { ...frame.sizing, vertical: HUG_SIZE } : frame.sizing,
    children: frame.children.map((child) => (child.kind === "frame" ? huggingDown(child) : child)),
  };
}

/** An axis that hugs what its frame holds. */
const HUG_SIZE: SizeSpec = { kind: "hug" };

/**
 * How a layer in the flow of a flex row that hugs its height takes the row's line, which CSS makes as
 * tall as the row's tallest layer and stretches each part of `auto` height to (CSS Flexbox 1 §9.4
 * steps 8, 11 and 15), as `lineTake` in `box-mapping.ts` decides for each part:
 *
 * - `keeps`: CSS keeps the layer's own height, or the layer fills by its own stretch in a row whose
 *   gate refuses its line, which checks no fill.
 * - `fills`: CSS stretches the part, and its layer draws the same filled down, once the row's line
 *   settles.
 * - `held`: CSS stretches the part, and the kit keeps its own height, which draws the same only where
 *   the part is the line itself.
 */
export type LineTake = "keeps" | "fills" | "held";

/**
 * A layer in the flow of a row that hugs its height, as mapped, how it takes the row's line, and
 * whether it may set the line. An instance that hugs its height draws at its inner root's, so
 * `drawn` holds that root as built in place, which bounds the instance's height.
 */
export type LineLayer = {
  readonly layer: ChildLayerSpec;
  readonly take: LineTake;
  readonly drawn: FrameLayerSpec | undefined;
  /**
   * Whether the layer's height is known well enough to set the line a fill stretches to. An
   * instance's is not, since an override or a hidden instance changes it, and nor is that of a part
   * whose ratio CSS stretches past.
   */
  readonly setsLine: boolean;
};

/** What {@link settleLine} decides for a row that hugs its height. */
export type LineStretch =
  | {
      readonly kind: "settled";
      /** The keys of the layers that fill the row's height. */
      readonly stretched: ReadonlySet<string>;
    }
  | {
      readonly kind: "refused";
      /** The names of the layers whose height Figma cannot draw as CSS stretches them. */
      readonly names: readonly string[];
    };

/**
 * Settle which layers a flex row that hugs its height fills to its line. CSS makes the line as tall as
 * the row's tallest layer and stretches each part of `auto` height to it (CSS Flexbox 1 §9.4 steps 8
 * and 11), while Figma stretches a fill across a hugging row only to the height the row's other layers
 * set (PF). Each layer is bounded at its own height, as `heightBounds` in `layer-bounds.ts` bounds it,
 * one that fills already with every frame inside it hugging, and an instance that hugs its height at
 * its inner root's. A column whose part grows down it maps at its own height, where that part hugs
 * what it holds, since its `0%` basis resolves against no definite height (CSS Flexbox 1 §9.2 step 3).
 *
 * The line's setter is the layer that does not fill with the greatest least height, a layer that
 * keeps its height before one CSS stretches, and one that may set the line before one that may not,
 * where two tie. Where the setter may set the line, as `setsLine` says, each `fills` layer other than
 * the setter fills where it is no taller than the setter in every mode, and where it may not, none
 * does. A layer is no taller than the setter where its greatest height across all modes is no
 * greater than the setter's least, or, where those bounds cannot tell, in each mode of one
 * collection, as a Density mode sets both heights. The row then draws the line CSS draws where:
 *
 * - every layer that fills is no taller than the setter in every mode, except that a layer that fills
 *   already, by its own stretch, and whose greatest height the spec does not hold, as Toolbar's
 *   separator holds a Separator instance, is at its least height no taller than the line;
 * - every part CSS stretches that keeps its height is the line itself, no shorter in any mode than
 *   the tallest of the other layers that keep theirs.
 *
 * Where any fails, the row refuses, naming the parts CSS stretches, and fills none of them.
 *
 * @param layers - The layers of the row's parts, icons and label in its flow, as mapped, and how each
 *   takes the line.
 * @param variables - The synced variables, whose values across their modes bound the layers' heights.
 * @param modes - Each mode of the synced collections, with the variables as it resolves them.
 * @returns The layers that fill, or the layers that refuse.
 */
export function settleLine(
  layers: readonly LineLayer[],
  variables: VariableIndex,
  modes: readonly ModeView[]
): LineStretch {
  const stretching = layers.filter(({ take }) => take !== "keeps");
  if (stretching.length === 0) {
    return { kind: "settled", stretched: new Set() };
  }
  const refused: LineStretch = { kind: "refused", names: stretching.map(({ layer }) => layer.name) };
  const bounded = layers.map((each) => {
    const { layer, drawn } = each;
    const fills = layer.kind !== "icon" && layer.sizing.vertical.kind === "fill";
    const bounding = fills && layer.kind === "frame" ? huggingDown(layer) : (drawn ?? layer);
    return {
      ...each,
      fills,
      boundsIn: (measure: VariableIndex) => heightBounds(bounding, measure),
      bounds: heightBounds(bounding, variables),
    };
  });
  const fits = (max: number | undefined, line: number) => max !== undefined && max <= line;
  const rank = ({ take, setsLine }: (typeof bounded)[number]) =>
    SETTER_RANK.indexOf(take) * 2 + (setsLine ? 0 : 1);
  const [setter] = bounded
    .filter(({ fills }) => !fills)
    .toSorted((one, other) => other.bounds.min - one.bounds.min || rank(one) - rank(other));
  if (setter === undefined) {
    return refused;
  }
  const line = setter.bounds.min;
  const collections = new Set(modes.map((mode) => mode.collection));
  const fitsLine = (each: (typeof bounded)[number]) =>
    fits(each.bounds.max, line) ||
    [...collections].some((collection) =>
      modes.every(
        ({ collection: of, variables: measure }) =>
          of !== collection || fits(each.boundsIn(measure).max, setter.boundsIn(measure).min)
      )
    );
  const filled = bounded.filter(
    (each) => each.fills || (setter.setsLine && each.take === "fills" && each !== setter && fitsLine(each))
  );
  const kept = bounded.filter((each) => !filled.includes(each));
  const drawsLine =
    filled.every((each) =>
      each.fills && each.bounds.max === undefined ? each.bounds.min <= line : fitsLine(each)
    ) &&
    kept.every(
      (each) =>
        each.take === "keeps" ||
        kept.every((other) => other === each || fits(other.bounds.max, each.bounds.min))
    );
  return drawsLine
    ? {
        kind: "settled",
        stretched: new Set(filled.filter(({ fills }) => !fills).map(({ layer }) => layer.key)),
      }
    : refused;
}

/** The order in which a tie for the line's setter prefers the layers by how they take the line. */
const SETTER_RANK: readonly LineTake[] = ["keeps", "held", "fills"];

/**
 * Settle a row that takes the alignment its parts set. A layer that sets none stretches across the
 * row's height, where a fill across a hugging row stretches to the height its other layers set (PF),
 * and so centers what it holds where CSS centers it, as Item's actions do. That draws what CSS draws
 * only where the layer {@link stretchesAlike} and is no taller than the row: its tallest height, as
 * {@link heightBounds} reads it, is no taller than the shortest height of a layer that sets an
 * alignment, in every mode, as Item's actions, one 20px line, beside a content column of at least two
 * lines, or Alert's action, a Button at most 36px tall, beside a title and a description that set at
 * least 44.25px between them. The row's `align-items` then reads as literal through those layers.
 * Where a layer that sets none cannot stretch so, the row cannot place it as CSS does, so
 * `align-items` stays unmapped, naming it. The row tells its layers apart by their keys.
 *
 * @param self - The alignment the row's parts set.
 * @param layers - The layers of the row's parts in its flow, as mapped.
 * @param variables - The synced variables, whose values across their modes bound the layers' heights.
 * @returns The keys of the layers that stretch, none where `align-items` stays unmapped.
 */
function settleSelfAlignment(
  reader: LayerStyle,
  self: SelfAlignment,
  layers: readonly ChildLayerSpec[],
  variables: VariableIndex
): ReadonlySet<string> {
  const { own, setters, loose, stretchable, stretching } = self;
  const names = loose.map(({ name }) => name);
  if (loose.length === 0 || own === undefined) {
    readWinning(
      reader,
      "align-items",
      (read) => read,
      () => ({ outcome: "dropped", detail: "every layer of the row sets its own `align-self`" }),
      []
    );
    return new Set();
  }
  const floor = Math.max(
    ...layers.filter((layer) => setters.has(layer.key)).map((layer) => heightBounds(layer, variables).min)
  );
  const fits = (key: string) => {
    const tallest = heightBounds(
      layers.find((layer) => layer.key === key),
      variables
    ).max;
    return tallest !== undefined && tallest <= floor;
  };
  const stretch = loose.every(({ key }) => stretchable.has(key) && fits(key));
  if (!stretch) {
    markWinning(
      reader,
      "align-items",
      "unmapped",
      `Figma aligns a row's layers one way, so ${listNames(names)} can sit ${own.where} the counter axis only by stretching across it, which draws what CSS draws only for a layer that paints nothing, places its own layers so and is no taller than the layers that set \`align-self\``
    );
    return new Set();
  }
  const [it, places, stretches] =
    loose.length === 1 ? ["it", "places its", "stretches"] : ["them", "place their", "stretch"];
  readWinning(
    reader,
    "align-items",
    (read) => read,
    () => ({
      outcome: "literal",
      detail: `${listNames(names)} ${stretches} across the counter axis and ${places} layers ${own.where} it, where CSS places ${it} ${own.where} the counter axis`,
    }),
    // Every loose layer is a part here, which the stretch fills across the row.
    [...reader.feed("counterAlign"), ...stretching]
  );
  return new Set(loose.map(({ key }) => key));
}

/** The `display` values whose box lays its children out as flex items, which `order` places. */
const FLEX_DISPLAYS: ReadonlySet<string> = new Set(["flex", "inline-flex"]);

/** A position in a list as a word, from 0: first, second, third, then 4th and on. */
function ordinal(place: number): string {
  return ["first", "second", "third"][place] ?? `${place + 1}th`;
}

/**
 * Lay a flex box's parts out in order-modified document order (CSS Flexbox 1 §5.4): by `order`,
 * lowest first, with document order breaking ties, as Command's search addon follows its input in
 * the DOM and draws first through `order-first`. Figma draws layers in list order, so the parts take
 * that order, and each `order` reads as the place it gives. Outside a flex box, beside the box's own
 * icons or label, or with an `order` that is no integer, the parts keep document order and `order`
 * stays unread.
 *
 * @param box - The box's style.
 * @param parts - The box's parts, in document order.
 * @param ownLayers - How many icons and labels the box holds itself, which take no `order`.
 * @returns The parts in the order the box lays them out.
 */
export function orderModified<Part extends { readonly cascade: { readonly style: LayerStyle } }>(
  box: LayerStyle,
  parts: readonly Part[],
  ownLayers: number
): readonly Part[] {
  const orders = parts.map((part) => part.cascade.style.resolved("order"));
  const values = orders.map((order) => (order === undefined ? 0 : Number(normalizeCss(order))));
  if (
    !FLEX_DISPLAYS.has(normalizeCss(box.resolved("display") ?? "")) ||
    ownLayers > 0 ||
    orders.every((order) => order === undefined) ||
    !values.every(Number.isInteger)
  ) {
    return parts;
  }
  const flow = (longhandValue(box, "flex-direction") ?? "").startsWith("column") ? "column" : "row";
  const sorted = parts
    .map((part, index) => ({ part, index, value: values[index] ?? 0 }))
    .toSorted((one, other) => one.value - other.value || one.index - other.index);
  sorted.forEach(({ part }, place) =>
    part.cascade.style.read(
      "order",
      (value) => value,
      () => ({
        outcome: "literal",
        detail: `the layer sits ${ordinal(place)} in the ${flow}'s order-modified document order`,
      }),
      []
    )
  );
  return sorted.map(({ part }) => part);
}
