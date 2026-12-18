/**
 * The place a kit module declares for an absolute icon, which the build takes as declared and reads
 * from no CSS rule. {@link DeclaredIconPlace} lists the icons that have one. Figma draws each as its
 * box's last layer, over the box's flow, as CSS paints a positioned box over the flow.
 *
 * A declared place applies to an absolute icon. An icon at `position: static` is in its box's flow
 * in CSS, so it maps there as an icon without a declared place does. The build checks a declared
 * icon whose `position` is not static against its declaration: its `position`, that its box is its
 * containing block and draws no border by a physical or a flow-relative border width, its offsets,
 * its size and its `rotate`, and that nothing in its box paints after it. So a changed offset, size
 * or turn fails the build instead of drawing a stale place.
 *
 * `accordion-caret.chromium.test.ts` holds the caret's place to Chromium's layout of the real
 * `Accordion.Item` in every mode, at three host widths and with a label that wraps: the caret's box,
 * its turn, and that it paints on top. A caret the build maps in its trigger's flow in a rest cell
 * has no place, which fails that test. An absolute icon whose kit module declares no place stays in
 * its box's flow with its `position` unmapped. #846 records why the kit reads no general rule for
 * one.
 */
import { flowRelativeEdges } from "../capture/winners";
import { bordersNothing, holdsAbsolutes } from "./absolute-placement";
import type { IconCascade, PaintedBeside } from "./box-cascade";
import { ownTurn } from "./box-transform";
import { KitUnmappable } from "./build-errors";
import { evaluateLength, normalizeCss } from "./css-values";
import type { EdgePlacementSpec, IconLayerSpec, InstanceAxisPlacementSpec } from "./kit-spec";
import type { LayerStyle } from "./layer-style";

/**
 * Where `accordion-kit.ts` declares the `infodropdown` caret sits in its trigger,
 * `absolute end-0 size-4` in a `relative flex items-center` trigger with no border, inside its `pe-6`
 * end padding:
 * its right edge on the trigger's right edge, its centre on the trigger's centre, 16px square, and a
 * half turn in an open item. Figma keeps that place by MAX × CENTER as the trigger resizes (N11).
 */
export type CaretPlace = {
  /** The set whose kit module declares the place. */
  readonly set: "accordion-item";
  /** The key of the part that holds the icon. */
  readonly part: "trigger";
  /** The icon, by its name in the icon set. */
  readonly icon: "CaretDown";
  /** The value of the set's `variant` axis in each cell that declares the place. */
  readonly variant: "infodropdown";
  /** The icon's right edge, in pixels inside its box's right edge, which MAX keeps. */
  readonly end: 0;
  /** The icon's width and height in pixels. */
  readonly size: 16;
  /** The icon's turn in the cell, as Figma's `rotation` counts it: none closed, a half turn open. */
  readonly turn: 0 | 180;
};

/**
 * Where `meter-kit.ts` declares the status icon sits in a Meter's value,
 * `absolute start-0 top-0.5 size-4` in a `relative` value with no border, whose `ps-5` keeps the
 * value's text 20px from its start: its left edge on the value's left edge, its top 2px below the
 * value's top, 16px square and unturned. Figma keeps that place by MIN × MIN.
 */
export type StatusIconPlace = {
  /** The set whose kit module declares the place. */
  readonly set: "meter";
  /** The key of the part that holds the icon. */
  readonly part: "value";
  /** The icon, by its name in the icon set: the tone table's warning or success glyph. */
  readonly icon: "Warning" | "CheckCircle";
  /** The icon's left edge, in pixels inside its box's left edge, which MIN keeps. */
  readonly start: 0;
  /** The icon's top edge, in pixels below its box's top edge, which MIN keeps. */
  readonly top: 2;
  /** The icon's width and height in pixels. */
  readonly size: 16;
};

/**
 * Where a kit module declares an absolute icon sits in its box. Two icons have one: Accordion item's
 * `infodropdown` caret ({@link CaretPlace}) and Meter's status icon ({@link StatusIconPlace}). Each
 * field is a literal type, and `manifestDefinition` refuses a place on any icon but the one `icon`
 * names, in the part `part` names, of the set `set` names, and for the caret in the cells of its
 * `variant` ({@link placeRefusal}).
 */
export type DeclaredIconPlace = CaretPlace | StatusIconPlace;

/** The offsets an absolute box can set. */
const OFFSETS = ["top", "right", "bottom", "left"] as const;

/** An offset a declared place sets, and the parent's edge it measures from. */
type DeclaredOffset = {
  readonly property: (typeof OFFSETS)[number];
  readonly value: number;
  /** How the offset's coverage row names its parent's edge, such as "below its parent's top edge". */
  readonly from: string;
  /** The Figma constraint that keeps the offset. */
  readonly keeps: "MIN" | "MAX";
};

/** Everything a declared place declares, and the place Figma draws. */
type DeclaredCss = {
  /** The kit module that declares the place. */
  readonly module: string;
  /** The `variant` whose cells own the place, undefined where every cell of the set does. */
  readonly variant: string | undefined;
  /** The offsets the place sets. It leaves every other one `auto`. */
  readonly offsets: readonly DeclaredOffset[];
  /** The icon's width and height in pixels. */
  readonly size: number;
  /** The icon's turn, as Figma's `rotation` counts it. */
  readonly turn: number;
  readonly placement: EdgePlacementSpec<InstanceAxisPlacementSpec>;
};

/** What a declared place declares, by the set that declares it. */
function declaredCss(place: DeclaredIconPlace): DeclaredCss {
  if (place.set === "accordion-item") {
    return {
      module: "accordion-kit.ts",
      variant: place.variant,
      offsets: [{ property: "right", value: place.end, from: "from its parent's right edge", keeps: "MAX" }],
      size: place.size,
      turn: place.turn,
      placement: {
        kind: "edges",
        within: "parent",
        horizontal: { kind: "end", end: place.end },
        vertical: { kind: "centre", offset: 0 },
      },
    };
  }
  return {
    module: "meter-kit.ts",
    variant: undefined,
    offsets: [
      { property: "left", value: place.start, from: "from its parent's left edge", keeps: "MIN" },
      { property: "top", value: place.top, from: "below its parent's top edge", keeps: "MIN" },
    ],
    size: place.size,
    turn: 0,
    placement: {
      kind: "edges",
      within: "parent",
      horizontal: { kind: "start", start: place.start },
      vertical: { kind: "start", start: place.top },
    },
  };
}

/**
 * Why an icon may not take a declared place, or undefined where it may: the place belongs to the
 * icon, the part and the set it names, and for a place that names a `variant`, to that variant's
 * cells.
 *
 * @param place - The declared place.
 * @param owner - The icon's set, the key of its part, its key, its name and its cell's `variant`.
 * @returns The refusal, a defect in the kit module that declares the place, or undefined.
 */
export function placeRefusal(
  place: DeclaredIconPlace,
  owner: {
    readonly set: string;
    readonly part: string | undefined;
    readonly key: string;
    readonly icon: string;
    readonly variant: string | undefined;
  }
): string | undefined {
  const { variant } = declaredCss(place);
  const owned =
    place.set === owner.set &&
    place.part === owner.part &&
    place.icon === owner.icon &&
    (variant === undefined || variant === owner.variant);
  if (owned) {
    return undefined;
  }
  const cells = variant === undefined ? "any of its cells" : `its ${variant} cells`;
  return `${owner.set}: the ${owner.icon} icon ${owner.key} of ${owner.part ?? "the root"} declares a place at variant ${owner.variant ?? "none"}, which only the ${place.icon} icon of ${place.set}'s ${place.part} takes, in ${cells}`;
}

/**
 * Place an icon where its kit module declares it, out of its box's auto layout. Its `position` and
 * the offsets the place sets land as literals of the declared place. An icon at `position: static`
 * keeps its layer as it maps in its box's flow.
 *
 * @param place - The declared place.
 * @param cascade - The icon's style, its box's style, and what its box paints beside it.
 * @param icon - The icon's layer, as it maps in the flow.
 * @param variant - The variant's key, for the error.
 * @returns The icon's layer with its placement, or as it maps in the flow.
 * @throws KitUnmappable where the captured icon or its box no longer declares what the place stands
 *   for, a kit module the component's CSS has outgrown.
 */
export function placeDeclaredIcon(
  place: DeclaredIconPlace,
  cascade: IconCascade,
  icon: IconLayerSpec,
  variant: string
): IconLayerSpec {
  const { style } = cascade;
  if (normalizeCss(style.resolved("position") ?? "static") === "static") {
    return icon;
  }
  const css = declaredCss(place);
  const stale = staleDeclaration(css, cascade, icon) ?? paintedOver(cascade.beside);
  if (stale !== undefined) {
    throw new KitUnmappable({
      message: `${variant}: ${icon.name} has the place its kit module declares, but ${stale}`,
    });
  }
  const feed = style.feed("placement");
  style.read(
    "position",
    (value) => value,
    () => ({
      outcome: "literal",
      detail: `an absolute icon at the place \`${css.module}\` declares for it`,
    }),
    feed
  );
  for (const { property, value, from, keeps } of css.offsets) {
    style.read(
      property,
      (written) => written,
      () => ({
        outcome: "literal",
        detail: `${String(value)}px ${from}, as \`${css.module}\` declares, which ${keeps} keeps`,
      }),
      feed
    );
  }
  return { ...icon, placement: css.placement };
}

/**
 * What the captured icon or its box declares apart from the place, or undefined where they declare
 * the place. The offsets measure from the box's padding edge only where the box is the icon's
 * containing block (CSS 2.1 §10.1), and the declared place measures from its outer edge, which the
 * padding edge is only where the box draws no border.
 */
function staleDeclaration(css: DeclaredCss, cascade: IconCascade, icon: IconLayerSpec): string | undefined {
  const { style, boxStyle } = cascade;
  const position = normalizeCss(style.resolved("position") ?? "static");
  if (position !== "absolute") {
    return `its \`position\` is ${position}`;
  }
  if (!holdsAbsolutes(boxStyle, undefined)) {
    return "its box is not its containing block";
  }
  if (drawsBorder(boxStyle)) {
    return "its box draws a border";
  }
  for (const { property, value } of css.offsets) {
    const written = style.resolved(property) ?? "auto";
    if (evaluateLength(written) !== value) {
      return `its \`${property}\` is ${written}`;
    }
  }
  const offset = OFFSETS.find(
    (property) =>
      css.offsets.every((declared) => declared.property !== property) &&
      normalizeCss(style.resolved(property) ?? "auto") !== "auto"
  );
  if (offset !== undefined) {
    return `it sets \`${offset}\``;
  }
  if (icon.size.kind !== "literal" || icon.size.value !== css.size) {
    return `it is not ${String(css.size)}px square`;
  }
  // The turn reads as `ownTurn` does, so an angle it does not read, as `.5turn`, refuses instead of
  // counting as no turn.
  const own = ownTurn(style);
  if (own.kind === "unread") {
    return `its \`rotate\` is ${own.value}, an angle the kit does not read`;
  }
  const turn = own.kind === "turned" ? own.turn : 0;
  return turn === css.turn ? undefined : `it turns ${String(turn)}°`;
}

/**
 * Whether a box may draw a border on any side. The physical half is whatever `bordersNothing` reads.
 * A flow-relative width the box sets itself, as Tailwind's `border-y-2` sets `border-block-width`,
 * counts unless it resolves to zero. An unresolved `var()` counts, since CSS then computes the width
 * as `medium`.
 */
function drawsBorder(boxStyle: LayerStyle): boolean {
  return (
    !bordersNothing(boxStyle) ||
    boxStyle.ownProperties().some((property) => {
      if (!flowRelativeEdges(property).includes("widths")) {
        return false;
      }
      const width = boxStyle.resolved(property);
      return width === undefined || evaluateLength(width) !== 0;
    })
  );
}

/**
 * What in the icon's box can paint over it, or undefined where nothing can. The kit draws the icon
 * as its box's last layer, which holds only where the icon is its box's last element child and its
 * box renders no `::before` or `::after`, which a `z-index` lifts over it.
 */
function paintedOver(beside: PaintedBeside | undefined): string | undefined {
  if (beside === undefined) {
    return "the capture holds it in no markup of its box";
  }
  const [later] = beside.later;
  if (later !== undefined) {
    return `a <${later}> follows it in its box, which paints after it`;
  }
  const [generated] = beside.generated;
  return generated === undefined
    ? undefined
    : `its box renders a \`::${generated}\`, which can paint over it`;
}
