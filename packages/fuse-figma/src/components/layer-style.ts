/**
 * The computed style of each layer of a cell, as a browser cascades it, and what read it. A layer is
 * one element of the cell, drawn or around the root, whose declarations apply over what it inherits
 * from the layer above it. The Figma mapping reads each layer's computed style through a
 * {@link LayerStyle}.
 *
 * Every declaration in a computed style names its provenance: the layer it applies to, the part and
 * class that set it, and the origin that owns its rows. A read records that provenance with what the
 * mapping made of it, and the spec fields the read fills. Who owns a row and where it goes live in
 * `coverage-log.ts`. Once the whole cell is mapped,
 * {@link CellLedger.settle} gives every declaration no layer read its row in the coverage table, so
 * coverage does not depend on the order the mapping visits the layers in.
 */
import type { BuildContext, Cell } from "./component-spec";
import type { CapturedAt, CoverageOutcome, CoverageRow, RecordedRow } from "./coverage";
import { routed } from "./coverage-log";
import type { Origin } from "./coverage-log";
import { evaluateLength, normalizeCss, splitTopLevel, substituteVars } from "./css-values";
import type { ComponentRootSpec, FrameLayerSpec, IconLayerSpec, TextLayerSpec } from "./kit-spec";
/** What a read became, for the coverage table. */
export type CoverageNote = Pick<CoverageRow, "outcome" | "detail">;

/** Adds one row to the coverage table of the set. */
export type Recorder = (row: RecordedRow) => void;

/** The captured declarations a row of a source accounts for: the one it came from, or none for a synthetic one. */
function atOf(source: Provenance): Pick<RecordedRow, "at"> {
  return { at: source.at === undefined ? [] : [source.at] };
}

/**
 * Why `box-decoration-break` drops: `box-decoration-clone` gives each line of a wrapped inline box
 * its own edges and ring, as on a wrapped Link (CSS Fragmentation 3 §5.4).
 */
const ONE_LINE = "a kit cell sets its text on one line, so the box has no line fragments";

/**
 * Properties Figma has no form for, or that describe behaviour a static component does not
 * show. A declaration of one that no layer reads lands in the coverage table as dropped.
 */
/** Why `unicode-bidi: isolate` drops. */
const ISOLATED = "Figma lays out each text layer on its own, so no text around it reorders with it";

const NO_FIGMA_FORM = new Map([
  ["cursor", "a static frame has no pointer"],
  ["user-select", "a static frame has no selection"],
  ["-webkit-user-select", "a static frame has no selection"],
  ["pointer-events", "a static frame has no pointer"],
  // `scroll-my-1` keeps a Select group 4px from the popup's edge when it scrolls into view.
  ["scroll-margin-block", "a static frame does not scroll, so nothing scrolls the box into view"],
  // `scroll-py-1` keeps a Combobox row 4px from its list's edge when it scrolls into view.
  ["scroll-padding-block", "a static frame does not scroll, so nothing scrolls into its view"],
  // `scroll-px-8` keeps a scrolled chip clear of a row's faded edge.
  ["scroll-padding-inline", "a static frame does not scroll, so nothing scrolls into its view"],
  ["overscroll-behavior", "a static frame does not scroll, so no scroll chains past it"],
  ["overscroll-behavior-x", "a static frame does not scroll, so no scroll chains past it"],
  ["overscroll-behavior-y", "a static frame does not scroll, so no scroll chains past it"],
  // `no-scrollbar` hides a scrolling list's scrollbar.
  ["scrollbar-width", "a Figma frame that clips draws no scrollbar"],
  ["-ms-overflow-style", "a Figma frame that clips draws no scrollbar"],
  ["transition", "Figma components do not animate"],
  ["transition-property", "Figma components do not animate"],
  ["transition-timing-function", "Figma components do not animate"],
  ["transition-duration", "Figma components do not animate"],
  ["animation", "Figma components do not animate"],
  // Base UI writes `animation-name: none` on an open Accordion panel.
  ["animation-name", "Figma components do not animate"],
  // `scroll-fade-inline` drives its fade from the box's scroll position through a scroll timeline.
  ["animation-timeline", "Figma components do not animate"],
  ["animation-range", "Figma components do not animate"],
  ["animation-range-start", "Figma components do not animate"],
  ["animation-range-end", "Figma components do not animate"],
  // `caret-transparent` hides a date segment's text caret, which only a focused editable box draws.
  ["caret-color", "a static frame shows no text caret"],
  // `shrink-0` keeps an element at its size, as Figma keeps every fixed or hugging child.
  ["flex-shrink", "Figma's auto layout does not shrink a fixed or hugging child"],
  ["outline-style", "Figma has no outline, and focus draws the ring"],
  // `forced-color-adjust-none` keeps an element's own colors in a forced-colors mode.
  [
    "forced-color-adjust",
    "the kit draws the normal colors, not the system colors a forced-colors mode paints",
  ],
  // `fill` paints SVG shapes (SVG 2 §13.2), as a Tooltip arrow's `fill-foreground` would paint the
  // `<svg>` Base UI's arrow holds where a consumer renders one; the kit's arrow is a `<div>`.
  ["fill", "`fill` paints only an SVG shape, and no layer that reads it here draws one"],
  // `isolate` starts a stacking context (CSS Compositing 1 §3.3), as the overlay scrim's does.
  ["isolation", "a stacking context orders the box's own layers, which Figma draws in layer order already"],
  ["box-decoration-break", ONE_LINE],
  ["-webkit-box-decoration-break", ONE_LINE],
  // The plugin typings expose a text layer's `openTypeFeatures` as read-only, with no setter.
  ["font-variant-numeric", "the plugin API can read a text layer's OpenType features but not set them"],
]);

/**
 * Why a property draws nothing in a static Figma frame, as a `cursor` sets only the pointer.
 *
 * @param property - The property.
 * @returns The reason, or undefined for a property Figma may draw.
 */
export function noFigmaForm(property: string): string | undefined {
  return NO_FIGMA_FORM.get(property);
}

/**
 * The properties a child inherits from its parent, as CSS passes them down. Custom properties
 * inherit too, unless their `@property` says `inherits: false`. `white-space` and `text-wrap` are
 * shorthands, which `expandShorthand` splits: `white-space-collapse`, `text-wrap-mode` and
 * `text-wrap-style` inherit (CSS Text 4 §3.1 and §6.1), while the `overflow` and `text-overflow` a
 * `truncate` also sets stay on its box. `text-align` inherits (CSS Text 3 §6.1), and so do
 * `word-break`, `line-break`, `hyphens` and `overflow-wrap` (§5.1 to §5.4) and `text-transform`
 * (§2.1). `text-underline-offset` inherits (CSS Text Decoration 4 §2.8), as an absolute length
 * computed where it is declared. A list's `list-style-type`, `list-style-image` and
 * `list-style-position` inherit (CSS Lists 3 §3), so an item reads the marker its list sets.
 * `cursor` inherits (CSS UI 4 §5.1), so a box that generates no box, as a `display: contents`
 * label, still sets the pointer over its parts. `direction` inherits (CSS Writing Modes 4 §2.1), so
 * a label below a right-to-left box reads `start` and `end` at the right and the left.
 */
const INHERITED_PROPERTIES = new Set([
  "color",
  "cursor",
  "direction",
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "line-height",
  "letter-spacing",
  "white-space-collapse",
  "text-wrap-mode",
  "text-wrap-style",
  "text-align",
  "overflow-wrap",
  "word-break",
  "line-break",
  "hyphens",
  "text-transform",
  "text-underline-offset",
  "list-style",
  "list-style-type",
  "list-style-image",
  "list-style-position",
]);

/** A declaration as its coverage row names it: the part and class that set it, and the property and value. */
export type Declaration = Pick<CoverageRow, "part" | "className" | "property" | "value">;

/**
 * A spec field a read fills: the field of the layer at a key path from the root, which for an inner
 * root built in place is that root. `layers` stands for the layers a box holds, which a read that
 * leaves out an icon changes, and `instance` for an instance layer as a whole, whose inner root a
 * read below it fills.
 */
export type FeedTarget = {
  readonly path: readonly string[];
  readonly field: SpecField;
};

/**
 * Every spec field a read of a declaration fills, which an instance part built in place uses to tell
 * which of its fields the declaration sets. One declaration can fill several: `place-content` both
 * alignments, and a column's `align-items` the sizing of each layer the column stretches. Empty for
 * a read that fills none.
 */
export type Feed = readonly FeedTarget[];

/** A field of a spec layer a read can fill. */
export type SpecField =
  | keyof ComponentRootSpec
  | keyof FrameLayerSpec
  | keyof TextLayerSpec
  | keyof IconLayerSpec
  | "layers"
  | "instance"
  /**
   * What a composite draws around an instance part, which the composite owns: the frame around it
   * for a margin of a length, its place in the holding row for an auto margin or an `align-self`, or
   * the paddings of the column that holds it for a translate. Where an inner root built in place is
   * the box that draws it, the box's own fields carry the declaration in that root, as
   * `readPlacing` feeds them.
   */
  | "around";

/**
 * An instance part's inner root built in place, as the cascade routes to it: the origin of the inner
 * component's own declarations, where the row of a composite's declaration on an in-place layer waits
 * for the instance's diff, and where the field each read of a declaration fills goes.
 */
export type InPlace = {
  readonly inner: Origin;
  /**
   * Take the row of a composite's declaration on an in-place layer. A row a read gives names `read`,
   * the fields that one read fills, so the instance classifies each read of a declaration apart.
   */
  readonly composite: (row: RecordedRow, origin: Origin, read?: CompositeRead) => void;
  readonly fed: (declaration: Declaration, feed: Feed) => void;
  /**
   * Move each field the reads filled to where the mapping draws it instead. `move` gives a feed's new
   * targets, the feed itself where the mapping leaves it, or several where one layer's field becomes
   * a field of each of several layers.
   */
  readonly relocate: (move: (feed: FeedTarget) => readonly FeedTarget[]) => void;
};

/**
 * The fields one read of a composite's declaration fills: on the in-place layers, and on the box that
 * holds the instance, as `LayerStyle.readPlacing` feeds them, empty where the read fills none there.
 */
export type CompositeRead = { readonly feed: Feed; readonly placing: Feed };

/**
 * Where a declaration comes from: the layer it applies to, the part and class that set it, and the
 * origin that owns its rows.
 */
export type Provenance = Declaration & {
  /** The id of the layer whose own cascade holds the declaration. */
  readonly layer: number;
  readonly origin: Origin;
  /** The captured declaration it came from, which its row accounts for; undefined for a synthetic one. */
  readonly at: CapturedAt | undefined;
  /** The physical longhands the captured declaration wins; undefined for one the capture does not record. */
  readonly wins: readonly string[] | undefined;
  /** Set on a declaration that gives no row and fills no field, as {@link Applied} `rowless` says. */
  readonly rowless?: true | undefined;
};

/**
 * A declaration a read takes besides the property's own, as the font size an `em` takes. Where the
 * read maps, it notes the declaration with `note`, or with the read's own note where `note` is unset.
 */
export type AlsoRead = Provenance & { readonly note?: CoverageNote };

/**
 * A declaration in a layer's computed style. A computed entry's value was resolved where it was
 * declared: an inherited value, an `inherit`, a `currentcolor`, and a declaration of the page the
 * root inherits, each as the element outside computed it. Its `var()`s are synced variables that
 * element left as references, which the layer's own custom properties do not reach (CSS Custom
 * Properties 1 §2). Its value is undefined where a `var()` with no value and no fallback left it
 * guaranteed-invalid (§3), which a read leaves unmapped. A declaration of the layer's own is
 * resolved where the layer reads it.
 */
export type StyleEntry = {
  readonly source: Provenance;
  /**
   * The custom property declarations an inherited value read where its ancestor computed it,
   * which a read of the value reads too.
   */
  readonly consumed: readonly Provenance[];
} & (
  | {
      /** The value as the layer's own declaration sets it. */
      readonly value: string;
      readonly computed: false;
    }
  | {
      /** The value as the element that declared it computed it, or undefined where it is invalid. */
      readonly value: string | undefined;
      readonly computed: true;
    }
);

/** A layer's computed style, by property. */
export type ComputedStyle = ReadonlyMap<string, StyleEntry>;

/**
 * The names the capture gives a rule that selects through no class and that the page or the reset
 * sets on every element. A part that does not read such a declaration drops its row.
 */
const BASE_NAMES: ReadonlySet<string> = new Set(["fuse.css base layer", "tailwind preflight", "user agent"]);

/** One class or rule a layer applies, with what orders it in the cascade. */
export type Applied = {
  readonly part: string;
  readonly className: string;
  /** Who owns the rows of its declarations. */
  readonly origin: Origin;
  /**
   * Where it applies among a layer's declarations: -3 for the initial `<html>` font size no rule
   * declares, 0 for the winners the capture records, which Chromium's cascade already ordered, and 1
   * for a placement rule's synthetic declarations, which stand above them.
   */
  readonly rank: number;
  /** Its place among the declarations of its rank, the order the capture lists an element's winners in. */
  readonly order: number;
  /** The captured declaration it applies, whose row accounts for it; undefined for a synthetic one. */
  readonly at: CapturedAt | undefined;
  readonly declarations: readonly { readonly property: string; readonly value: string }[];
  /** The physical longhands a captured declaration wins, as the capture records them. */
  readonly wins?: readonly string[];
  /**
   * Set on a reset to the initial value from a style sheet every page applies, which the cascade
   * keeps only so the element stops inheriting its parent's value (`appliedOf` in `cell-read.ts`).
   * The build leaves such a reset out of the coverage table and the instance diffs, so the reset and
   * whatever reads it give no row and fill no field.
   */
  readonly rowless?: true | undefined;
  /**
   * How an element outside computes the declarations' values, for declarations the element inherits
   * from it rather than sets, as the root inherits the page's. Undefined for the element's own.
   */
  readonly computedOutside?: (value: string) => string | undefined;
};

/**
 * What the boxes of a cell cascade with: the cell, the origin that owns their declarations, and where
 * a row that names no layer goes. An instance part's inner root and the layers below it cascade in a
 * scope of their own, whose `inPlace` takes the rows and fields of what they read.
 */
export type CellScope = {
  readonly cell: Cell;
  readonly context: BuildContext;
  readonly origin: Origin;
  readonly record: Recorder;
  readonly inPlace: InPlace | undefined;
};

/** A layer of the cell: its computed style, what read it, and the layers below it. */
export type Layer = {
  readonly id: number;
  /**
   * The instance part built in place whose layers hold this one, which takes the rows of the
   * composite's declarations on it, undefined for a layer of the set's own boxes.
   */
  readonly inPlace: InPlace | undefined;
  readonly style: ComputedStyle;
  /**
   * What the layer inherits, before its own declarations apply, which a registered custom property
   * whose own declaration fails to resolve takes back where it inherits.
   */
  readonly inherited: ComputedStyle;
  /** The own declarations some layer of the cell read, by property. */
  readonly read: Set<string>;
  /** What became of an own declaration the mapping used without reading through it. */
  readonly marks: Map<string, CoverageNote>;
  readonly children: number[];
  /**
   * Whether the layer stands for an element around the root, the page or a nearer ancestor, which
   * the kit draws no layer for and whose computed values the root inherits.
   */
  readonly around: boolean;
  /**
   * For an ancestor named by its classes, why the kit draws none of its own declarations that do
   * not inherit. Undefined for a drawn layer and for the page.
   */
  readonly undrawn: string | undefined;
};

/** What a layer around the root stands for: the page, or an ancestor and its reason. */
export type AroundLayer = { readonly undrawn: string | undefined };

/**
 * The layers of one cell and what read their declarations. Ledgers of one cell share its layers, each
 * with the scope it cascades its boxes in.
 */
export class CellLedger {
  readonly scope: CellScope;
  readonly #layers: Layer[];

  constructor(scope: CellScope, layers: Layer[] = []) {
    this.scope = scope;
    this.#layers = layers;
  }

  /**
   * A ledger of the same cell's layers that cascades its boxes in another scope.
   *
   * @param scope - The scope.
   * @returns The ledger.
   */
  withScope(scope: CellScope): CellLedger {
    return new CellLedger(scope, this.#layers);
  }

  /**
   * Where the row of a declaration goes: its origin's, unless an instance part built in place holds
   * the layer that reads it and the inner component does not own it, which leaves the row of a
   * composite's declaration read in place to wait for the instance's diff. That holds for a
   * declaration of an outer box that an in-place layer inherits too, as a custom property the outer
   * root sets reaches a `var()` of the inner root's: the instance draws what it changes, so the
   * instance's diff settles its row, and its origin still owns the row.
   *
   * @param source - The declaration.
   * @param reader - The layer that reads it, or the layer that declares it where no layer read it.
   * @param read - The fields the read fills, for a row a read gives.
   * @returns The recorder of its row.
   */
  recordFor(source: Provenance, reader: Layer, read?: CompositeRead): Recorder {
    return source.rowless === undefined ? routed(reader.inPlace, source.origin, read) : () => undefined;
  }

  /**
   * Add a layer whose computed style is `applied` over `inherited`, below `parent`. `around` says
   * the layer stands for an element around the root, which the kit does not draw.
   */
  add(
    inherited: ComputedStyle,
    applied: readonly Applied[],
    parent: Layer | undefined,
    around?: AroundLayer
  ): Layer {
    const id = this.#layers.length;
    const { context } = this.scope;
    const style = new Map(
      computeStyle(id, inherited, applied, (property) => parentValue(parent, context, property))
    );
    const layer: Layer = {
      id,
      inPlace: this.scope.inPlace,
      style,
      inherited,
      read: new Set(),
      marks: new Map(),
      children: [],
      around: around !== undefined,
      undrawn: around?.undrawn,
    };
    substitutedParentFontSize(layer, style, context, (property) => parentValue(parent, context, property));
    this.#layers.push(layer);
    parent?.children.push(id);
    return layer;
  }

  /**
   * The layer that stands for the elements around the root, by its id.
   *
   * @param id - A layer's id.
   * @returns The layer, or undefined where the id names a drawn layer.
   */
  around(id: number): Layer | undefined {
    const layer = this.#layers[id];
    return layer?.around === true ? layer : undefined;
  }

  /**
   * The layer that holds a layer, drawn or around the root, by the holder's list of children.
   *
   * @param id - A layer's id.
   * @returns Its parent, or undefined for the outermost layer.
   */
  parentOf(id: number): Layer | undefined {
    return this.#layers.find((layer) => layer.children.includes(id));
  }

  /**
   * Any layer of the cell, drawn or around the root, by its id.
   *
   * @param id - A layer's id.
   * @returns The layer, or undefined for an id the cell has not given out.
   */
  layer(id: number): Layer | undefined {
    return this.#layers[id];
  }

  /**
   * Record a read of a declaration, under the part and class that set it, where {@link recordFor}
   * says, and the fields the read fills, where an instance part built in place holds the reading
   * layer. `placing` names the fields the read fills on the box that holds the reading instance.
   */
  noteRead(source: Provenance, note: CoverageNote, feed: Feed, reader: Layer, placing: Feed = []): void {
    this.#layers[source.layer]?.read.add(source.property);
    feedInPlace(reader.inPlace, source, feed);
    this.recordFor(source, reader, { feed, placing })({
      part: source.part,
      className: source.className,
      property: source.property,
      value: source.value,
      ...note,
      ...atOf(source),
    });
  }

  /**
   * Give every declaration no layer read its row. Every read has happened by now, so the order,
   * each layer after the layers below it, places rows in the table and decides no outcome.
   */
  settle(): void {
    const visit = (id: number): void => {
      const layer = this.#layers[id];
      if (layer === undefined) {
        return;
      }
      layer.children.forEach(visit);
      for (const [property, entry] of layer.style) {
        if (entry.source.layer !== id || layer.read.has(property)) {
          continue;
        }
        this.recordFor(
          entry.source,
          layer
        )({
          part: entry.source.part,
          className: entry.source.className,
          property,
          value: entry.source.value,
          ...(layer.marks.get(property) ?? this.#unread(property, entry, layer)),
          ...atOf(entry.source),
        });
      }
    };
    visit(0);
  }

  /** What became of a declaration no layer read, on the layer that sets it. */
  #unread(property: string, entry: StyleEntry, layer: Layer): CoverageNote {
    const inherits = inheritsProperty(property, this.scope.context);
    const overrider = layer.around && inherits ? this.#overrider(layer, property) : undefined;
    if (overrider !== undefined) {
      return {
        outcome: "dropped",
        detail:
          overrider === "root"
            ? "the root sets its own, so it does not inherit this"
            : `the ${overrider} around the root sets its own, so the root does not inherit this`,
      };
    }
    if (layer.undrawn !== undefined && !inherits) {
      return { outcome: "dropped", detail: layer.undrawn };
    }
    if (BASE_NAMES.has(entry.source.className)) {
      return {
        outcome: "dropped",
        detail: "the base layer sets it on every part, and this part does not read it",
      };
    }
    const reason = NO_FIGMA_FORM.get(property);
    if (reason !== undefined) {
      return { outcome: "dropped", detail: reason };
    }
    // `isolate` lays the box's text out as a paragraph of its own inside the line around it (CSS
    // Writing Modes 4 §2.2), and Figma lays out each text layer on its own already.
    if (property === "unicode-bidi" && normalizeCss(entry.value ?? "") === "isolate") {
      return { outcome: "dropped", detail: ISOLATED };
    }
    if (property.startsWith("--tw-")) {
      return { outcome: "dropped", detail: "Tailwind's bookkeeping, which no mapped property reads" };
    }
    // A custom property draws nothing, and a read of it on the layer or below it counts on this
    // declaration, so an unread one only passes its value down to layers that never take it. With no
    // part or icon below, nothing could, as the field box's shell corners pass a corner to parts an
    // Input does not have. Below Select's trigger, its value and caret read none of them. A local
    // value of a synced variable is read wherever a declaration of the box or of a layer inside it
    // resolves through it, so an unread one paints nowhere, whatever a layer outside the box reads,
    // as an Alert's `--ring` reaches only a focus ring the set omits.
    if (property.startsWith("--")) {
      return {
        outcome: "dropped",
        detail: this.scope.context.variables.owns(property)
          ? `the box overrides the synced \`${property.slice(2)}\`, which no layer at or below it reads`
          : layer.children.length === 0
            ? "a custom property passes its value down, and the box holds no part or icon to take it"
            : "a custom property passes its value down, and no part or icon below reads it",
      };
    }
    return { outcome: "unmapped", detail: "the builder maps no Figma field from it" };
  }

  /**
   * The element below a layer around the root that sets the property itself over what it
   * inherits: `root` for the root, the slot of a nearer ancestor, or undefined where the value
   * reaches the root unchanged or no element below takes it.
   */
  #overrider(around: Layer, property: string): string | undefined {
    for (const id of around.children) {
      const child = this.#layers[id];
      // An `inherit` or `unset` takes the value it overrides, so the declaration it took counts.
      const source = valueDeclaration(child?.style.get(property)?.source, (layer) => this.#layers[layer]);
      if (child === undefined || source === undefined) {
        continue;
      }
      if (source.layer !== around.id) {
        return child.around ? source.part : "root";
      }
      const deeper = child.around ? this.#overrider(child, property) : undefined;
      if (deeper !== undefined) {
        return deeper;
      }
    }
    return undefined;
  }
}

/**
 * Reads one layer's computed style. Each read substitutes Tailwind's own variables and records
 * every declaration it read, the custom properties among them, under the part and class that set
 * each one.
 */
export class LayerStyle {
  /**
   * The keys of the layers from the root down to the spec layer this style draws, which the fields
   * its reads fill name.
   */
  readonly path: readonly string[];
  readonly #ledger: CellLedger;
  readonly #layer: Layer;

  constructor(ledger: CellLedger, layer: Layer, path: readonly string[]) {
    this.path = path;
    this.#ledger = ledger;
    this.#layer = layer;
  }

  /**
   * The one field a read fills on the spec layer this style draws, or on another layer at `path`. A
   * read that fills several joins their feeds.
   *
   * @param field - The spec field.
   * @param path - The keys of the layer the read fills, this style's own by default.
   * @returns The feed.
   */
  feed(field: SpecField, path: readonly string[] = this.path): Feed {
    return [{ path, field }];
  }

  /**
   * Move the fields the reads of the cell filled at or below this style's layer into a layer the
   * mapping puts in its place, as a scaled part's dot and a part's box inside its margins hold what
   * the part drew, keeping those of `keep` on the layer itself.
   *
   * @param into - The key of the layer that takes them.
   * @param keep - The fields that stay.
   */
  relocateFeeds(into: string, keep: ReadonlySet<SpecField>): void {
    const { path } = this;
    this.moveFeeds((feed) =>
      path.every((key, index) => feed.path[index] === key) &&
      (feed.path.length > path.length || !keep.has(feed.field))
        ? [{ ...feed, path: [...path, into, ...feed.path.slice(path.length)] }]
        : [feed]
    );
  }

  /**
   * Whether a base layer sets the property, as Tailwind preflight's `list-style: none` on every list
   * does, where the coverage table drops a declaration no part reads.
   *
   * @param property - The property.
   * @returns True where the winning declaration comes from the user agent, preflight or Fuse's base layer.
   */
  setByBase(property: string): boolean {
    const entry = this.#layer.style.get(property);
    return entry !== undefined && BASE_NAMES.has(entry.source.className);
  }

  /**
   * Move the fields the reads of the cell filled to where the mapping draws them instead, as the
   * layers of a column move into the section frames around them.
   *
   * @param move - A feed's new targets: the feed itself where nothing moves it, or several.
   */
  moveFeeds(move: (feed: FeedTarget) => readonly FeedTarget[]): void {
    this.#layer.inPlace?.relocate(move);
  }

  /**
   * The style of the element that holds this layer's, drawn or around the root, as a subgrid reads
   * the columns its parent sets. Its reads note the parent's declarations and fill fields on this
   * style's path.
   *
   * @returns The parent's style, or undefined for the outermost layer.
   */
  parent(): LayerStyle | undefined {
    const parent = this.#ledger.parentOf(this.#layer.id);
    return parent === undefined ? undefined : new LayerStyle(this.#ledger, parent, this.path);
  }

  /** Whether the computed style sets the property. */
  has(property: string): boolean {
    return this.#layer.style.has(property);
  }

  /**
   * The property of the layer's own declaration that wins a physical longhand, as the capture records
   * the longhands each declaration wins once Chromium's cascade chose them: `border-inline-color`
   * where it wins `border-left-color`. The longhand's own declaration wins it wherever the layer
   * holds one, since the capture keeps a declaration only where it wins, and a pseudo-element's
   * cascade splits each physical border shorthand into per-side declarations that keep the
   * shorthand's longhands.
   *
   * @param longhand - A physical longhand, as `border-left-color`.
   * @returns The property, or undefined where no declaration of the layer's own that the capture
   *   records wins the longhand.
   */
  winnerOf(longhand: string): string | undefined {
    if (this.#layer.style.get(longhand)?.source.layer === this.#layer.id) {
      return longhand;
    }
    for (const { source } of this.#layer.style.values()) {
      if (source.layer === this.#layer.id && source.wins?.includes(longhand) === true) {
        return source.property;
      }
    }
    return undefined;
  }

  /** The computed value before substitution. */
  raw(property: string): string | undefined {
    return this.#layer.style.get(property)?.value;
  }

  /**
   * Whether the layer itself sets the property to `inherit`, which computes to its parent's value,
   * so the value follows the parent's.
   */
  inherits(property: string): boolean {
    const entry = this.#layer.style.get(property);
    return (
      entry !== undefined &&
      entry.source.layer === this.#layer.id &&
      normalizeCss(entry.source.value) === "inherit"
    );
  }

  /**
   * The computed value with Tailwind's variables substituted, without recording a read, for a
   * mapping that decides from several properties whether to read any of them.
   */
  resolved(property: string): string | undefined {
    const entry = this.#layer.style.get(property);
    return entry === undefined ? undefined : this.#substituted(property, entry, noReads(), []);
  }

  /**
   * A value with Tailwind's variables substituted, and a `currentcolor` the substitution left
   * through a `var()` resolved where CSS resolves it, at the element that uses it (CSS Color 4 §6.4): on `color` it is
   * the color the element inherits, its parent's, and on any other property the element's own
   * `color`, as Description list's term takes `--description-list-term: currentColor` through its
   * `color`. The declarations the resolution reads land in `consumed`.
   */
  #substituted(property: string, entry: StyleEntry, read: Reads, consumed: Provenance[]): string | undefined {
    const { context } = this.#ledger.scope;
    const value = substitute(this.#layer, context, entry, read);
    // A declaration that writes `currentcolor` itself keeps it for its reader, as an underline's
    // `decoration-current` draws Figma's AUTO.
    if (!isCurrentColor(value) || (property !== "color" && !entry.computed && isCurrentColor(entry.value))) {
      return value;
    }
    // A `color` that computes to `currentcolor` passes it down, so the color comes from the nearest
    // element up the tree whose `color` is a color.
    let layer = property === "color" ? this.#ledger.parentOf(this.#layer.id) : this.#layer;
    while (layer !== undefined) {
      const color = layer.style.get("color");
      if (color === undefined) {
        return value;
      }
      const own = noReads();
      const resolved = substitute(layer, context, color, own);
      consumed.push(...sourcesOf(layer, color, own));
      if (!isCurrentColor(resolved)) {
        return resolved;
      }
      layer = this.#ledger.parentOf(layer.id);
    }
    return value;
  }

  /**
   * The value a declaration of the property has as written, before any substitution, as a
   * `var(--x, inherit)` stays a `var()` where its substitution leaves `inherit`.
   */
  written(property: string): string | undefined {
    return this.#layer.style.get(property)?.source.value;
  }

  /**
   * The computed value of `other` on the element whose declaration gives `property` its value, with
   * the declarations that value reads. An `inherit`, or an `unset` on an inherited property, takes
   * the parent's computed value (CSS Cascade 4 §7.3), so the element is the one that declared the
   * value it took. CSS computes a relative length where it is declared, so an inherited `em` is a
   * share of that element's font size, which this names.
   *
   * @param property - The property whose declaring element to read.
   * @param other - The property to read there.
   * @returns The value, its declarations, and whether the element is this layer, or undefined where
   *   no declaration gives `property` a value or that element has no `other`.
   */
  whereValueDeclared(
    property: string,
    other: string
  ):
    | {
        readonly value: string | undefined;
        readonly sources: readonly Provenance[];
        readonly here: boolean;
      }
    | undefined {
    const source = valueDeclaration(this.#layer.style.get(property)?.source, (id) => this.#ledger.layer(id));
    const declaring = source === undefined ? undefined : this.#ledger.layer(source.layer);
    const entry = declaring?.style.get(other);
    if (declaring === undefined || entry === undefined) {
      return undefined;
    }
    const read = noReads();
    const value = substitute(declaring, this.#ledger.scope.context, entry, read);
    return { value, sources: sourcesOf(declaring, entry, read), here: declaring === this.#layer };
  }

  /**
   * Note what became of a declaration the layer sets itself, or inherits from the elements around
   * the root, used without reading through it. The kit draws no layer for those elements, so the
   * layers below them note what they pass down, as a root that shows no text drops the type its
   * list sets. A drawn parent notes its own. A read of the declaration anywhere in the cell takes
   * precedence. `feed` names the spec fields the declaration fills that way.
   */
  mark(property: string, outcome: CoverageOutcome, detail: string, feed: Feed): void {
    const source = this.#layer.style.get(property)?.source;
    if (source === undefined) {
      return;
    }
    const owner = source.layer === this.#layer.id ? this.#layer : this.#ledger.around(source.layer);
    owner?.marks.set(property, { outcome, detail });
    feedInPlace(this.#layer.inPlace, source, feed);
  }

  /** The longhands the layer sets itself, as its cascade split them, in its order. */
  ownProperties(): readonly string[] {
    return [...this.#layer.style].flatMap(([property, entry]) =>
      entry.source.layer === this.#layer.id ? [property] : []
    );
  }

  /**
   * Note every declaration the layer sets itself as dropped, for a layer the kit draws nowhere in
   * the cell, as an empty list draws nothing. A read of one elsewhere in the cell takes precedence.
   *
   * @param detail - Why the layer draws nowhere.
   */
  dropOwn(detail: string): void {
    for (const [property, entry] of this.#layer.style) {
      if (entry.source.layer === this.#layer.id) {
        this.#layer.marks.set(property, { outcome: "dropped", detail });
      }
    }
  }

  /**
   * Record a property the layer needs and its cascade leaves unset, as unmapped, under the
   * class that set the property needing it.
   */
  missing(property: string, neededBy: string, detail: string): void {
    const entry = this.#layer.style.get(neededBy);
    if (entry !== undefined && !this.#layer.style.has(property)) {
      this.#ledger.recordFor(
        entry.source,
        this.#layer
      )({
        part: entry.source.part,
        className: entry.source.className,
        property,
        value: "",
        outcome: "unmapped",
        detail,
        ...atOf(entry.source),
      });
    }
  }

  /**
   * Read a property through a mapping.
   *
   * @param property - The property.
   * @param map - Maps the value onto a Figma field, or returns undefined where none reads it.
   * @param describe - What the mapped value became, for the coverage table.
   * @param feed - The spec fields the mapped value fills, which an instance part built in place uses
   *   to tell which of its fields a declaration sets.
   * @param also - Declarations the mapping reads besides the property's own, as the font size an `em`
   *   takes, which the read notes with their own note or the read's.
   * @returns The mapped value, or undefined when the property is unset or does not map.
   */
  read<T>(
    property: string,
    map: (value: string) => T | undefined,
    describe: (mapped: T) => CoverageNote,
    feed: Feed,
    also: readonly AlsoRead[] = []
  ): T | undefined {
    return this.#read(property, map, describe, feed, undefined, also);
  }

  /**
   * Read a property of a layer this box places, whose value fills fields of this box, as an auto
   * margin or an `align-self` on the layer sets the box's alignment, a margin of a length on an
   * instance part pads the frame around it in the box, and a translate across the column's rows sets
   * the column's paddings. On a frame or an icon the read fills `feed`, which names fields in this
   * box's coordinates.
   *
   * An instance part's root has an `inPlace` of its own, which differs from this box's. There the
   * read fills `around` on the instance's root, since the instance's fields name paths from its inner
   * root and the box holds the instance. It also fills `feed`, which the inner root built in place
   * that draws this box, if any, must carry in turn.
   *
   * @param placed - The layer's style.
   * @param property - The property.
   * @param map - Maps the value onto a Figma field, or returns undefined where none reads it.
   * @param describe - What the mapped value became, for the coverage table.
   * @param feed - The spec fields the mapped value fills on this box.
   * @returns The mapped value, or undefined when the property is unset or does not map.
   */
  readPlacing<T>(
    placed: LayerStyle,
    property: string,
    map: (value: string) => T | undefined,
    describe: (mapped: T) => CoverageNote,
    feed: Feed
  ): T | undefined {
    const { inPlace } = placed.#layer;
    return inPlace !== undefined && inPlace !== this.#layer.inPlace
      ? placed.#read(property, map, describe, placed.feed("around"), { layer: this.#layer, feed })
      : placed.read(property, map, describe, feed);
  }

  #read<T>(
    property: string,
    map: (value: string) => T | undefined,
    describe: (mapped: T) => CoverageNote,
    feed: Feed,
    holder: { readonly layer: Layer; readonly feed: Feed } | undefined,
    also: readonly AlsoRead[] = []
  ): T | undefined {
    const entry = this.#layer.style.get(property);
    if (entry === undefined) {
      return undefined;
    }
    const read = noReads();
    const consumed: Provenance[] = [];
    const resolved = this.#substituted(property, entry, read, consumed);
    const mapped = resolved === undefined ? undefined : map(resolved);
    const note =
      mapped === undefined
        ? {
            outcome: "unmapped" as const,
            detail: `no Figma field reads ${resolved ?? entry.value ?? "an invalid value"}`,
          }
        : describe(mapped);
    const notes = [
      ...[...sourcesOf(this.#layer, entry, read), ...consumed].map((source) => ({ source, note })),
      ...also.map((source) => ({ source, note: mapped === undefined ? note : (source.note ?? note) })),
    ];
    for (const { source, note: each } of notes) {
      if (holder !== undefined) {
        feedInPlace(holder.layer.inPlace, source, holder.feed);
      }
      this.#ledger.noteRead(source, each, feed, this.#layer, holder?.feed);
    }
    return mapped;
  }
}

/** Whether a value is the `currentcolor` keyword, which CSS matches ASCII case-insensitively. */
function isCurrentColor(value: string | undefined): boolean {
  return normalizeCss(value ?? "").toLowerCase() === "currentcolor";
}

/**
 * Whether a child inherits a property: one of the inherited properties the build reads, or a custom
 * property whose `@property` does not say `inherits: false`.
 */
export function inheritsProperty(property: string, context: BuildContext): boolean {
  return property.startsWith("--")
    ? context.compiled.registeredProperties.get(property)?.inherits !== false
    : INHERITED_PROPERTIES.has(property);
}

/** Tell an instance part built in place the fields a declaration fills, unless it is `rowless`. */
function feedInPlace(inPlace: InPlace | undefined, source: Provenance, feed: Feed): void {
  if (source.rowless === undefined) {
    inPlace?.fed(source, feed);
  }
}

/**
 * The declarations a child of a layer inherits, as CSS passes them down: the computed value of
 * each inherited property, with the layer's custom properties substituted, so a child that sets
 * one of them anew does not change what it inherited.
 */
export function inheritance(layer: Layer, context: BuildContext): ComputedStyle {
  const passed = new Map<string, StyleEntry>();
  for (const [property, entry] of layer.style) {
    if (!inheritsProperty(property, context)) {
      continue;
    }
    // A value that fails to resolve passes down as guaranteed-invalid, with what it read.
    const read = noReads();
    const value = substitute(layer, context, entry, read);
    const [, ...consumed] = sourcesOf(layer, entry, read);
    passed.set(property, { value, source: entry.source, consumed, computed: true });
  }
  return passed;
}

/**
 * A parent's computed value of a property, inherited or not, with the parent's custom properties
 * substituted, as a child's `inherit` takes it. A value whose substitution fails is the
 * guaranteed-invalid value, undefined, under the parent's declaration.
 *
 * @returns The value under the parent's declaration, or undefined where the parent has no entry for
 *   the property.
 */
function parentValue(
  parent: Layer | undefined,
  context: BuildContext,
  property: string
): StyleEntry | undefined {
  const entry = parent?.style.get(property);
  if (parent === undefined || entry === undefined) {
    return undefined;
  }
  // A value that fails to resolve stays guaranteed-invalid, with what it read, as `inheritance()`
  // passes it down, so an `inherit` of it reads as invalid rather than as nothing set.
  const read = noReads();
  const value = substitute(parent, context, entry, read);
  const [, ...consumed] = sourcesOf(parent, entry, read);
  return { value, source: entry.source, consumed, computed: true };
}

/**
 * What a substitution read on a layer: the custom properties it read, by name, and the registered
 * ones whose own declaration failed and which took the value the layer inherits in its place, as
 * {@link registeredUnset} says.
 */
type Reads = { readonly names: Set<string>; readonly inherited: Set<string> };

/** A substitution that has read nothing yet. */
const noReads = (): Reads => ({ names: new Set(), inherited: new Set() });

/**
 * The provenance of a declaration, then of every declaration its value read, an inherited value a
 * registered property took in place of its own declaration included.
 */
function sourcesOf(layer: Layer, entry: StyleEntry, read: Reads): readonly Provenance[] {
  const of = (custom: StyleEntry | undefined) =>
    custom === undefined ? [] : [custom.source, ...custom.consumed];
  return [
    entry.source,
    ...entry.consumed,
    ...[...read.names].flatMap((name) => of(layer.style.get(name))),
    ...[...read.inherited].flatMap((name) => of(layer.inherited.get(name))),
  ];
}

/**
 * Resolve one of a layer's entries where CSS resolves it (CSS Custom Properties 1 §2 and §3). A
 * computed entry was resolved where it was declared, so it reads as it is. A declaration of the
 * layer's own reads the custom properties the layer sets or inherits, then the theme's, then the
 * registered initial value. A synced variable the layer neither sets nor inherits stays a `var()`
 * reference, which binds it. One it sets or inherits resolves to that value, which the browser paints
 * in its place, as an Accordion item's `--ring` reaches the focus ring of the trigger inside it. A
 * registered custom property whose own declaration fails to resolve takes {@link registeredUnset}.
 */
function substitute(layer: Layer, context: BuildContext, entry: StyleEntry, read: Reads): string | undefined {
  if (entry.computed) {
    return entry.value;
  }
  const value = substituteVars(
    entry.value,
    (name) => {
      const custom = layer.style.get(name);
      if (custom !== undefined) {
        return custom.computed
          ? { value: custom.value, computed: true }
          : {
              value: custom.value,
              computed: false,
              unset: () => registeredUnset(layer, context, name, read),
            };
      }
      const outside =
        context.compiled.themeValues.get(name) ??
        context.compiled.registeredProperties.get(name)?.initialValue;
      return outside === undefined ? undefined : { value: outside, computed: false };
    },
    (name) => context.variables.owns(name) && !layer.style.has(name),
    read.names
  );
  return value ?? registeredUnset(layer, context, entry.source.property, read);
}

/**
 * What a custom property registered with `@property` computes to where its declared value is
 * invalid at computed-value time: `unset` (CSS Properties and Values API 1, the calculation of
 * computed values; CSS Custom Properties 1 §3). One that inherits takes its parent's computed value,
 * which the theme's or the initial value stands for where no ancestor sets it, and one that does not
 * takes its initial value. A value the layer inherits joins `read`, so the ancestor's declaration
 * counts as read.
 *
 * @returns The value, or undefined for an unregistered property, which holds the guaranteed-invalid
 *   value instead, and for a registered one with no value to take.
 */
function registeredUnset(
  layer: Layer,
  context: BuildContext,
  property: string,
  read: Reads
): string | undefined {
  const registration = context.compiled.registeredProperties.get(property);
  if (registration === undefined) {
    return undefined;
  }
  if (!registration.inherits) {
    return registration.initialValue;
  }
  const inherited = layer.inherited.get(property)?.value;
  if (inherited !== undefined) {
    read.inherited.add(property);
    return inherited;
  }
  return context.compiled.themeValues.get(property) ?? registration.initialValue;
}

/**
 * Apply declarations over what a layer inherits, by rank, then in order within a rank: the initial
 * `<html>` font size no rule declares, then the winners the capture records, which Chromium's
 * cascade already chose, one per longhand, in the order the capture lists them, then a placement
 * rule's synthetic declarations, which stand above them. Nothing here compares selectors. An
 * important declaration still applies after the normal ones of its layer (CSS Cascade 4 §6.1), in
 * the same order among themselves. A captured shorthand that this splits sets only the longhands the
 * capture records it winning, as {@link wonParts} says: a user-agent rule's `white-space: pre-wrap`
 * that a later `text-wrap-mode: nowrap` overrides keeps `nowrap`, though the capture lists
 * `text-wrap-mode` first by name.
 *
 * @param parentOf - The parent's computed value of a property, which an `inherit` takes. A root with
 *   no host around it has no parent layer, and the page's declarations it inherits, each computed on
 *   the page, stand for that value.
 */
function computeStyle(
  layer: number,
  inherited: ComputedStyle,
  applied: readonly Applied[],
  parentOf: (property: string) => StyleEntry | undefined
): ComputedStyle {
  const style = new Map(inherited);
  const sorted = applied.toSorted((left, right) => left.rank - right.rank || left.order - right.order);
  const declared = sorted.flatMap(
    ({ part, className, origin, declarations, computedOutside, at, wins, rowless }) =>
      declarations.map(({ property, value }) => ({
        part,
        className,
        origin,
        property,
        computedOutside,
        at,
        wins,
        rowless,
        ...importance(value),
      }))
  );
  const ordered = [
    ...declared.filter(({ important }) => !important),
    ...declared.filter(({ important }) => important),
  ];
  const entries = ordered.flatMap(
    ({ part, className, origin, property, value, computedOutside, at, wins, rowless }) =>
      wonParts(property, value, splitShorthand(property, value), wins).map(
        ({ property: longhand, value: longValue }) => {
          const source: Provenance = {
            layer,
            part,
            className,
            origin,
            property: longhand,
            value: longValue,
            at,
            wins,
            rowless,
          };
          const entry: StyleEntry =
            computedOutside === undefined
              ? { value: longValue, source, consumed: [], computed: false }
              : { value: computedOutside(longValue), source, consumed: [], computed: true };
          return { source, entry };
        }
      )
  );
  const outside = new Map(
    entries.flatMap(({ source, entry }) => (entry.computed ? [[source.property, entry] as const] : []))
  );
  const parentOrOutside = (property: string) => parentOf(property) ?? outside.get(property);
  for (const { source, entry } of entries) {
    style.set(
      source.property,
      inheritedKeyword(source, parentOrOutside) ??
        inheritedCurrentColor(source, inherited) ??
        parentFontSize(source, parentOrOutside) ??
        entry
    );
  }
  return style;
}

/**
 * A `font-size` whose `var()`s substitute to `1em` or `100%` computes to the parent's font size too,
 * as Combobox's chips input falls back through `var(--entry-text, 1em)`: substitution comes before
 * the `em` resolves (CSS Custom Properties 1 §3). The entry keeps the declaration as its source, and
 * the custom properties the substitution read join what it consumed.
 */
function substitutedParentFontSize(
  layer: Layer,
  style: Map<string, StyleEntry>,
  context: BuildContext,
  parentOf: (property: string) => StyleEntry | undefined
): void {
  const entry = layer.style.get("font-size");
  if (entry === undefined || entry.computed || !entry.value.includes("var(")) {
    return;
  }
  const read = noReads();
  const value = substitute(layer, context, entry, read);
  const parent = parentOf("font-size");
  if (value === undefined || parent === undefined || !["1em", "100%"].includes(normalizeCss(value))) {
    return;
  }
  const [, ...reads] = sourcesOf(layer, entry, read);
  style.set("font-size", {
    value: parent.value,
    source: entry.source,
    consumed: [...reads, parent.source, ...parent.consumed],
    computed: true,
  });
}

/** A CSS font-size factor in `em`. */
const EM = /^([+-]?(?:\d+\.?\d*|\.\d+))em$/;

/**
 * A `font-size` in `em` computes to that share of the parent's font size, since an `em` or a
 * percentage in `font-size` is the parent's (CSS Fonts 4 §2.5; CSS Values 4 §6.1.1). `1em` and
 * `100%` take the parent's value as it is, as Tailwind's preflight sets `1em` on a `<code>` inside
 * Code's `<pre>`. Any other `em` takes pixels where the parent's value evaluates to a length, as
 * Avatar.Group's `0.857em` sets 12px initials in a 14px `text-sm` avatar. The kit can reuse a parent's
 * synced font-size binding only at a share of one, and needs the parent's size in pixels to scale it.
 * The entry keeps the declaration as its source and reads the parent's, as an `inherit` does.
 *
 * @returns The computed font size under the declaration, or undefined for any other declaration,
 *   where nothing outside the element sets a font size, or where the share has no value.
 */
function parentFontSize(
  source: Provenance,
  parentOf: (property: string) => StyleEntry | undefined
): StyleEntry | undefined {
  const value = normalizeCss(source.value);
  const em = EM.exec(value);
  if (source.property !== "font-size" || (em === null && value !== "100%")) {
    return undefined;
  }
  const share = em === null ? 1 : Number(em[1]);
  const parent = parentOf("font-size");
  if (parent === undefined) {
    return undefined;
  }
  const consumed = [parent.source, ...parent.consumed];
  if (share === 1) {
    return { value: parent.value, source, consumed, computed: true };
  }
  const px = parent.value === undefined ? undefined : evaluateLength(parent.value);
  return px === undefined ? undefined : { value: `${share * px}px`, source, consumed, computed: true };
}

/** A declaration's value marked `!important`, which Tailwind prints after the value. */
const IMPORTANT = /\s*!important$/;

/**
 * Split a declaration's value from its importance.
 *
 * @param value - The value as the compiled rule holds it, `!important` included where it says so.
 * @returns The value without the mark, and whether it carried one.
 */
function importance(value: string) {
  return { value: value.replace(IMPORTANT, ""), important: IMPORTANT.test(value) };
}

/**
 * `inherit` computes to the parent's value of the property, inherited or not (CSS Cascade 4 §7.3),
 * as a meter fill's `height: inherit` takes its bar's height, and so does `unset` on a property in
 * {@link INHERITED_PROPERTIES}. The entry keeps the declaration as its
 * source and reads the parent's declaration, so the declaration lands in the coverage table with
 * what it resolved to, or with the invalid value a failed substitution outside left, which a read
 * leaves unmapped. Only where nothing outside holds an entry for the property does it take the
 * property's initial value, where {@link INITIAL_VALUES} holds one.
 *
 * @returns The parent's value under the declaration, or undefined for any other value or where
 *   neither the parent nor the initial values give one.
 */
function inheritedKeyword(
  source: Provenance,
  parentOf: (property: string) => StyleEntry | undefined
): StyleEntry | undefined {
  if (!takesParent(source)) {
    return undefined;
  }
  const parent = parentOf(source.property);
  if (parent !== undefined) {
    return { value: parent.value, source, consumed: [parent.source, ...parent.consumed], computed: true };
  }
  const initial = INITIAL_VALUES.get(source.property);
  return initial === undefined ? undefined : { value: initial, source, consumed: [], computed: true };
}

/**
 * Whether a declaration takes the parent's computed value: an `inherit`, or an `unset` on a property
 * in {@link INHERITED_PROPERTIES} (CSS Cascade 4 §7.3).
 */
function takesParent(source: Pick<Provenance, "property" | "value">): boolean {
  const keyword = normalizeCss(source.value).toLowerCase();
  return keyword === "inherit" || (keyword === "unset" && INHERITED_PROPERTIES.has(source.property));
}

/**
 * Whether a declaration computes to its parent's value of the property: a {@link takesParent}
 * keyword, or a `font-size` of `1em` or `100%`, which {@link parentFontSize} gives the parent's
 * value. An `em` other than `1em` computes a size of its own, so it overrides what the element inherits.
 *
 * @param property - A longhand the declaration sets.
 * @param value - The declaration's value as written.
 * @returns Whether the longhand takes the parent's value.
 */
export function takesParentValue(property: string, value: string): boolean {
  return (
    takesParent({ property, value }) ||
    (property === "font-size" && ["1em", "100%"].includes(normalizeCss(value)))
  );
}

/**
 * The declaration that gives a value: the source itself, or, past each {@link takesParent} keyword,
 * the declaration the keyword took its parent's value from. Undefined where a keyword found no
 * value outside to take.
 *
 * @param source - The declaration a layer's entry holds.
 * @param layerOf - The layer of an id, whose entry for the property holds what a keyword took.
 */
function valueDeclaration(
  source: Provenance | undefined,
  layerOf: (id: number) => Layer | undefined
): Provenance | undefined {
  let current = source;
  while (current !== undefined && takesParent(current)) {
    current = layerOf(current.layer)?.style.get(current.property)?.consumed[0];
  }
  return current;
}

/**
 * The value an inherited property starts with on the document's root, which an `inherit` takes where
 * nothing outside the element sets the property: `font-weight` is `normal`, 400 (CSS Fonts 4 §2.2),
 * since neither the docs page nor Tailwind's preflight sets a weight on `<html>` or `<body>`, and
 * `letter-spacing` is `normal` (CSS Text 3 §8.2), which preflight's `letter-spacing: inherit` on an
 * `<input>` takes.
 */
const INITIAL_VALUES = new Map([
  ["font-weight", "400"],
  ["letter-spacing", "normal"],
]);

/** The longhands `white-space`'s keywords set (CSS Text 4 §3): `white-space-collapse`, then `text-wrap-mode`. */
const WHITE_SPACE = new Map([
  ["normal", ["collapse", "wrap"]],
  ["nowrap", ["collapse", "nowrap"]],
  ["pre", ["preserve", "nowrap"]],
  ["pre-wrap", ["preserve", "wrap"]],
  ["pre-line", ["preserve-breaks", "wrap"]],
  ["break-spaces", ["break-spaces", "wrap"]],
]);

/** The values of `text-wrap-mode`, one of the two `text-wrap` sets in any order (CSS Text 4 §6.1). */
const WRAP_MODES = new Set(["wrap", "nowrap"]);

/** The values of `text-wrap-style`, the other one `text-wrap` sets (CSS Text 4 §6.1). */
const WRAP_STYLES = new Set(["auto", "balance", "stable", "pretty"]);

/**
 * The longhands `white-space` and `text-wrap` set, which share `text-wrap-mode`, so the declaration
 * that sets it wins as the cascade decides: the nearer element's, and on one element the later in
 * cascade order. `white-space` sets `white-space-collapse` and `text-wrap-mode` by its keyword, and
 * `text-wrap` sets `text-wrap-mode` and `text-wrap-style`, each one it leaves out at its initial value,
 * `wrap` and `auto`. A value neither reads, such as a `var()` or a global keyword, sets each longhand
 * to itself, which an `inherit` takes and a read leaves unmapped otherwise.
 */
function wrappingLonghands(
  property: "white-space" | "text-wrap",
  value: string
): readonly (readonly [string, string])[] {
  const written = normalizeCss(value);
  if (property === "white-space") {
    const [collapse = written, mode = written] = WHITE_SPACE.get(written) ?? [];
    return [
      ["white-space-collapse", collapse],
      ["text-wrap-mode", mode],
    ];
  }
  const words = written.split(" ");
  const mode = words.filter((word) => WRAP_MODES.has(word));
  const style = words.filter((word) => WRAP_STYLES.has(word));
  return mode.length + style.length === words.length && mode.length <= 1 && style.length <= 1
    ? [
        ["text-wrap-mode", mode[0] ?? "wrap"],
        ["text-wrap-style", style[0] ?? "auto"],
      ]
    : [
        ["text-wrap-mode", value],
        ["text-wrap-style", value],
      ];
}

/**
 * `color: currentcolor` computes to the color the element inherits, as `text-current` keeps its
 * parent's text color. CSS keywords match ASCII case-insensitively, and the shipped CSS a capture
 * reads writes `currentColor`. The entry keeps the class as its source and reads the inherited color's
 * declarations, so the class lands in the coverage table with what it resolved to.
 *
 * @returns The inherited color under the class, or undefined for any other declaration or when
 *   nothing passes a color down.
 */
function inheritedCurrentColor(source: Provenance, inherited: ComputedStyle): StyleEntry | undefined {
  const parent = inherited.get("color");
  if (
    source.property !== "color" ||
    normalizeCss(source.value).toLowerCase() !== "currentcolor" ||
    parent === undefined
  ) {
    return undefined;
  }
  return { value: parent.value, source, consumed: [parent.source, ...parent.consumed], computed: true };
}

/** The CSS-wide keywords, which a shorthand passes to each of its longhands (CSS Cascade 4 §7.3). */
export const CSS_WIDE_KEYWORDS: ReadonlySet<string> = new Set([
  "inherit",
  "initial",
  "unset",
  "revert",
  "revert-layer",
]);

/**
 * `list-style` as its longhands, each part it leaves out at its initial value: `disc`, `outside` and
 * `none` (CSS Lists 3 §3.4). A `none` sets whichever of the type and the image the shorthand leaves
 * out, so `list-style: none` sets both, as Tailwind preflight writes it on every list. A CSS-wide
 * keyword sets every longhand to itself, so `list-style: inherit` takes the parent's type, image
 * and position alike.
 */
function listStyleLonghands(parts: readonly string[]): readonly (readonly [string, string])[] {
  const [only] = parts;
  if (parts.length === 1 && only !== undefined && CSS_WIDE_KEYWORDS.has(only.toLowerCase())) {
    return [
      ["list-style-type", only],
      ["list-style-position", only],
      ["list-style-image", only],
    ];
  }
  let type: string | undefined;
  let position: string | undefined;
  let image: string | undefined;
  const named = parts.filter((part) => part.toLowerCase() !== "none");
  for (const part of named) {
    const lower = part.toLowerCase();
    if (lower === "inside" || lower === "outside") {
      position = lower;
    } else if (/^(?:url|[a-z-]*gradient|image-set)\(/.test(lower)) {
      image = part;
    } else {
      type = part;
    }
  }
  if (named.length < parts.length) {
    image ??= "none";
    type ??= "none";
  }
  return [
    ["list-style-type", type ?? "disc"],
    ["list-style-position", position ?? "outside"],
    ["list-style-image", image ?? "none"],
  ];
}

/** A shorthand's longhands as {@link expandShorthand} splits them, or undefined for a property it keeps whole. */
function splitShorthand(property: string, value: string): readonly (readonly [string, string])[] | undefined {
  const split = expandShorthand(property, value);
  return split.length === 1 && split[0]?.[0] === property ? undefined : split;
}

/**
 * What a captured declaration sets once a parser splits it into longhands: the declaration itself
 * where the parser cannot split it, every longhand where the capture records no winners, and else only
 * the longhands the capture records it winning. A later declaration of its rule took the rest, so the
 * order the capture lists one rule's winners in cannot change what they set. The cascade of a box,
 * the border splitter of a box that wins some of its sides or corners, and that of a pseudo-element
 * each read a split through this.
 *
 * @param property - The property as written.
 * @param value - Its value as written.
 * @param split - Each longhand and its part of the value, or undefined where the parser cannot split it.
 * @param wins - The physical longhands the capture records the declaration winning, or undefined for
 *   a declaration whose winners it does not record.
 * @returns The declarations to apply.
 */
export function wonParts(
  property: string,
  value: string,
  split: readonly (readonly [string, string])[] | undefined,
  wins: readonly string[] | undefined
): readonly { readonly property: string; readonly value: string }[] {
  return split === undefined
    ? [{ property, value }]
    : split.flatMap(([longhand, part]) =>
        wins === undefined || wins.includes(longhand) ? [{ property: longhand, value: part }] : []
      );
}

/**
 * Split the padding, margin and inset shorthands into their physical sides, as Figma pads a box and
 * as a part's margin draws, and name a logical inset, margin or padding by its physical side, keeping every other
 * property. Each side then cascades with the physical one, so a style attribute's `margin: 0` resets
 * a class's `mt-1`. A side may be a `calc()` with spaces, as `px-2.5` compiles to
 * `calc(var(--spacing) * 2.5)`. `white-space` and `text-wrap` split into their longhands, as
 * {@link wrappingLonghands} says.
 */
export function expandShorthand(property: string, value: string): readonly (readonly [string, string])[] {
  const parts = splitTopLevel(normalizeCss(value), " ");
  const box = property === "padding" || property.startsWith("padding-") ? "padding" : "margin";
  switch (property) {
    case "padding":
    case "margin": {
      const [top = value, right = top, bottom = top, left = right] = parts;
      return [
        [`${box}-top`, top],
        [`${box}-right`, right],
        [`${box}-bottom`, bottom],
        [`${box}-left`, left],
      ];
    }
    case "padding-inline":
    case "margin-inline": {
      const [left = value, right = left] = parts;
      return [
        [`${box}-left`, left],
        [`${box}-right`, right],
      ];
    }
    case "padding-block":
    case "margin-block": {
      const [top = value, bottom = top] = parts;
      return [
        [`${box}-top`, top],
        [`${box}-bottom`, bottom],
      ];
    }
    // `inset` sets the four offsets as `margin` sets the four margins (CSS Position 3 §3.1).
    case "inset": {
      const [top = value, right = top, bottom = top, left = right] = parts;
      return [
        ["top", top],
        ["right", right],
        ["bottom", bottom],
        ["left", left],
      ];
    }
    // A left-to-right page puts the inline start on the left and its end on the right, and the block
    // start on top, where each cascades with the physical side (CSS Logical Properties 1 §4), as the
    // Sidebar container's `inset-y-0` sets its top and bottom.
    case "inset-inline": {
      const [left = value, right = left] = parts;
      return [
        ["left", left],
        ["right", right],
      ];
    }
    case "inset-block": {
      const [top = value, bottom = top] = parts;
      return [
        ["top", top],
        ["bottom", bottom],
      ];
    }
    case "inset-inline-start":
      return [["left", value]];
    case "inset-inline-end":
      return [["right", value]];
    case "padding-inline-start":
      return [["padding-left", value]];
    case "padding-inline-end":
      return [["padding-right", value]];
    case "padding-block-start":
      return [["padding-top", value]];
    case "padding-block-end":
      return [["padding-bottom", value]];
    case "margin-inline-start":
      return [["margin-left", value]];
    case "margin-inline-end":
      return [["margin-right", value]];
    case "margin-block-start":
      return [["margin-top", value]];
    case "margin-block-end":
      return [["margin-bottom", value]];
    case "list-style":
      return listStyleLonghands(parts);
    case "white-space":
    case "text-wrap":
      return wrappingLonghands(property, value);
    default:
      return [[property, value]];
  }
}
