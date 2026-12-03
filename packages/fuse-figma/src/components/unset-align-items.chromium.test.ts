/**
 * Unit under test: the counter alignment the build gives a flex row that sets no `align-items`, as
 * `readFlow` in `box-flow.ts` reads it through `startsAcross`, and one whose row or parts set it in
 * any spelling, through the shared reader in `winning-longhand.ts`, and where the build places Radio's dot
 * against its containing block in such a row (`planCentring` in `absolute-placement.ts`), on
 * hand-built captures of one-cell `chip` sets (`test/capture-fixtures.ts`).
 * Oracle: Chromium's layout of the same row, each element styled inline with the declarations its
 * classes compile to, the ones the fixture's capture records. Each case states the tops and heights
 * Chromium draws as numbers that CSS Flexbox 1 §9.4 step 11 gives, and the test checks Chromium
 * draws them. The spec's fields must say the same in Figma's terms: a horizontal auto layout's
 * `counterAxisAlignItems` puts its layers at the top of its content box at MIN and in its middle at
 * CENTER. A row whose layers no one Figma alignment draws keeps the CENTER it drew before. How a
 * part of auto height stretches to the line of a row that hugs its height is
 * `line-stretch.chromium.test.ts`'s.
 */
import { describe, expect, it } from "vitest";

import { ICON, notesOf } from "../../test/capture-fixtures.ts";
import { downOf, FREE, layerOf, one, outcomesOf, rowLayout, THREE, three } from "../../test/laid-out-row.ts";
import type { RowElement } from "../../test/laid-out-row.ts";
import type { MeasuredFacts } from "../capture/capture-format.ts";
import { strokeRoom } from "./kit-spec.ts";
import type { BoxSpec, ChildLayerSpec, NumberSpec } from "./kit-spec.ts";

const layOut = rowLayout();

describe("a flex row that sets no align-items", () => {
  // The row in #1093: it hugs its height, so its line is as tall as its tallest part, 80px, and
  // Chromium sets the two 20px parts at its top, which MIN draws.
  it("sets parts of definite height at the top of a row that hugs its height", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      three("size-[20px] me-auto", "w-[20px] h-[80px]", "size-[20px]"),
      FREE,
      THREE
    );
    expect(row.browser).toEqual([
      [0, 20],
      [0, 80],
      [0, 20],
    ]);
    expect(row.root.counterAlign).toBe("MIN");
  });

  // A row 80px tall stretches its part of auto height down the line, which a fill draws, and sets
  // the 20px parts at its top.
  it("sets parts of definite height at the top of a row of a fixed height", async () => {
    const row = await layOut(
      "flex w-[200px] h-[80px] gap-[8px]",
      three("size-[20px] me-auto", "w-[20px]", "size-[20px]"),
      FREE,
      THREE
    );
    expect(row.browser).toEqual([
      [0, 20],
      [0, 80],
      [0, 20],
    ]);
    expect(row.root.counterAlign).toBe("MIN");
    expect(THREE.map((key) => downOf(row.root, key))).toEqual(["fixed", "fill", "fixed"]);
  });

  // The part stretches itself down the 100px row in either spelling, which a fill draws, and the 20px
  // part sits at the line's start, where the row's unset `align-items` puts it, as MIN draws.
  it.each([
    ["self-stretch", "align-self"],
    ["place-self-stretch", "place-self"],
  ])("sets a part at the top beside one that %s stretches", async (spelling, property) => {
    const row = await layOut(
      "flex w-[100px] h-[100px] gap-[8px]",
      [
        { slot: "a", classes: `w-[20px] ${spelling}` },
        { slot: "b", classes: "size-[20px]" },
      ],
      {},
      ["a", "b"]
    );
    expect(row.browser).toEqual([
      [0, 100],
      [0, 20],
    ]);
    expect(row.root.counterAlign).toBe("MIN");
    expect(downOf(row.root, "a")).toBe("fill");
    expect(outcomesOf(row.coverage, spelling, property)).toEqual(["literal"]);
  });
});

// Radio's shape: a 16px circle with a 1px solid border, `relative`, holds a 16px box, wider and taller
// than the 14px inside the border, which holds an 8px dot that centers itself on the circle, its
// containing block (CSS 2.1 §10.3.7, §10.6.4). Chromium sets the box at the line's start, 1px in from
// the left and the top, shrinks it to the 14px between the borders (CSS Flexbox 1 §9.7), and puts the
// dot 4px in, on the circle's center (8, 8). The kit draws the box at the place Figma's auto layout
// gives it in the circle and the dot as a layer the box holds, at a `centre` offset from the box's
// center. Each circle is `shrink-0`, as Radio's is, so no row around it can resize it.
describe("a dot that centers itself on the frame above its parent", () => {
  const CIRCLE = "relative flex size-[16px] shrink-0 box-border border-[1px] border-solid border-[#000000]";
  const BOX = "flex size-[16px] items-center justify-center";
  const DOT = "absolute top-1/2 left-1/2 size-[8px] -translate-x-1/2 -translate-y-1/2 bg-[#000000]";
  /** An 80px content box with uneven borders and paddings, which the cases below take as a border box too. */
  const UNEVEN =
    "relative flex box-content size-[80px] shrink-0 border-solid border-[#000000] border-l-[4px] border-r-[8px] border-t-[6px] border-b-[10px] pl-[12px] pr-[16px] pt-[14px] pb-[18px]";
  /** An 80px circle with no border or padding that centers its box, at (32, 32). */
  const WIDE = "relative flex size-[80px] shrink-0 items-center justify-center";
  /** The capture measured the dot 8px on both axes in every mode, as Radio's capture does. */
  const ONE_LENGTH: MeasuredFacts = { oneLength: ["horizontal", "vertical"] };

  /** A circle around a box that holds the dot: the classes of each, and what else they hold. */
  type Radio = {
    readonly circle?: string;
    readonly box?: string;
    readonly dot?: string;
    /** The circle's parts before the box. */
    readonly before?: readonly RowElement[];
    /** The box's parts after the dot. */
    readonly after?: readonly RowElement[];
    /** The classes of a wrapper the manifest names no part for, between the box and the dot. */
    readonly wrap?: string;
    /** The classes of a wrapper the manifest names no part for, between the circle and the box. */
    readonly around?: string;
  };

  /** Build the radio and lay it out in Chromium: the box's and the dot's boxes, in that order. */
  const radio = ({ circle = CIRCLE, box = BOX, dot = DOT, before = [], after = [], wrap, around }: Radio) => {
    const held: RowElement = { slot: "dot", classes: dot, measured: ONE_LENGTH };
    const inBox: RowElement =
      wrap === undefined ? held : { slot: "wrap", classes: wrap, manifested: false, children: [held] };
    const boxed: RowElement = { slot: "box", classes: box, children: [inBox, ...after] };
    const inCircle: RowElement =
      around === undefined
        ? boxed
        : { slot: "around", classes: around, manifested: false, children: [boxed] };
    return layOut(circle, [...before, inCircle], {}, ["box", "dot"]);
  };

  /** The keys of a frame's own layers, in paint order, the last on top. */
  const keysOf = (layer: ChildLayerSpec | undefined) =>
    layer?.kind === "frame" ? layer.children.map(({ key }) => key) : [];

  /** The rows the dot's `absolute` class has in the coverage table, beside a sibling's of that class. */
  const dotRows = (coverage: Parameters<typeof notesOf>[0]) =>
    notesOf(
      coverage.filter(({ part }) => part === "dot"),
      "absolute"
    );

  /** The rows the dot's `absolute` class has in the coverage table, by outcome. */
  const positionOutcome = (coverage: Parameters<typeof notesOf>[0]) =>
    dotRows(coverage).map(([property, outcome]) => [property, outcome]);

  /** The reason the coverage table gives for the dot's unmapped `position`, the one row its class has. */
  const refusal = (coverage: Parameters<typeof notesOf>[0]) => {
    const [row, ...more] = dotRows(coverage);
    return more.length === 0 && row?.[0] === "position" && row[1] === "unmapped" ? row[2] : undefined;
  };

  /** A literal number of the spec, or NaN for a bound one. */
  const valueOf = (number: NumberSpec | undefined) =>
    number?.kind === "literal" ? number.value : Number.NaN;

  /** A frame's fixed literal length on an axis, or NaN. */
  const lengthOf = (frame: BoxSpec, axis: "horizontal" | "vertical") => {
    const size = frame.sizing[axis];
    return size.kind === "fixed" ? valueOf(size.length) : Number.NaN;
  };

  /**
   * Where Figma's auto layout starts the box in the circle on an axis. A horizontal auto layout puts
   * its one layer after its padding and the room its stroke takes in the layout (PS), at the start of
   * the room left on an axis at MIN, its middle at CENTER and its end at MAX, along the row by its
   * primary alignment and across it by its counter alignment.
   */
  const boxStart = (root: BoxSpec, box: BoxSpec, axis: "horizontal" | "vertical") => {
    const across = axis === "vertical";
    const before =
      valueOf(across ? root.paddingTop : root.paddingLeft) +
      valueOf(strokeRoom(root.stroke, across ? "top" : "left"));
    const after =
      valueOf(across ? root.paddingBottom : root.paddingRight) +
      valueOf(strokeRoom(root.stroke, across ? "bottom" : "right"));
    const length = lengthOf(root, axis);
    const own = lengthOf(box, axis);
    const align = across ? root.counterAlign : root.primaryAlign;
    return align === "MIN"
      ? before
      : align === "CENTER"
        ? before + (length - before - after - own) / 2
        : align === "MAX"
          ? length - after - own
          : Number.NaN;
  };

  /**
   * Where Figma draws the dot in the circle, read from the spec's frames alone: the box starts where
   * {@link boxStart} says, and the dot's `centre` place puts its center that offset from the box's
   * center, which CENTER keeps.
   *
   * @returns The dot's left, top, width and height in the circle, or undefined where the circle is
   *   no row or the box holds no dot placed by its center.
   */
  const drawnDot = (root: BoxSpec) => {
    const box = layerOf(root, "box");
    const dot = box?.kind === "frame" ? box.children.find(({ key }) => key === "dot") : undefined;
    const placement = dot?.kind === "frame" ? dot.placement : undefined;
    if (
      root.direction !== "HORIZONTAL" ||
      box?.kind !== "frame" ||
      dot?.kind !== "frame" ||
      placement?.kind !== "edges"
    ) {
      return undefined;
    }
    const along = (axis: "horizontal" | "vertical") => {
      const own = lengthOf(box, axis);
      const place = placement[axis];
      const offset = place.kind === "centre" ? place.offset : Number.NaN;
      const size = lengthOf(dot, axis);
      return [boxStart(root, box, axis) + own / 2 + offset - size / 2, size] as const;
    };
    const [left, width] = along("horizontal");
    const [top, height] = along("vertical");
    return [left, top, width, height];
  };

  // Radio's circle: Chromium's dot is at (4, 4), as above. The kit keeps the box 16px wide, since it
  // maps no flex item's shrink below a fixed width, so the circle's CENTER across puts it at x 0, and
  // its MIN down 1px down, below the stroke.
  //
  // The same circle that centers the box, or puts it at the end of both axes: Chromium moves the box
  // to 0 or -1px on each axis, and the dot stays on the circle's center.
  //
  // An 80px border box with uneven borders and paddings: the padding box spans 80 - 4 - 8 = 68px
  // across from the 4px left border and 80 - 6 - 10 = 64px down from the 6px top border, so its
  // center is (38, 38) and Chromium starts the dot at (34, 34).
  it.each([
    ["Radio's circle", {}, [4, 4, 8, 8]],
    ["a circle that centers the box", { circle: `${CIRCLE} items-center justify-center` }, [4, 4, 8, 8]],
    ["a circle that ends the box", { circle: `${CIRCLE} items-end justify-end` }, [4, 4, 8, 8]],
    ["an uneven border-box circle", { circle: UNEVEN.replace("box-content", "box-border") }, [34, 34, 8, 8]],
  ] as const)("places the dot where Chromium does in %s", async (_case, radioClasses, chromium) => {
    const row = await radio(radioClasses);
    expect(row.boxes[1]).toEqual(chromium);
    expect(keysOf(layerOf(row.root, "box"))).toEqual(["dot"]);
    expect(drawnDot(row.root)).toEqual(chromium);
    // The box's own top is the one Chromium gives it: the dot's offset rests on it, so a box drawn
    // anywhere else would move the dot off the circle's center in some other frame.
    const box = layerOf(row.root, "box");
    expect(box?.kind === "frame" ? boxStart(row.root, box, "vertical") : undefined).toBe(row.boxes[0]?.[1]);
    expect(positionOutcome(row.coverage)).toEqual([["position", "literal"]]);
  });

  // A 12px mark after the dot turns, which gives it a stacking context of its own (CSS Transforms 2
  // §6), so Chromium paints it after the dot in tree order (CSS 2.1 Appendix E), over the dot at the
  // circle's center.
  it("leaves the dot's place unmapped where a sibling that turns paints over it", async () => {
    const row = await radio({ after: [{ slot: "mark", classes: "size-[12px] rotate-180 bg-[#ff0000]" }] });
    expect(await row.keyAt(8, 8)).toBe("mark");
    const dot = layerOf(row.root, "dot");
    expect(dot).toMatchObject({ kind: "frame" });
    expect(dot).not.toHaveProperty("placement");
    expect(refusal(row.coverage)).toContain("only child");
  });

  // `calc(1px + 1px)` computes to the 2px of the left padding (CSS Values 4 §10), so the box pads both
  // sides alike, and Chromium centers the dot on the box's padding box, 4px in, where Figma's auto
  // layout centers it in the content box between the two 2px paddings.
  it("centers the dot in a box that pads both sides alike by different expressions", async () => {
    const row = await radio({
      circle: "flex size-[80px]",
      box: "relative flex box-border size-[16px] items-center justify-center pl-[2px] pr-[calc(1px+1px)]",
    });
    expect(row.boxes[1]).toEqual([4, 4, 8, 8]);
    expect(layerOf(row.root, "box")).toMatchObject({
      paddingLeft: { kind: "literal", value: 2 },
      paddingRight: { kind: "literal", value: 2 },
      primaryAlign: "CENTER",
    });
    expect(positionOutcome(row.coverage)).toEqual([["position", "literal"]]);
  });

  // A circle that shrinks: an 80px row with a 16px right padding in a 64px row that starts its
  // layers. Chromium shrinks it to 64px (CSS Flexbox 1 §9.7), so its padding box spans 64px from its
  // left edge and centers the 8px dot 32 - 4 = 28px in, where the kit draws the circle 80px wide.
  it("leaves the dot's place unmapped in a circle its row shrinks", async () => {
    const circle: RowElement = {
      slot: "circle",
      classes: "relative flex box-border w-[80px] h-[16px] pr-[16px]",
      children: [
        { slot: "box", classes: BOX, children: [{ slot: "dot", classes: DOT, measured: ONE_LENGTH }] },
      ],
    };
    const row = await layOut("flex w-[64px] h-[16px] justify-start items-start", [circle], {}, [
      "circle",
      "dot",
    ]);
    expect(row.boxes).toEqual([
      [0, 0, 64, 16],
      [28, 4, 8, 8],
    ]);
    const dot = layerOf(row.root, "dot");
    expect(dot).toMatchObject({ kind: "frame" });
    expect(dot).not.toHaveProperty("placement");
    expect(refusal(row.coverage)).toContain("shrink or grow");
  });

  // Radio's circle as another set's root, 32px wide and free to shrink, with no aspect ratio and a 3px
  // left padding, in a 24px row that shows it as an instance part. Its automatic minimum width is its
  // content's, 1 + 3 + 16 + 1 = 21px, so Chromium shrinks it to the row's 24px (CSS Flexbox 1 §4.5,
  // §9.7) and centers the 8px dot on its padding box, 12 - 4 = 8px in, where the kit, which draws the
  // circle 32px wide, would put it 16 - 4 = 12px in.
  it("leaves the dot's place unmapped in an instance's circle its holder's row shrinks", async () => {
    const circle: RowElement = {
      slot: "radio",
      instance: true,
      classes:
        "relative flex box-border size-[32px] shrink aspect-auto border-[1px] border-solid border-[#000000] pl-[3px]",
      children: [
        { slot: "box", classes: BOX, children: [{ slot: "dot", classes: DOT, measured: ONE_LENGTH }] },
      ],
    };
    const row = await layOut("flex w-[24px] h-[32px] items-start", [circle], {}, ["radio", "dot"]);
    expect(row.boxes).toEqual([
      [0, 0, 24, 32],
      [8, 12, 8, 8],
    ]);
    expect(positionOutcome(row.coverage)).toEqual([["position", "unmapped"]]);
    expect(refusal(row.coverage)).toContain("shrink or grow");
  });

  // An 80px `relative` row around one part as wide as its content, 20px by its side paddings, alone
  // or 16px around the dot. Chromium packs the part at the row's start (CSS Box Alignment 3 §5.1.3),
  // x 0, and the kit leaves the row the alignment it gives any such row, MIN, whether or not the part
  // holds a dot it can place.
  it.each([
    ["no dot", "px-[10px]", [], [0, 0, 20, 16], undefined],
    [
      "a dot",
      "px-[8px]",
      [{ slot: "dot", classes: DOT, measured: ONE_LENGTH }],
      [0, 0, 16, 16],
      "fixed literal lengths",
    ],
  ] as const)(
    "starts a part as wide as its content at the row's start with %s",
    async (_case, padding, children, chromium, why) => {
      const row = await layOut(
        "relative flex w-[80px] h-[16px] shrink-0",
        [{ slot: "box", classes: `flex w-max h-[16px] ${padding}`, children }],
        {},
        ["box"]
      );
      expect(row.boxes[0]).toEqual(chromium);
      // The row pads nothing and draws no stroke, so MIN puts the part at x 0 too.
      expect(row.root).toMatchObject({ paddingLeft: { kind: "literal", value: 0 }, primaryAlign: "MIN" });
      expect(refusal(row.coverage)).toEqual(why === undefined ? undefined : expect.stringContaining(why));
    }
  );

  /** The reason the build gives where the block is no flex row that draws the parent alone. */
  const NO_BLOCK = "only where that block is a positioned flex row";

  // Each row is a shape the kit cannot place the dot in, with the dot's box as Chromium lays it out
  // (left, top, width, height in the circle), and the reason the coverage table gives.
  //
  // - A static box's `overflow: hidden` clips no absolute box whose containing block lies above it
  //   (CSS 2.1 §11.1.1), so Chromium paints the dot past the 4px box, where a Figma frame that clips
  //   would cut it.
  // - A shadow moves nothing, and the kit places such a dot only in a box that casts none.
  // - A filter, a backdrop filter, a perspective, a `will-change` that names one, or paint or layout
  //   containment makes the box the dot's containing block (CSS Filter Effects 1 §5, CSS Transforms 2
  //   §6.1, CSS Will Change 1 §2, CSS Containment 2 §3.2, Filter Effects 2 §3), so Chromium centers
  //   the dot on the box: its center (1 + 7, 1 + 8) puts the dot at (4, 5).
  // - A turn leaves an 8px square's box where it was but turns the layer, a 1px margin moves the dot
  //   1px down and right, and a translate whose percentages take the 8px content box moves the 12px
  //   dot back by 4px only, so its center sits 2px past the circle's.
  // - A 2px margin moves the box 2px further in, which the kit draws as a frame around the box's.
  // - A static mark after the dot paints under it in Chromium, which paints positioned boxes over the
  //   in-flow ones (CSS 2.1 Appendix E), and the kit places the dot only as its box's only child.
  // - An 80px content box with uneven borders and paddings: its padding box spans 12 + 80 + 16 =
  //   108px across from the 4px left border and 14 + 80 + 18 = 112px down from the 6px top border, so
  //   its center is 58px in and 62px down from the circle's outer corner.
  // - An absolute part before the box sits out of the circle's flow, which Figma's auto layout would
  //   lay out beside the box. A cover over the whole circle paints under the dot in Chromium, which
  //   paints the later positioned box on top.
  // - In a column 80px square with 6px side paddings, the box holds the dot and a mark moved 2px right
  //   by a translate, which the kit folds into the column's paddings: the column's padding box
  //   centers the dot at (40, 40).
  // - An unnamed `relative` 8px wrapper inside the box is the dot's containing block: the circle
  //   centers the box at (32, 32), the box the wrapper at (36, 36), and its `left` moves it 10px
  //   right, so the dot covers it at (46, 36), where the kit sees only the box.
  // - An unnamed static wrapper between the circle and the box, 10px in by its margin, moves the box
  //   but not the dot, which still centers on the circle at (36, 36), and the kit sees the circle
  //   hold the box.
  // - In a right-to-left circle the dot's `right: 0` wins over its `left` (CSS 2.1 §10.3.7): its
  //   right edge sits on the circle's, 80 - 8 = 72px in, and the translate moves it back 4px.
  // - A motion path moves the dot (Motion Path 1 §2): `offset-position: normal` starts its ray at the
  //   containing block's center, (40, 40), the 20px distance along the ray at 90deg puts the dot's
  //   center 20px right of it, and its translate then moves it back by 4px on each axis.
  // - A `relative` box that centers the dot itself pads only its left: CSS centers the dot on the
  //   box's padding box, at (8, 8), where Figma's auto layout centers it 4px further right, in the 8px
  //   content box after the padding.
  it.each([
    [
      "a box that clips",
      { box: "flex w-[16px] h-[4px] overflow-hidden items-center justify-center" },
      [4, 4, 8, 8],
      "whose frame clips",
    ],
    [
      "a box that casts a shadow",
      { box: `${BOX} shadow-[0_1px_2px_#000000]` },
      [4, 4, 8, 8],
      "casts no shadow",
    ],
    ...[
      "[filter:opacity(1)]",
      "[backdrop-filter:opacity(1)]",
      "[perspective:100px]",
      "[will-change:transform]",
      "[will-change:filter]",
      "[contain:paint]",
      "[contain:layout]",
      "[contain:strict]",
      "[contain:content]",
    ].map(
      (holds) =>
        [
          `a box that holds the dot itself through ${holds}`,
          { box: `${BOX} ${holds}` },
          [4, 5, 8, 8],
          "parent may be its containing block",
        ] as const
    ),
    ["a dot with a turn", { dot: `${DOT} rotate-90` }, [4, 4, 8, 8], "moves it off that centre"],
    ["a dot with a margin", { dot: `${DOT} m-[1px]` }, [5, 5, 8, 8], "moves it off that centre"],
    [
      "a dot with a content-box translate",
      { dot: `${DOT} [transform-box:content-box] p-[2px]` },
      [4, 4, 12, 12],
      "moves it off that centre",
    ],
    ["a box with a margin", { box: `${BOX} m-[2px]` }, [4, 4, 8, 8], "with no margin"],
    [
      "a box that holds a static sibling after the dot",
      { after: [{ slot: "mark", classes: "size-[12px] bg-[#ff0000]" }] },
      [4, 4, 8, 8],
      "only child",
    ],
    ["a content-box circle", { circle: UNEVEN }, [58 - 4, 62 - 4, 8, 8], NO_BLOCK],
    [
      "an absolute part before the box",
      { before: [{ slot: "side", classes: "absolute top-0 left-0 size-[4px] bg-[#ff0000]" }] },
      [4, 4, 8, 8],
      NO_BLOCK,
    ],
    [
      "a cover before the box",
      { before: [{ slot: "cover", classes: "absolute inset-0 bg-[#ff0000]" }] },
      [4, 4, 8, 8],
      NO_BLOCK,
    ],
    [
      "a column that folds a translate",
      {
        circle: "relative flex flex-col box-border size-[80px] px-[6px]",
        box: "flex flex-col size-[16px]",
        after: [{ slot: "mark", classes: "size-[4px] translate-x-[2px] bg-[#ff0000]" }],
      },
      [36, 36, 8, 8],
      NO_BLOCK,
    ],
    [
      "an unnamed wrapper between the box and the dot",
      { circle: WIDE, wrap: "relative left-[10px] size-[8px]" },
      [46, 36, 8, 8],
      "not a child",
    ],
    [
      "an unnamed wrapper between the circle and the box",
      { circle: WIDE, around: "flex size-[16px] ml-[10px]" },
      [36, 36, 8, 8],
      "not a child",
    ],
    [
      "an end inset in a right-to-left circle",
      { circle: `${WIDE} [direction:rtl]`, dot: `${DOT} right-0` },
      [72 - 4, 36, 8, 8],
      "sets a `right` or `bottom`",
    ],
    [
      "a motion path",
      { circle: WIDE, dot: `${DOT} [offset-path:ray(90deg)] [offset-distance:20px]` },
      [60 - 4 - 4, 40 - 4 - 4, 8, 8],
      "offset-path",
    ],
    [
      "a box that centers the dot itself with uneven padding",
      {
        circle: "flex size-[80px]",
        box: "relative flex box-border size-[16px] items-center justify-center pl-[8px]",
      },
      [4, 4, 8, 8],
      "pads one side",
    ],
  ] as const)("leaves the dot's place unmapped in %s", async (_case, radioClasses, chromium, why) => {
    const row = await radio(radioClasses);
    expect(row.boxes[1]).toEqual(chromium);
    const dot = layerOf(row.root, "dot");
    expect(dot).toMatchObject({ kind: "frame" });
    expect(dot).not.toHaveProperty("placement");
    expect(refusal(row.coverage)).toContain(why);
  });
});

// Each row below sets no `align-items` longhand, yet its line or a layer does not start at the
// content box's start, so it keeps the CENTER it drew before.
describe("a flex row that keeps the centered default", () => {
  // `place-items-center` sets `align-items: center` (CSS Box Alignment 3 §5.3), so the 20px part
  // sits in the middle of the 80px line.
  it("keeps CENTER under place-items-center", async () => {
    const row = await layOut("flex w-[100px] h-[80px] place-items-center", one("size-[20px]"), {}, ["a"]);
    expect(row.browser).toEqual([[30, 20]]);
    expect(row.root.counterAlign).toBe("CENTER");
  });

  // In a 100px row the 80px part sits at the line's start and the `self-center` part in its middle,
  // which no one Figma alignment draws.
  it("keeps CENTER where a part sets align-self beside one that sets none", async () => {
    const row = await layOut(
      "flex w-[100px] h-[100px] gap-[8px]",
      [
        { slot: "a", classes: "size-[20px] self-center" },
        { slot: "b", classes: "w-[20px] h-[80px]" },
      ],
      {},
      ["a", "b"]
    );
    expect(row.browser).toEqual([
      [40, 20],
      [0, 80],
    ]);
    expect(row.root.counterAlign).toBe("CENTER");
  });

  // An auto margin across takes the room the line leaves (CSS Flexbox 1 §8.1), so `my-auto` centers
  // the part in the 80px line.
  it("keeps CENTER where a part sets auto margins across", async () => {
    const row = await layOut("flex w-[100px] h-[80px]", one("size-[20px] my-auto"), {}, ["a"]);
    expect(row.browser).toEqual([[30, 20]]);
    expect(row.root.counterAlign).toBe("CENTER");
  });

  // A reversed column sets its layers from the bottom (CSS Flexbox 1 §5.1), which the kit reads as a
  // row, so the row keeps the alignment it drew before.
  it("keeps CENTER in a reversed column", async () => {
    const row = await layOut("flex flex-col-reverse w-[100px] h-[80px]", one("size-[20px]"), {}, ["a"]);
    expect(row.browser).toEqual([[60, 20]]);
    expect(row.root.counterAlign).toBe("CENTER");
  });

  // `align-content: center` centers a wrapping row's one line in its 80px height (CSS Flexbox 1 §9.4
  // step 15), so the 20px part sits in the middle.
  it("keeps CENTER where a wrapping row centers its line", async () => {
    const row = await layOut("flex flex-wrap content-center w-[100px] h-[80px]", one("size-[20px]"), {}, [
      "a",
    ]);
    expect(row.browser).toEqual([[30, 20]]);
    expect(row.root.counterAlign).toBe("CENTER");
  });

  // The same row with its wrap spelled through `flex-flow` (CSS Flexbox 1 §5.3) centers its line too.
  it("keeps CENTER where `flex-flow` sets the wrap of a row that centers its line", async () => {
    const row = await layOut(
      "flex [flex-flow:row_wrap] content-center w-[100px] h-[80px]",
      one("size-[20px]"),
      {},
      ["a"]
    );
    expect(row.browser).toEqual([[30, 20]]);
    expect(row.root.counterAlign).toBe("CENTER");
  });
});

// The shorthands `place-items` and `place-self` set `align-items` and `align-self` as the longhands do
// (CSS Box Alignment 3 §5.3, §6.3), and `start` and `end` place a row's layers as `flex-start` and
// `flex-end` do on a left-to-right page. Each spelling of a row's alignment draws the same.
describe("a flex row that places its layers by an alignment in any spelling", () => {
  // The 20px part sits at the top, the middle or the bottom of the 80px line.
  it.each([
    ["items-start", "align-items", 0, "MIN"],
    ["place-items-start", "place-items", 0, "MIN"],
    ["[align-items:start]", "align-items", 0, "MIN"],
    ["items-center", "align-items", 30, "CENTER"],
    ["place-items-center", "place-items", 30, "CENTER"],
    ["items-end", "align-items", 60, "MAX"],
    ["place-items-end", "place-items", 60, "MAX"],
    ["[align-items:end]", "align-items", 60, "MAX"],
  ] as const)("places the row's layers by %s", async (spelling, property, top, align) => {
    const row = await layOut(`flex w-[100px] h-[80px] ${spelling}`, one("size-[20px]"), {}, ["a"]);
    expect(row.browser).toEqual([[top, 20]]);
    expect(row.root.counterAlign).toBe(align);
    expect(outcomesOf(row.coverage, spelling, property)).toEqual(["literal"]);
  });

  // Every part of the `items-center` row sets its own alignment at the line's start, so both 20px
  // parts sit at the top of the 80px line, which MIN draws. `place-self: flex-start center` sets
  // `align-self: flex-start` and `justify-self: center`, which a flex item ignores.
  it.each([
    ["self-start", "align-self"],
    ["place-self-start", "place-self"],
    ["[place-self:flex-start_center]", "place-self"],
  ] as const)("takes the start its parts set through %s", async (spelling, property) => {
    const row = await layOut(
      "flex w-[100px] h-[80px] gap-[8px] items-center",
      [
        { slot: "a", classes: `size-[20px] ${spelling}` },
        { slot: "b", classes: `size-[20px] ${spelling}` },
      ],
      {},
      ["a", "b"]
    );
    expect(row.browser).toEqual([
      [0, 20],
      [0, 20],
    ]);
    expect(row.root.counterAlign).toBe("MIN");
    expect(outcomesOf(row.coverage, spelling, property)).toEqual(["literal", "literal"]);
  });

  // Two spellings of one alignment place their parts alike on a row that does not wrap in reverse,
  // `flex-start` as `start` and `flex-end` as `end`, so both 20px parts sit together in the 80px line,
  // which one Figma alignment draws.
  it.each([
    ["self-start", "align-self", "place-self-start", "place-self", 0, "MIN"],
    ["[align-self:flex-start]", "align-self", "[place-self:start]", "place-self", 0, "MIN"],
    ["self-end", "align-self", "place-self-end", "place-self", 60, "MAX"],
    ["[align-self:flex-end]", "align-self", "[place-self:end]", "place-self", 60, "MAX"],
  ] as const)(
    "takes the alignment its parts set as %s and %s",
    async (first, firstProperty, second, secondProperty, top, align) => {
      const row = await layOut(
        "flex w-[100px] h-[80px] gap-[8px] items-center",
        [
          { slot: "a", classes: `size-[20px] ${first}` },
          { slot: "b", classes: `size-[20px] ${second}` },
        ],
        {},
        ["a", "b"]
      );
      expect(row.browser).toEqual([
        [top, 20],
        [top, 20],
      ]);
      expect(row.root.counterAlign).toBe(align);
      expect([
        ...outcomesOf(row.coverage, first, firstProperty),
        ...outcomesOf(row.coverage, second, secondProperty),
      ]).toEqual(["literal", "literal"]);
    }
  );

  // The first part's `mt-auto` takes the free space above it, so it sits at the bottom of the 80px
  // line whatever its `self-start` asks (CSS Flexbox 1 §8.1), while the second sits at the top. The
  // row takes the start the second part sets, which MIN draws, and the first part's alignment, which
  // places nothing, stays unmapped.
  it("leaves out a part whose auto margin across overrides its alignment", async () => {
    const row = await layOut(
      "flex w-[200px] h-[80px] gap-[8px]",
      [
        { slot: "a", classes: "size-[20px] self-start mt-auto" },
        { slot: "b", classes: "size-[20px] place-self-start" },
      ],
      {},
      ["a", "b"]
    );
    expect(row.browser).toEqual([
      [60, 20],
      [0, 20],
    ]);
    expect(row.root.counterAlign).toBe("MIN");
    expect(outcomesOf(row.coverage, "self-start", "align-self")).toEqual(["unmapped"]);
    expect(outcomesOf(row.coverage, "place-self-start", "place-self")).toEqual(["literal"]);
  });

  // The first part's `mt-auto` sets it at the bottom of the 80px line, where the row's `items-end`
  // draws it. The 80px part's `self-center` asks for a center that would move the first part 30px
  // down, so the row keeps its own end, and the centered part's alignment, which places it at the
  // top of a line as tall as itself, stays unmapped. In the `items-stretch` row, whose stretch the row
  // draws as its centered default, `my-auto` centers the 20px part 30px down, where the 80px part's
  // `self-start` would move it to the top, so the row keeps its center.
  it.each([
    [
      "items-end",
      "size-[20px] self-start mt-auto",
      "w-[20px] h-[80px] self-center",
      60,
      "MAX",
      "self-center",
    ],
    ["items-stretch", "size-[20px] my-auto", "w-[20px] h-[80px] self-start", 30, "CENTER", "self-start"],
  ] as const)(
    "keeps the row's %s where the parts' alignment would move a part of %s its auto margin places",
    async (items, a, b, top, align, spelling) => {
      const row = await layOut(
        `flex w-[200px] h-[80px] gap-[8px] ${items}`,
        [
          { slot: "a", classes: a },
          { slot: "b", classes: b },
        ],
        {},
        ["a", "b"]
      );
      expect(row.browser).toEqual([
        [top, 20],
        [0, 80],
      ]);
      expect(row.root.counterAlign).toBe(align);
      expect(outcomesOf(row.coverage, spelling, "align-self")).toEqual(["unmapped"]);
    }
  );

  // In a row that wraps in reverse, its cross start is the line's bottom (CSS Flexbox 1 §5.2), so
  // `flex-start` sets the part there and `start` at the top. No one alignment draws both, so the row
  // keeps its own `center` and each part's alignment stays unmapped.
  it("keeps the row's alignment where `flex-start` and `start` part in a row that wraps in reverse", async () => {
    const row = await layOut(
      "flex flex-wrap-reverse w-[100px] h-[80px] gap-[8px] items-center",
      [
        { slot: "a", classes: "size-[20px] self-start" },
        { slot: "b", classes: "size-[20px] place-self-start" },
      ],
      { oneFlexLine: true },
      ["a", "b"]
    );
    expect(row.browser).toEqual([
      [60, 20],
      [0, 20],
    ]);
    expect(row.root.counterAlign).toBe("CENTER");
    expect([
      ...outcomesOf(row.coverage, "self-start", "align-self"),
      ...outcomesOf(row.coverage, "place-self-start", "place-self"),
    ]).toEqual(["unmapped", "unmapped"]);
  });

  // The part sets itself at the top of the 100px line, and the icon keeps the row's `center`, 40px
  // down, so no one Figma alignment draws both. The row keeps its own, and the part's stays unmapped.
  // In the 40px row, in the 40px row whose 4px padding above and below leaves a 32px line, and in a
  // row that hugs its height, the icon fills the line, so `center` and the part's start both set it at
  // the line's top, and the row takes the start, which MIN draws. Beside the part whose 80px least
  // height, or whose 15px padding above and below its 20px height, sets the hugging row's line, the
  // 40px icon centers below the line's top, so the row keeps its own.
  it.each([
    [
      "self-start",
      "align-self",
      "h-[100px]",
      "size-[20px]",
      "size-[20px]",
      [0, 20],
      [40, 20],
      "CENTER",
      "unmapped",
    ],
    [
      "place-self-start",
      "place-self",
      "h-[100px]",
      "size-[20px]",
      "size-[20px]",
      [0, 20],
      [40, 20],
      "CENTER",
      "unmapped",
    ],
    [
      "self-start",
      "align-self",
      "h-[40px]",
      "size-[20px]",
      "size-[40px]",
      [0, 20],
      [0, 40],
      "MIN",
      "literal",
    ],
    [
      "place-self-start",
      "place-self",
      "h-[40px]",
      "size-[20px]",
      "size-[40px]",
      [0, 20],
      [0, 40],
      "MIN",
      "literal",
    ],
    ["self-start", "align-self", "h-auto", "size-[20px]", "size-[40px]", [0, 20], [0, 40], "MIN", "literal"],
    [
      "self-start",
      "align-self",
      "box-border h-[40px] py-[4px]",
      "size-[20px]",
      "size-[32px]",
      [4, 20],
      [4, 32],
      "MIN",
      "literal",
    ],
    [
      "self-start",
      "align-self",
      "h-auto",
      "size-[20px] min-h-[80px]",
      "size-[40px]",
      [0, 80],
      [20, 40],
      "CENTER",
      "unmapped",
    ],
    [
      "self-start",
      "align-self",
      "h-auto",
      "size-[20px] py-[15px]",
      "size-[40px]",
      [0, 50],
      [5, 40],
      "CENTER",
      "unmapped",
    ],
  ] as const)(
    "takes the alignment where a part sets %s (%s) beside an icon in a %s row",
    async (spelling, property, height, part, icon, partAt, iconAt, align, outcome) => {
      const row = await layOut(
        `flex w-[100px] ${height} gap-[8px] place-items-center`,
        one(`${part} ${spelling}`),
        {},
        ["a", ICON.key],
        `${icon} text-[#000000]`
      );
      expect(row.browser).toEqual([partAt, iconAt]);
      expect(row.root.counterAlign).toBe(align);
      expect(outcomesOf(row.coverage, spelling, property)).toEqual([outcome]);
    }
  );

  // In the 100px row the icon centers itself 40px down and the 80px part sits at the line's start,
  // which no one Figma alignment draws. The row keeps its centered default, and the icon's alignment
  // stays unmapped.
  it.each([
    ["self-center", "align-self"],
    ["place-self-center", "place-self"],
  ])("leaves an icon's %s unmapped beside a part that sets none", async (spelling, property) => {
    const row = await layOut(
      "flex w-[100px] h-[100px] gap-[8px]",
      [{ slot: "b", classes: "w-[20px] h-[80px]" }],
      {},
      [ICON.key, "b"],
      `size-[20px] ${spelling} text-[#000000]`
    );
    expect(row.browser).toEqual([
      [40, 20],
      [0, 80],
    ]);
    expect(row.root.counterAlign).toBe("CENTER");
    expect(outcomesOf(row.coverage, spelling, property)).toEqual(["unmapped"]);
  });
});
