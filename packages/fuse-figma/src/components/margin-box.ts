/**
 * A part's margins, which Figma has no field for: a margin of zero drops, and the others draw as a
 * transparent frame around the part whose padding is the margins, the part's margin box.
 * `box-mapping.ts` asks once a part maps, with whether a block parent collapses its vertical margins,
 * and gets back the layer its parent holds and, for an instance part, the instance that layer holds,
 * which the stacking of the boxes above reads. It asks again for each icon once the box's layout is
 * known, and gets back the icon's layer and the width it takes along a row. `placement.ts` reads the
 * margins of a root.
 */
import { isDeepStrictEqual } from "node:util";

import { outOfFlow, UNREAD_SHARE } from "./box-room";
import type { RowShare } from "./box-room";
import { selfAlignment } from "./cross-alignment";
import { describeNumber, evaluateLength, normalizeCss, readNumber } from "./css-values";
import type { VariableIndex } from "./css-values";
import { NO_LIMITS, ZERO } from "./kit-spec";
import type { FrameLayerSpec, IconLayerSpec, InstanceLayerSpec, NumberSpec } from "./kit-spec";
import type { CoverageNote, LayerStyle, SpecField } from "./layer-style";
import type { Layout } from "./placement";

/**
 * A box's margins, by their physical sides. The cascade splits `m-*`, `mx-*`, `ms-*` and the other
 * shorthand and logical margins into these, so they cascade side by side.
 */
export const MARGINS = ["margin-top", "margin-right", "margin-bottom", "margin-left"] as const;

/** The margins above and below a box, which leave its width alone. */
export const VERTICAL_MARGINS: ReadonlySet<string> = new Set(["margin-top", "margin-bottom"]);

/** The padding of the frame around a part that draws each of its margins. */
const PADDING_OF = {
  "margin-top": "paddingTop",
  "margin-right": "paddingRight",
  "margin-bottom": "paddingBottom",
  "margin-left": "paddingLeft",
} as const satisfies Record<(typeof MARGINS)[number], SpecField>;

/**
 * An instance part as its parent holds it: the instance itself, or a frame that draws its margins
 * around it, and the instance layer that sits in the parent's tree either way, which the stacking
 * notes with what the instance paints.
 */
export type InstanceMarginBox = {
  readonly layer: FrameLayerSpec | InstanceLayerSpec;
  readonly instance: InstanceLayerSpec;
};

/**
 * Whether a vertical margin of the part at `index` among a block box's layers in flow collapses with
 * another margin it adjoins (CSS 2.1 §8.3.1): the first part's top margin and the last part's bottom
 * margin adjoin the box's own, and a part's top or bottom margin adjoins the bottom or top margin of
 * the part before or after it. Only a margin of the part's that is not zero counts. Two adjoining
 * margins collapse to the larger, so beside a margin of zero the part's margin keeps its length, as a
 * timeline item's `mb-10` does above the next item's zero top margin. A part out of flow, at
 * `index` -1, adjoins nothing.
 *
 * @param styles - The styles of the box's parts in flow, in order.
 * @param index - The part's place among them, or -1 for a part out of flow.
 * @returns True where a margin of the part's collapses with another.
 */
export function adjoinsMargin(styles: readonly LayerStyle[], index: number): boolean {
  if (index === -1) {
    return false;
  }
  const sets = (style: LayerStyle | undefined, property: string) =>
    style !== undefined && evaluateLength(style.resolved(property) ?? "0px") !== 0;
  const own = styles[index];
  return (
    (sets(own, "margin-top") && (index === 0 || sets(styles[index - 1], "margin-bottom"))) ||
    (sets(own, "margin-bottom") && (index === styles.length - 1 || sets(styles[index + 1], "margin-top")))
  );
}

/**
 * Draw a frame part's margins, as {@link drawMargins} says.
 *
 * @param style - The part's style.
 * @param layer - The part's layer as the mapping drew it.
 * @param parent - The part's parent's layout.
 * @param variables - The synced variables a margin can bind.
 * @param collapses - Whether a vertical margin of the part adjoins another margin in a block parent.
 * @param clipped - Whether the parent clips what overflows it and pads nothing across.
 * @param folded - The margins a fold with a sibling settled, as {@link foldSiblingMargins} reads them.
 * @returns The frame around the part, or the layer as it was where it has no margin that maps, and
 *   the layer that draws the part's border box inside it.
 */
export function wrapFrameMargins(
  style: LayerStyle,
  layer: FrameLayerSpec,
  parent: Pick<Layout, "flex" | "blocks" | "direction">,
  variables: VariableIndex,
  collapses: boolean,
  clipped: boolean,
  folded: FoldedMargins
): FrameMarginBox {
  const frame = drawMargins(style, paddedBy(style), layer, parent, variables, collapses, clipped, folded);
  if (frame === undefined) {
    return { layer, box: layer };
  }
  const { visibleProperty: _shown, ...rest } = layer;
  const box: FrameLayerSpec = { ...rest, key: "box", name: "box" };
  return { layer: { ...frame, children: [box] }, box };
}

/**
 * A frame part as its parent holds it: the part's own frame, or a frame that draws its margins around
 * it, and the frame that draws the part's border box either way.
 */
export type FrameMarginBox = {
  readonly layer: FrameLayerSpec;
  readonly box: FrameLayerSpec;
};

/**
 * Draw an instance part's margins, as {@link drawMargins} says. An instance has no margin box of its
 * own, so the frame is the composite's own layer around it, the instance then carries only its own
 * sizing, and the reads of the margins fill the frame `around` it. The frame is a layer of the box
 * that holds the instance, so the reads fill the kind of the box's layer at the part's key and the
 * frame's padding there too, as `readPlacing` in `layer-style.ts` feeds them, which an inner root
 * built in place that is the box must carry. The instance then sits in the frame as `box`, so what
 * the reads below it fill on the instance as a whole moves there.
 *
 * @param style - The inner root's style, built in place.
 * @param layer - The instance layer.
 * @param holder - The style of the box that holds the instance.
 * @param parent - The part's parent's layout.
 * @param variables - The synced variables a margin can bind.
 * @param collapses - Whether a vertical margin of the part adjoins another margin in a block parent.
 * @param clipped - Whether the parent clips what overflows it and pads nothing across.
 * @param folded - The margins a fold with a sibling settled, as {@link foldSiblingMargins} reads them.
 * @returns The layer the parent holds and the instance layer inside it.
 */
export function wrapInstanceMargins(
  style: LayerStyle,
  layer: InstanceLayerSpec,
  holder: LayerStyle,
  parent: Pick<Layout, "flex" | "blocks" | "direction">,
  variables: VariableIndex,
  collapses: boolean,
  clipped: boolean,
  folded: FoldedMargins
): InstanceMarginBox {
  const at = [...holder.path, layer.key];
  const read: MarginRead = (property, map, describe) =>
    holder.readPlacing(style, property, map, describe, [
      ...holder.feed("kind", at),
      ...holder.feed(PADDING_OF[property], at),
    ]);
  const frame = drawMargins(style, read, layer, parent, variables, collapses, clipped, folded);
  if (frame === undefined) {
    return { layer, instance: layer };
  }
  holder.moveFeeds((feed) =>
    feed.field === "instance" && isDeepStrictEqual(feed.path, at)
      ? [{ path: [...at, "box"], field: "instance" }]
      : [feed]
  );
  const { visibleProperty: _shown, ...rest } = layer;
  const instance: InstanceLayerSpec = { ...rest, key: "box", name: "box" };
  return { layer: { ...frame, children: [instance] }, instance };
}

/**
 * An icon as its box draws it: the icon itself, or a frame that draws its margins around it, and the
 * width it takes along a row, its margin box's (CSS Flexbox 1 §9.2).
 */
export type IconMarginBox = {
  readonly layer: FrameLayerSpec | IconLayerSpec;
  /** The icon layer itself, inside the frame of its margins where it has one. */
  readonly icon: IconLayerSpec;
  /** The icon's literal size and literal margins across, or unread where one of them binds a variable. */
  readonly share: RowShare;
};

/**
 * Draw an icon's margins, as {@link drawMargins} says for a part, in a flex parent. An icon in a block
 * parent sits in a line of text, whose margins the frame does not draw. The frame keeps the icon's
 * key, name and BOOLEAN property, and the icon sits in it as a layer named `box` with the fields its
 * reads filled, as Toast's status icon sits 2px lower for its `mt-0.5` in an `items-start` row.
 *
 * @param style - The icon's style.
 * @param icon - The icon layer as the mapping drew it.
 * @param parent - The icon's box's layout.
 * @param variables - The synced variables a margin can bind.
 * @returns The layer the box holds, and the width it takes along a row.
 */
export function wrapIconMargins(
  style: LayerStyle,
  icon: IconLayerSpec,
  parent: Pick<Layout, "flex" | "blocks" | "direction">,
  variables: VariableIndex
): IconMarginBox {
  const fixed = { kind: "fixed", length: icon.size } as const;
  const frame = drawMargins(
    style,
    paddedBy(style),
    { ...icon, sizing: { horizontal: fixed, vertical: fixed } },
    { ...parent, blocks: false },
    variables,
    false,
    false,
    NO_FOLD
  );
  const across = frame === undefined ? [] : [frame.paddingLeft, frame.paddingRight];
  const share = [icon.size, ...across].reduce<RowShare>(
    (sum, length) =>
      sum.kind === "pixels" && length.kind === "literal"
        ? { kind: "pixels", value: sum.value + length.value }
        : UNREAD_SHARE,
    { kind: "pixels", value: 0 }
  );
  if (frame === undefined) {
    return { layer: icon, icon, share };
  }
  const { visibleProperty: _shown, ...rest } = icon;
  const box: IconLayerSpec = { ...rest, key: "box", name: "box" };
  return { layer: { ...frame, children: [box] }, icon: box, share };
}

/**
 * Read a margin of a part, which `map` maps to the padding of the frame around the part, filling the
 * fields the margin draws.
 */
type MarginRead = (
  property: (typeof MARGINS)[number],
  map: (value: string) => NumberSpec | undefined,
  describe: (spec: NumberSpec) => CoverageNote
) => NumberSpec | undefined;

/** Read a frame part's or an icon's margins as the padding of the frame around it. */
function paddedBy(style: LayerStyle): MarginRead {
  return (property, map, describe) => style.read(property, map, describe, style.feed(PADDING_OF[property]));
}

/**
 * The layer whose margins a frame draws: a frame or instance part, or an icon with its fixed size.
 */
type MarginedLayer =
  | FrameLayerSpec
  | InstanceLayerSpec
  | (IconLayerSpec & { readonly sizing: FrameLayerSpec["sizing"] });

/**
 * The frame that draws a part's margins, with no layers yet, or undefined where no margin maps. A
 * margin of zero adds no space, so it drops, as Item's title and description reset a `<p>`'s margins
 * with `m-0`. A flex item's other margins add to the space between it and its siblings and its
 * parent's edge, and never collapse (CSS Flexbox 1 §4.2), so a transparent frame around the part,
 * hugging it, whose padding is the margins, draws the part's margin box. The frame keeps the part's
 * key, name and BOOLEAN property, so hiding the part hides its margin too, and the part's own box sits
 * in it as a layer named `box`. They map at a positive length, on a part in a flex parent's flow whose
 * sides are fixed or hug: a negative margin pulls a sibling closer, which no padding draws, and a
 * margin beside a fill takes room from it. Where any of them does not map, none does, so no frame
 * draws part of a margin.
 *
 * A flex item that its own `align-self: stretch` fills across its parent's direction draws every
 * margin in a frame that fills across in the parent's direction and hugs the item along it, which
 * fills the frame across: the item spans the flex line less its margins (CSS Flexbox 1 §9.4 step 11),
 * as Toolbar's separator sits 4px short of the bar's items at each end.
 *
 * A part that fills a column across draws its margins above and below it in a frame that fills
 * across and hugs down, as a menu separator's `my-1` sets it 4px from the rows around it. Its margins
 * across stay with the part, for the column's separator rule to read (`full-bleed.ts`), unless the part
 * sets no width of its own and none of them is negative: then the column stretches it to its width less
 * those margins, which the frame draws as its padding across too. A block
 * column's vertical margins collapse where they adjoin another margin (CSS 2.1 §8.3.1), so there the
 * frame draws them only where `collapses` says no margin adjoins them.
 *
 * Such a part at `width: 100%` keeps its width past a start margin, so it reaches past the column's
 * end by that margin (CSS 2.1 §10.3.3). In a column that clips and pads nothing across, the clip cuts
 * it there (CSS Overflow 3 §3), so it shows from the start margin to the column's end, as
 * `Sidebar.Separator`'s `data-horizontal:w-full mx-2` does in `Sidebar.Content`. There the frame also
 * pads a positive literal start margin, and the end margin drops, since it shows nothing.
 *
 * A flex item that fills its row and hugs across takes the row's free space with its margins (CSS
 * Flexbox 1 §9.7), so a frame that fills the row and hugs across, padded by the margins, holds the
 * item, which fills it along the row, as a calendar's `flex-1 mx-2` month heading sits between its
 * buttons.
 */
function drawMargins(
  style: LayerStyle,
  read: MarginRead,
  layer: MarginedLayer,
  parent: Pick<Layout, "flex" | "blocks" | "direction">,
  variables: VariableIndex,
  collapses: boolean,
  clipped: boolean,
  folded: FoldedMargins
): FrameLayerSpec | undefined {
  const unfolded = dropZeroMargins(style);
  dropFoldedMargins(style, folded);
  const zero = (property: string): boolean => {
    const left = folded.get(property);
    return left === undefined ? unfolded(property) : left.value === 0;
  };
  const { horizontal, vertical } = layer.sizing;
  // A flex item that its own `align-self`, `stretch` or `normal`, fills across its parent's direction.
  const stretched =
    parent.flex &&
    selfAlignment(style) === "stretches" &&
    layer.sizing[parent.direction === "HORIZONTAL" ? "vertical" : "horizontal"].kind === "fill" &&
    layer.sizing[parent.direction === "HORIZONTAL" ? "horizontal" : "vertical"].kind !== "fill";
  const across =
    !stretched && parent.direction === "VERTICAL" && horizontal.kind === "fill" && vertical.kind !== "fill";
  const overshoots = across && clipped && overshootsEnd(style, zero, variables);
  // A part with no width of its own that the column stretches across spans the column less its
  // margins (CSS 2.1 §10.3.3, CSS Flexbox 1 §9.4 step 11), so a margin across that is no negative
  // length insets it, as the palette's input sits `surface-gap-sm` in from its edges. A negative one
  // stays with the column's separator rule (`full-bleed.ts`).
  const insetAcross =
    across &&
    !overshoots &&
    normalizeCss(style.resolved("width") ?? "auto") === "auto" &&
    ["margin-left", "margin-right"].every((property) => {
      const spec = readNumber(style.resolved(property) ?? "0px", variables);
      return spec !== undefined && (spec.kind !== "literal" || spec.value >= 0);
    });
  const set = MARGINS.filter(
    (property) =>
      style.has(property) &&
      !zero(property) &&
      (!across || VERTICAL_MARGINS.has(property) || insetAcross || (overshoots && property === "margin-left"))
  );
  const fixedOrHugs = horizontal.kind !== "fill" && vertical.kind !== "fill";
  // A flex item that fills its row along it and hugs across, as a heading's `flex-1` beside its
  // buttons, takes the free space with its margins (CSS Flexbox 1 §9.7), which a frame that fills
  // along the row and pads the margins draws around the item that fills it.
  const grows =
    !stretched &&
    parent.flex &&
    parent.direction === "HORIZONTAL" &&
    growsFromZero(style) &&
    horizontal.kind === "fill" &&
    vertical.kind !== "fill";
  const length = (value: string): NumberSpec | undefined => {
    const spec = readNumber(value, variables);
    return spec?.kind === "literal" && spec.value < 0 ? undefined : spec;
  };
  const lengthOf = (property: (typeof MARGINS)[number]): NumberSpec | undefined => {
    const left = folded.get(property);
    return left === undefined
      ? length(style.resolved(property) ?? "")
      : { kind: "literal", value: left.value };
  };
  const maps = set.every((property) => lengthOf(property) !== undefined);
  const flows = parent.flex || (parent.blocks && !collapses);
  if (
    set.length === 0 ||
    !flows ||
    outOfFlow(style) ||
    !(fixedOrHugs || across || stretched || grows) ||
    !maps
  ) {
    return undefined;
  }
  if (overshoots && style.has("margin-right") && !zero("margin-right")) {
    style.mark("margin-right", "dropped", CLIPPED_END, []);
  }
  // A frame part's or an icon's own box moves into the frame, and so do the fields its reads filled.
  // An instance keeps its fields, which the build diffs against the inner variant.
  if (layer.kind !== "instance") {
    style.relocateFeeds("box", new Set());
  }
  const margin = (property: (typeof MARGINS)[number]): NumberSpec =>
    (set.includes(property)
      ? read(
          property,
          () => lengthOf(property),
          (spec) =>
            spec.kind !== "literal"
              ? describeNumber(spec)
              : folded.has(property)
                ? {
                    outcome: "literal",
                    detail: `${spec.value}px of padding on a frame around the part, the margin less the negative start margin of the part after it, which pulls back into it`,
                  }
                : overshoots && property === "margin-left"
                  ? {
                      outcome: "literal",
                      detail: `${spec.value}px of padding at the start of a frame around the part, which keeps its 100% width past the margin, so its column's clip cuts its end`,
                    }
                  : {
                      outcome: "literal",
                      detail: `${spec.value}px of padding on a frame around the part, the space the margin adds`,
                    }
        )
      : undefined) ?? ZERO;
  const frame: FrameLayerSpec = {
    kind: "frame",
    key: layer.key,
    name: layer.name,
    direction: across ? "VERTICAL" : stretched ? parent.direction : "HORIZONTAL",
    sizing: stretched
      ? stretchedFrame(parent.direction)
      : grows
        ? { horizontal: { kind: "fill" }, vertical: { kind: "hug" } }
        : across
          ? { horizontal: { kind: "fill" }, vertical: { kind: "hug" } }
          : { horizontal: { kind: "hug" }, vertical: { kind: "hug" } },
    limits: NO_LIMITS,
    clips: false,
    paddingTop: margin("margin-top"),
    paddingRight: margin("margin-right"),
    paddingBottom: margin("margin-bottom"),
    paddingLeft: margin("margin-left"),
    itemSpacing: ZERO,
    primaryAlign: across || stretched || grows ? "MIN" : "CENTER",
    counterAlign: across || stretched || grows ? "MIN" : "CENTER",
    cornerRadius: ZERO,
    fill: undefined,
    stroke: undefined,
    shadows: [],
    opacity: 1,
    children: [],
  };
  return layer.visibleProperty === undefined ? frame : { ...frame, visibleProperty: layer.visibleProperty };
}

/**
 * The sizing of the frame around a stretched flex item: it fills across its parent's direction, as
 * the item's margin box spans the flex line (CSS Flexbox 1 §9.4 step 11), and hugs the item along it.
 */
function stretchedFrame(direction: Layout["direction"]): FrameLayerSpec["sizing"] {
  return direction === "HORIZONTAL"
    ? { horizontal: { kind: "hug" }, vertical: { kind: "fill" } }
    : { horizontal: { kind: "fill" }, vertical: { kind: "hug" } };
}

/**
 * Whether a flex item grows from a zero basis with no width of its own, as `flex-1` sets it (CSS
 * Flexbox 1 §7.1.1), so the row's free space less its margins is its width. A `100%` width fills
 * the same row from the whole row's width and pushes its margins past it, so it is no such item.
 */
function growsFromZero(style: LayerStyle): boolean {
  return normalizeCss(style.resolved("flex") ?? "") === "1" && !style.has("width");
}

/** Why the end margin of a part that overshoots its clipping column drops. */
const CLIPPED_END =
  "the part keeps its 100% width past its start margin, so it reaches past its column's end, which clips it, and the end margin shows nothing";

/**
 * Whether a part is as wide as its column and sets a positive literal start margin, and its end
 * margin is zero or a positive literal, so it reaches past the column's end by the start margin.
 *
 * @param style - The part's style.
 * @param zero - The test of whether a margin of the part is zero.
 * @param variables - The synced variables a margin can bind, which make it no literal.
 * @returns True where the part overshoots the column's end.
 */
function overshootsEnd(
  style: LayerStyle,
  zero: (property: string) => boolean,
  variables: VariableIndex
): boolean {
  const positive = (property: string) => {
    const spec = readNumber(style.resolved(property) ?? "", variables);
    return spec?.kind === "literal" && spec.value > 0;
  };
  const end = !style.has("margin-right") || zero("margin-right") || positive("margin-right");
  return normalizeCss(style.resolved("width") ?? "") === "100%" && positive("margin-left") && end;
}

/**
 * Drop a part's margins of zero, which add no space, as Item's title and description reset a `<p>`'s
 * margins with `m-0`.
 *
 * @param style - The part's style.
 * @returns The test of whether the style's margin on a side is zero.
 */
export function dropZeroMargins(style: LayerStyle): (property: string) => boolean {
  const zero = (property: string) => evaluateLength(style.resolved(property) ?? "") === 0;
  for (const property of MARGINS.filter((side) => style.has(side) && zero(side))) {
    style.read(
      property,
      (value) => value,
      () => ({ outcome: "dropped", detail: "a zero margin adds no space" }),
      []
    );
  }
  return zero;
}

/** What a box is to the fold of its negative margins: what it paints, its size and its parent. */
export type FoldingBox = {
  /** Whether the box paints a fill, a stroke, a shadow or a background blur. */
  readonly paints: boolean;
  /**
   * Whether the box's width hugs what it holds, and whether its height does with no `min-height` or
   * `max-height`, which could set its border box apart from its content.
   */
  readonly hugs: { readonly horizontal: boolean; readonly vertical: boolean };
  /** Whether the box is a flex item in a row. */
  readonly inFlexRow: boolean;
  /**
   * The box's margins a fold with the part before it settled, as {@link foldSiblingMargins} reads
   * them. That fold owns them, so this one leaves them alone.
   */
  readonly siblingFolded: FoldedMargins;
  /** Whether an absolute part takes the box as its containing block. */
  readonly placesAbsolute: boolean;
};

/**
 * Fold a negative margin of a row's item into the padding on its side, where the box paints nothing.
 * A flex item's outer size along the row is its margin box (CSS Flexbox 1 §9.2, CSS 2.1 §8.3), so a
 * negative end margin of 4px takes 4px from the room it uses and pulls the next item, or the row's
 * end, 4px nearer its content. A box that paints nothing and hugs its width shows only its content,
 * which sits in the same place when the 4px come off its padding instead. Across the row the item's outer cross
 * size is its margin box too (CSS Flexbox 1 §9.4), which sizes the row's line and places the item in
 * it, so a box that hugs its height with no height limit folds its top and bottom margins alike, as
 * Data table filter's chip strip takes back its 2px focus room with `-m-0.5 p-0.5`. A height or a
 * height limit, or a height the build cannot read, could hold the box at a height its content does
 * not set, where the fold would move the content, so the margins stay unmapped beside one. An
 * absolute part places itself from the padding edge of its containing block (CSS Position 3 §3.1),
 * which the fold moves by the margin, so a box that is one folds no margin. The fold moves the box's edge to its content's edge, so a box that
 * clips cuts what its layers draw past that edge, as the strip cuts its chip's `shadow-xs`, which the
 * padding left room for. Figma has no negative padding, so the fold holds only where the padding less
 * the margin is 0 or more in every mode, and where it reads a variable, only where a synced variable's
 * formula is that difference. A start margin that {@link foldSiblingMargins} folds into the end margin
 * of the part before it belongs to that fold, which already gives back the space the margin takes, so
 * this one leaves it and the padding as they are.
 *
 * @param style - The box's style.
 * @param side - The side of the margin and the padding.
 * @param box - What the box paints, whether it hugs, and whether it sits in a row.
 * @param variables - The synced variables the folded padding can bind.
 * @returns The padding on that side, with both declarations read, or undefined where nothing folds.
 */
export function foldNegativeMargin(
  style: LayerStyle,
  side: "left" | "right" | "top" | "bottom",
  box: FoldingBox,
  variables: VariableIndex
): NumberSpec | undefined {
  const marginProperty = `margin-${side}` as const;
  const paddingProperty = `padding-${side}`;
  const across = side === "top" || side === "bottom";
  const margin = evaluateLength(style.resolved(marginProperty) ?? "");
  const padding = style.resolved(paddingProperty) ?? "0px";
  const hugs = across ? box.hugs.vertical : box.hugs.horizontal;
  if (
    margin === undefined ||
    margin >= 0 ||
    box.paints ||
    !hugs ||
    !box.inFlexRow ||
    box.placesAbsolute ||
    box.siblingFolded.has(marginProperty)
  ) {
    return undefined;
  }
  const held = readNumber(padding, variables);
  const least = held?.kind === "literal" ? held.value : held && variables.minimum(held.variable);
  if (held === undefined || least === undefined || least + margin < 0) {
    return undefined;
  }
  const ref = held.kind === "literal" ? undefined : variables.lookupAffine(`calc(${padding} + ${margin}px)`);
  const folded: NumberSpec | undefined =
    held.kind === "literal"
      ? { kind: "literal", value: held.value + margin }
      : ref && { kind: "variable", variable: ref };
  if (folded === undefined) {
    return undefined;
  }
  const field = PADDING_OF[marginProperty];
  const { outcome, detail } = describeNumber(folded);
  style.read(
    paddingProperty,
    () => folded,
    () => ({ outcome, detail: `${detail}, this padding less the negative margin on its side` }),
    style.feed(field)
  );
  style.read(
    marginProperty,
    () => folded,
    () => ({
      outcome,
      detail: `${detail}, the padding on its side less this margin, since the box paints nothing and its ${across ? "height" : "width"} hugs`,
    }),
    style.feed(field)
  );
  return folded;
}

/** A margin that a fold with a sibling settled: the pixels it leaves on its side, and why. */
export type FoldedMargin = { readonly value: number; readonly detail: string };

/** The margins of one box that folds with a sibling settled, by property. */
export type FoldedMargins = ReadonlyMap<string, FoldedMargin>;

/** A box no fold with a sibling settles. */
export const NO_FOLD: FoldedMargins = new Map();

/**
 * Fold a row item's negative start margin into the end margin of the item before it, as the
 * `-ms-8` a Breadcrumb list gives a separator pulls back into the `me-8` it gives the item before
 * it. A flex item's outer size along the row is its margin box (CSS Flexbox 1 §9.2), so the two
 * margins together add their sum to the space between the items, the row's gap aside. Where that
 * sum is 0 or more, the item before keeps it as its end margin and the item after keeps no start
 * margin, which places both where the row draws them, and Figma needs no negative padding. The
 * fold holds only for two literal margins next to each other in a row that runs from left to
 * right, and the other margins of either item map as they would alone. This fold owns a start
 * margin it settles, which {@link foldNegativeMargin} then leaves alone, so the margin's pull comes
 * off the space once.
 *
 * @param styles - The styles of the row's parts in flow, in order.
 * @param row - Whether the parts sit in a flex row that runs from left to right.
 * @param variables - The synced variables a margin can read, which make it no literal.
 * @returns The margins each item keeps after a fold, by its style, and none for an item that folds
 *   nothing.
 */
export function foldSiblingMargins(
  styles: readonly LayerStyle[],
  row: boolean,
  variables: VariableIndex
): ReadonlyMap<LayerStyle, FoldedMargins> {
  const folds = new Map<LayerStyle, Map<string, FoldedMargin>>();
  if (!row) {
    return folds;
  }
  const literal = (style: LayerStyle, property: string): number | undefined => {
    const spec = readNumber(style.resolved(property) ?? "", variables);
    return spec?.kind === "literal" ? spec.value : undefined;
  };
  styles.forEach((after, index) => {
    const before = styles[index - 1];
    const pull = literal(after, "margin-left");
    const room = before === undefined ? undefined : literal(before, "margin-right");
    if (before === undefined || pull === undefined || room === undefined || pull >= 0 || room + pull < 0) {
      return;
    }
    const left = room + pull;
    const add = (style: LayerStyle, property: string, margin: FoldedMargin) => {
      folds.set(style, new Map([...(folds.get(style) ?? []), [property, margin]]));
    };
    add(before, "margin-right", {
      value: left,
      detail: `the part after it pulls back ${-pull}px into this margin with its negative start margin, which leaves ${left}px between them besides the row's gap`,
    });
    add(after, "margin-left", {
      value: 0,
      detail: `the part pulls back into the end margin of the part before it, which keeps the ${left}px the two margins add up to`,
    });
  });
  return folds;
}

/**
 * Read the margins a fold with a sibling left at zero, which add no space.
 *
 * @param style - The box's style.
 * @param folded - The margins the fold settled.
 */
function dropFoldedMargins(style: LayerStyle, folded: FoldedMargins): void {
  for (const [property, { value, detail }] of folded) {
    if (value === 0) {
      style.read(
        property,
        (written) => written,
        () => ({ outcome: "dropped", detail }),
        []
      );
    }
  }
}
