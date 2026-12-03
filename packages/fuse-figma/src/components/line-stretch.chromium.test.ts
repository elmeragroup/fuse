/**
 * Unit under test: the stretch of a part of auto height to the line of a flex row that hugs its
 * height and sets no `align-items`, as `lineGate`, `lineTake` and `mappedTake` in `box-mapping.ts`
 * decide for each part and `settleLine` in `box-flow.ts` settles, and the room `selfStretchedRoom` in
 * `box-room.ts` gives a part that stretches across a row of a fixed height, each alignment and flow
 * read in any spelling through `winning-longhand.ts` and `cross-alignment.ts`, on hand-built captures of
 * one-cell `chip` sets (`test/capture-fixtures.ts`).
 * Oracle: Chromium's layout of the same row, each element styled inline with the declarations its
 * classes compile to, the ones the fixture's capture records. Each case states the tops and heights
 * Chromium draws as numbers that CSS Flexbox 1 §9.4 steps 8, 11 and 15 and §9.7 give, and the test
 * checks Chromium draws them. A layer Chromium stretches down its line fills down. Where Figma cannot
 * draw that line, since it stretches a fill across a hugging row only to the height the row's other
 * layers set, the row's `align-items` stays unmapped and each layer keeps the height it has where the
 * row stretches none.
 */
import { describe, expect, it } from "vitest";

import { buildCaptured, chip, ICON, instanceOf, part, rest } from "../../test/capture-fixtures.ts";
import type { FixtureElement, Written } from "../../test/capture-fixtures.ts";
import {
  downOf,
  FREE,
  iconKey,
  kitCheckOf,
  layerOf,
  one,
  outcomesOf,
  rowLayout,
  THREE,
  three,
} from "../../test/laid-out-row.ts";
import type { RowElement } from "../../test/laid-out-row.ts";
import type { CoverageRow } from "./coverage.ts";
import type { BoxSpec } from "./kit-spec.ts";

const layOut = rowLayout();

/**
 * Timeline's vertical item: a column of auto height beside a content column of auto height, the
 * column holding a fixed lead and a part that grows. `lead` and `body` set the heights, `column`
 * adds classes to the column, `carried` adds a class that wins it no declaration, `leadFromParent`
 * adds what that class's rule puts on the lead, `grower` replaces the growing part's, `rest` fills
 * it, and `sibling` replaces the content column's classes.
 */
function railBeside(
  lead: string,
  body: string,
  {
    rest = [],
    column = "",
    grower = "w-px flex-1",
    carried,
    leadFromParent,
    sibling = "min-w-0 flex-1",
  }: {
    readonly rest?: readonly RowElement[];
    readonly column?: string;
    readonly grower?: string;
    readonly carried?: string;
    readonly leadFromParent?: readonly Written[];
    readonly sibling?: string;
  } = {}
): readonly RowElement[] {
  const leadElement: RowElement = { slot: "lead", classes: `${lead} w-px shrink-0` };
  const children: readonly RowElement[] = [
    leadFromParent === undefined ? leadElement : { ...leadElement, writtenFromParent: leadFromParent },
    rest.length === 0 ? { slot: "rest", classes: grower } : { slot: "rest", classes: grower, children: rest },
  ];
  const columnElement: RowElement = {
    slot: "a",
    classes: `flex w-[20px] shrink-0 flex-col items-center${column === "" ? "" : ` ${column}`}`,
    children,
  };
  return [
    carried === undefined ? columnElement : { ...columnElement, carried },
    { slot: "b", classes: sibling, children: [{ slot: "body", classes: body }] },
  ];
}

/**
 * {@link railBeside}'s row with `space-y-2` on the column, which puts an 8px end margin on the lead
 * through `:where(.space-y-2 > :not(:last-child))`, a rule of the column's class.
 */
function spacedRail(lead: string, body: string, sibling?: string): readonly RowElement[] {
  const spacing = {
    carried: "space-y-2",
    leadFromParent: (["margin-block-start", "margin-block-end"] as const).map((property) => ({
      className: "space-y-2",
      property,
      value: property === "margin-block-end" ? "8px" : "0px",
      selector: ":where(.space-y-2 > :not(:last-child))",
      specificity: [0, 0, 0] as const,
    })),
  };
  return railBeside(lead, body, sibling === undefined ? spacing : { ...spacing, sibling });
}

/** A content column that packs its box at its top, which the row may stretch to its line. */
const BESIDE_COLUMN = "flex min-w-0 flex-1 flex-col";

/** The outcomes of the row's `align-items`, which its `display: flex` carries for the alignment it leaves unset. */
function alignItemsOf(coverage: readonly CoverageRow[]): readonly string[] {
  return coverage
    .filter(({ className, property }) => className === "flex" && property === "align-items")
    .map(({ outcome }) => outcome);
}

/** The outcomes of the `flex` the growing part `rest` sets. */
function growthOf(coverage: readonly CoverageRow[]): readonly string[] {
  return coverage
    .filter(({ part, property }) => part === "rest" && property === "flex")
    .map(({ outcome }) => outcome);
}

/** How the layer the key names sizes across, or undefined where it is no frame or instance. */
function acrossOf(root: BoxSpec, key: string): string | undefined {
  const layer = layerOf(root, key);
  return layer !== undefined && "sizing" in layer ? layer.sizing.horizontal.kind : undefined;
}

describe("a column of auto height in a flex row that hugs its height", () => {
  // Chromium stretches the column to the 80px line its sibling's content sets, so the part that grows
  // takes the 70px below the 10px lead and the rail runs to the row's end. A fill down draws both.
  it("stretches the column to the line, and its growing part to the column's end", async () => {
    const row = await layOut("flex w-[200px] gap-[8px]", railBeside("h-[10px]", "h-[80px]"), {}, [
      "a",
      "lead",
      "rest",
      "b",
    ]);
    expect(row.browser).toEqual([
      [0, 80],
      [0, 10],
      [10, 70],
      [0, 80],
    ]);
    expect(["a", "lead", "rest", "b"].map((key) => downOf(row.root, key))).toEqual([
      "fill",
      "fixed",
      "fill",
      "hug",
    ]);
    expect(row.coverage.filter(({ outcome }) => outcome === "unmapped")).toEqual([]);
    expect(growthOf(row.coverage)).toEqual(["literal"]);
  });

  // The 100px lead makes the column the line's tallest layer, so Chromium sets the line at 100px and
  // stretches the 40px sibling to it. Figma stretches a fill only to the height its other layers set,
  // 40px here, so `align-items` stays unmapped on the row, and every layer keeps the height it has
  // where the row stretches none: the column hugs its lead and the part that grows has no room.
  it("leaves align-items unmapped where the column is taller than its sibling", async () => {
    const row = await layOut("flex w-[200px] gap-[8px]", railBeside("h-[100px]", "h-[40px]"), {}, [
      "a",
      "rest",
      "b",
    ]);
    expect(row.browser).toEqual([
      [0, 100],
      [100, 0],
      [0, 100],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(["a", "rest", "b"].map((key) => downOf(row.root, key))).toEqual(["hug", "hug", "hug"]);
    expect(growthOf(row.coverage)).toEqual(["dropped"]);
  });

  // The part that grows holds a 60px box. Its `0%` basis resolves against no definite height, so it
  // takes its content's 60px, and the column is 70px (CSS Flexbox 1 §9.2 step 3). That makes the
  // column the line's tallest layer, so it keeps its height and sets the 70px line, and Chromium
  // stretches the sibling column, which packs its 40px box at its top, to that line, which a fill
  // draws. A build that left the 60px box out of the column's height would set the line at 40px.
  it("counts what the growing part holds in the column's own height", async () => {
    const [column] = railBeside("h-[10px]", "h-[40px]", { rest: [{ slot: "inside", classes: "h-[60px]" }] });
    if (column === undefined) {
      throw new Error("the rail has no column");
    }
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      [
        column,
        { slot: "b", classes: "flex w-[20px] flex-col", children: [{ slot: "body", classes: "h-[40px]" }] },
      ],
      {},
      ["a", "rest", "b"]
    );
    expect(row.browser).toEqual([
      [0, 70],
      [10, 60],
      [0, 70],
    ]);
    expect(["a", "rest", "b"].map((key) => downOf(row.root, key))).toEqual(["hug", "hug", "fill"]);
    expect(row.coverage.filter(({ outcome }) => outcome === "unmapped")).toEqual([]);
    expect(growthOf(row.coverage)).toEqual(["dropped"]);
  });

  // The part that grows is a row holding a part of auto height, which Chromium stretches down the 70px
  // the growing part takes. A column filled before the row's line settles draws that part 0px tall,
  // so the column keeps its height and `align-items` stays unmapped.
  it("leaves align-items unmapped where the growing part holds a part that reads its height", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      railBeside("h-[10px]", "h-[80px]", {
        grower: "flex w-px flex-1",
        rest: [{ slot: "inside", classes: "w-px" }],
      }),
      {},
      ["a", "rest", "inside"]
    );
    expect(row.browser).toEqual([
      [0, 80],
      [10, 70],
      [10, 70],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(downOf(row.root, "a")).toBe("hug");
  });

  // `flex-[2]` grows the part from a zero basis as `flex-1` does, so Chromium gives it the 70px below
  // the lead. The kit fills only a part of `flex: 1` down a column, so the column keeps its height and
  // `align-items` stays unmapped.
  it("leaves align-items unmapped where the part grows by another factor than 1", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      railBeside("h-[10px]", "h-[80px]", { grower: "w-px flex-[2]" }),
      {},
      ["a", "rest"]
    );
    expect(row.browser).toEqual([
      [0, 80],
      [10, 70],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(["a", "rest"].map((key) => downOf(row.root, key))).toEqual(["hug", "hug"]);
  });

  // Chromium stretches the column less its margins, 5px down and 65px tall in the 80px line, which a
  // fill from the row's top does not draw, so the column keeps its height and `align-items` stays
  // unmapped.
  it("leaves align-items unmapped where the column sets margins down the row", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      railBeside("h-[10px]", "h-[80px]", { column: "mt-[5px] mb-[10px]" }),
      {},
      ["a", "rest"]
    );
    expect(row.browser).toEqual([
      [5, 65],
      [15, 55],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(downOf(row.root, "a")).toBe("hug");
  });

  // Chromium sets the growing part 5px below the lead and 5px short of the column's end, 60px tall.
  it("leaves align-items unmapped where the growing part sets margins down the column", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      railBeside("h-[10px]", "h-[80px]", { grower: "w-px flex-1 my-[5px]" }),
      {},
      ["a", "rest"]
    );
    expect(row.browser).toEqual([
      [0, 80],
      [15, 60],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(downOf(row.root, "a")).toBe("hug");
  });

  // A start margin puts a frame around the column for its margins, so the column cannot fill down with
  // its growing part. Chromium still stretches it to the 80px line, so `align-items` stays unmapped,
  // and the growing part keeps its own height in a column that hugs its layers.
  it("leaves align-items unmapped where a frame around the column carries its margins", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      railBeside("h-[10px]", "h-[80px]", { column: "ml-[4px]" }),
      {},
      ["a", "rest"]
    );
    expect(row.browser).toEqual([
      [0, 80],
      [10, 70],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(growthOf(row.coverage)).toEqual(["dropped"]);
    expect(downOf(row.root, "rest")).toBe("hug");
  });

  // `flex: 1 1 0px` grows the part from a zero basis as `flex-1` does, so Chromium gives it the 70px
  // below the lead. The kit reads only a `flex` of `1` as a fill, so the column keeps its height and
  // `align-items` stays unmapped, as does the part's `flex`.
  it("leaves align-items unmapped where the growing part spells its flex in full", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      railBeside("h-[10px]", "h-[80px]", { grower: "w-px flex-[1_1_0px]" }),
      {},
      ["a", "lead", "rest"]
    );
    expect(row.browser).toEqual([
      [0, 80],
      [0, 10],
      [10, 70],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(["a", "rest"].map((key) => downOf(row.root, key))).toEqual(["hug", "hug"]);
    expect(growthOf(row.coverage)).toEqual(["unmapped"]);
  });

  // `grow-0` after `flex-1` sets the part's `flex-grow` to 0, so Chromium leaves it 0px tall below the
  // lead. The build reads `flex` and its longhands together and reads no factors where they disagree,
  // so it finds no part that grows, and the column keeps its height with `align-items` unmapped.
  it("leaves align-items unmapped where a longhand beside flex-1 may stop the growth", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      railBeside("h-[10px]", "h-[80px]", { grower: "w-px flex-1 grow-0" }),
      {},
      ["a", "lead", "rest"]
    );
    expect(row.browser).toEqual([
      [0, 80],
      [0, 10],
      [10, 0],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(["a", "lead", "rest"].map((key) => downOf(row.root, key))).toEqual(["hug", "fixed", "hug"]);
    expect(growthOf(row.coverage)).toEqual(["dropped"]);
  });

  // The lead's `grow` makes it a second part that grows, so the two share the 70px the column leaves
  // (CSS Flexbox 1 §9.7 step 4): the lead grows from its 10px basis to 45px and the part from 0 to 35px.
  // One fill does not draw that share, so the column keeps its height and `align-items` stays unmapped.
  it("leaves align-items unmapped where a second part grows down the column", async () => {
    const row = await layOut("flex w-[200px] gap-[8px]", railBeside("h-[10px] grow", "h-[80px]"), {}, [
      "a",
      "lead",
      "rest",
    ]);
    expect(row.browser).toEqual([
      [0, 80],
      [0, 45],
      [45, 35],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(["a", "lead", "rest"].map((key) => downOf(row.root, key))).toEqual(["hug", "fixed", "hug"]);
    expect(growthOf(row.coverage)).toEqual(["dropped"]);
  });

  // A start margin across the column puts a frame around the growing part for its margins. Chromium
  // grows the part to the column's end, 70px, and a fill of the frame would leave the part inside it
  // hugging, so the column keeps its height and `align-items` stays unmapped.
  it("leaves align-items unmapped where the growing part sets a margin across the column", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      railBeside("h-[10px]", "h-[80px]", { grower: "w-px flex-1 ml-[2px]" }),
      {},
      ["a", "lead", "rest"]
    );
    expect(row.browser).toEqual([
      [0, 80],
      [0, 10],
      [10, 70],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(["a", "rest"].map((key) => downOf(row.root, key))).toEqual(["hug", "hug"]);
    expect(growthOf(row.coverage)).toEqual(["dropped"]);
  });

  // The part grows from 0 to its 30px maximum, so Chromium sets it below the lead, 10px down, and
  // leaves the 40px below it empty (CSS Flexbox 1 §9.7 step 4). A fill down to the column's end draws
  // it 70px tall, so the column keeps its height and `align-items` stays unmapped.
  it("leaves align-items unmapped where a maximum stops the growing part short of the column's end", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      railBeside("h-[10px]", "h-[80px]", { grower: "w-px flex-1 max-h-[30px]" }),
      {},
      ["a", "lead", "rest"]
    );
    expect(row.browser).toEqual([
      [0, 80],
      [0, 10],
      [10, 30],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(["a", "rest"].map((key) => downOf(row.root, key))).toEqual(["hug", "hug"]);
    expect(growthOf(row.coverage)).toEqual(["dropped"]);
  });

  // A basis sizes the lead in place of its 10px height: `flex: 0 0 20px` makes it 20px tall, and a
  // 50px basis, which `shrink-0` keeps, 50px, so the growing part takes what is left below it. The
  // build draws the lead at its height, so the column keeps its height and `align-items` stays
  // unmapped. Beside a lead that sets `flex`, the growing part's `flex` stays unread, since two parts
  // set one.
  it.each([
    { lead: "h-[10px] flex-[0_0_20px]", drawn: 20, growth: "unmapped" },
    { lead: "h-[10px] basis-[50px]", drawn: 50, growth: "dropped" },
  ])(
    "leaves align-items unmapped where a sibling of the growing part sets a basis: $lead",
    async ({ lead, drawn, growth }) => {
      const row = await layOut("flex w-[200px] gap-[8px]", railBeside(lead, "h-[80px]"), {}, [
        "a",
        "lead",
        "rest",
      ]);
      expect(row.browser).toEqual([
        [0, 80],
        [0, drawn],
        [drawn, 80 - drawn],
      ]);
      expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
      expect(["a", "rest"].map((key) => downOf(row.root, key))).toEqual(["hug", "hug"]);
      expect(growthOf(row.coverage)).toEqual([growth]);
    }
  );

  // An icon above the lead grows from its 10px height as the part does from 0, so the two share the
  // 60px the column leaves (CSS Flexbox 1 §9.7 step 4): the icon grows to 40px and the part to 30px.
  it("leaves align-items unmapped where an icon of the column grows", async () => {
    const [column, body] = railBeside("h-[10px]", "h-[80px]");
    if (column === undefined || body === undefined) {
      throw new Error("the rail has no column");
    }
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      [{ ...column, icons: ["size-[10px] grow text-[#000000]"] }, body],
      {},
      ["a", iconKey("a", 0), "lead", "rest"]
    );
    expect(row.browser).toEqual([
      [0, 80],
      [0, 40],
      [40, 10],
      [50, 30],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(["a", "rest"].map((key) => downOf(row.root, key))).toEqual(["hug", "hug"]);
    expect(growthOf(row.coverage)).toEqual(["dropped"]);
  });

  // The column's 20px `row-gap` sets the growing part 20px below the lead, so Chromium draws it from
  // 30px down to the column's end.
  it("leaves align-items unmapped where the column sets a row gap", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      railBeside("h-[10px]", "h-[80px]", { column: "gap-y-[20px]" }),
      {},
      ["a", "lead", "rest"]
    );
    expect(row.browser).toEqual([
      [0, 80],
      [0, 10],
      [30, 50],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(["a", "rest"].map((key) => downOf(row.root, key))).toEqual(["hug", "hug"]);
    expect(growthOf(row.coverage)).toEqual(["dropped"]);
  });

  // `space-y-2` on the column puts an 8px end margin on every child but the last, through
  // `:where(.space-y-2 > :not(:last-child))`, so Chromium sets the growing part 18px down, below the
  // 10px lead and its margin, 62px tall.
  it("leaves align-items unmapped where space-y spaces the column's parts", async () => {
    const row = await layOut("flex w-[200px] gap-[8px]", spacedRail("h-[10px]", "h-[80px]"), {}, [
      "a",
      "lead",
      "rest",
    ]);
    expect(row.browser).toEqual([
      [0, 80],
      [0, 10],
      [18, 62],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(["a", "rest"].map((key) => downOf(row.root, key))).toEqual(["hug", "hug"]);
    expect(growthOf(row.coverage)).toEqual(["dropped"]);
  });

  // The lead's end margin moves the growing part by its length: -4px pulls it up to 6px down, and 10%
  // of the column's 20px width pushes it to 12px. No padding draws either margin, so a fill down
  // would start the growing part right below the lead.
  it.each([
    { lead: "h-[10px] -mb-[4px]", rest: [6, 74] },
    { lead: "h-[10px] mb-[10%]", rest: [12, 68] },
  ])("leaves align-items unmapped where the lead sets $lead", async ({ lead, rest }) => {
    const row = await layOut("flex w-[200px] gap-[8px]", railBeside(lead, "h-[80px]"), {}, [
      "a",
      "lead",
      "rest",
    ]);
    expect(row.browser).toEqual([[0, 80], [0, 10], rest]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(["a", "rest"].map((key) => downOf(row.root, key))).toEqual(["hug", "hug"]);
    expect(growthOf(row.coverage)).toEqual(["dropped"]);
  });

  // The 80px lead makes the column the line's tallest layer, and `space-y-2` puts its 8px end margin
  // below the lead, so Chromium sets the line at 88px and stretches the sibling column, which packs
  // its 20px box at its top, to it. The column's frame leaves that margin out and hugs its layers at
  // 80px, so a sibling that filled the line would draw 8px short.
  it("leaves align-items unmapped where space-y spaces the column that sets the line", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      spacedRail("h-[80px]", "h-[20px]", BESIDE_COLUMN),
      {},
      ["a", "b"]
    );
    expect(row.browser).toEqual([
      [0, 88],
      [0, 88],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(["a", "b"].map((key) => downOf(row.root, key))).toEqual(["hug", "hug"]);
  });

  // The lead's end margin sets the column's height apart from its layers': -4px takes it to 76px and
  // 10% of its 20px width to 82px, and Chromium stretches the 20px sibling to that line. No padding
  // draws either margin, so the column's frame hugs its layers at 80px, and a sibling column that filled
  // the line would draw at that height.
  it.each([
    { lead: "h-[80px] -mb-1", line: 76 },
    { lead: "h-[80px] mb-[10%]", line: 82 },
  ])(
    "leaves align-items unmapped where the lead of the column that sets the line sets $lead",
    async ({ lead, line }) => {
      const row = await layOut(
        "flex w-[200px] gap-[8px]",
        railBeside(lead, "h-[20px]", { sibling: BESIDE_COLUMN }),
        {},
        ["a", "b"]
      );
      expect(row.browser).toEqual([
        [0, line],
        [0, line],
      ]);
      expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
      expect(["a", "b"].map((key) => downOf(row.root, key))).toEqual(["hug", "hug"]);
    }
  );

  // The lead's `mb-2` sets the growing part 8px below it, so Chromium draws it from 18px down, 62px
  // tall. The margin draws as 8px of padding on a frame around the lead, so a fill down from there
  // starts the growing part 18px down too.
  it("stretches the column where the lead sets a margin down it", async () => {
    const row = await layOut("flex w-[200px] gap-[8px]", railBeside("h-[10px] mb-2", "h-[80px]"), {}, [
      "a",
      "lead",
      "rest",
    ]);
    expect(row.browser).toEqual([
      [0, 80],
      [0, 10],
      [18, 62],
    ]);
    expect(["a", "lead", "rest"].map((key) => downOf(row.root, key))).toEqual(["fill", "hug", "fill"]);
    expect(row.coverage.filter(({ outcome }) => outcome === "unmapped")).toEqual([]);
    expect(growthOf(row.coverage)).toEqual(["literal"]);
  });

  // The growing part spreads its two 10px icons apart with `justify-between`, so Chromium sets the
  // second at its end, 70px down the row, once the part grows to 70px.
  it("leaves align-items unmapped where the growing part holds icons", async () => {
    const [column, body] = railBeside("h-[10px]", "h-[80px]", {
      grower: "flex w-[10px] flex-1 flex-col justify-between",
    });
    if (column === undefined || body === undefined) {
      throw new Error("the rail has no column");
    }
    const [lead, rest] = column.children ?? [];
    if (lead === undefined || rest === undefined) {
      throw new Error("the column has no growing part");
    }
    const icons = ["size-[10px] text-[#000000]", "size-[10px] text-[#000000]"];
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      [{ ...column, children: [lead, { ...rest, icons }] }, body],
      {},
      ["a", "rest", iconKey("rest", 0), iconKey("rest", 1)]
    );
    expect(row.browser).toEqual([
      [0, 80],
      [10, 70],
      [10, 10],
      [70, 10],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(["a", "rest"].map((key) => downOf(row.root, key))).toEqual(["hug", "hug"]);
    expect(growthOf(row.coverage)).toEqual(["dropped"]);
  });
});

/** Two parts, `a` and `b`, of the given classes, `a` holding a part `inside` where it names one. */
function pair(a: string, b: string, inside?: string): readonly RowElement[] {
  return [
    inside === undefined
      ? { slot: "a", classes: a }
      : { slot: "a", classes: a, children: [{ slot: "inside", classes: inside }] },
    { slot: "b", classes: b },
  ];
}

/**
 * A rail column whose `aspect-[1/5]` ratio gives its 20px width a height of 100px, as the capture
 * measured, beside a part `b` of the given classes, holding a part `inside` where it names one.
 */
function ratioBeside(b: string, inside?: string): readonly RowElement[] {
  const [column] = railBeside("h-[10px]", "h-[40px]", { column: "aspect-[1/5]" });
  if (column === undefined) {
    throw new Error("the rail has no column");
  }
  return [
    { ...column, measured: { ratio: { sets: "height", width: 20, height: 100 } } },
    inside === undefined
      ? { slot: "b", classes: b }
      : { slot: "b", classes: b, children: [{ slot: "inside", classes: inside }] },
  ];
}

describe("a part of auto height in a flex row that hugs its height", () => {
  // In a row that hugs its height, Chromium stretches the empty part of auto height to the 80px line
  // its 80px sibling sets, which a fill draws, and sets the 20px part at the line's start.
  it("stretches a part of auto height to the line of a row that hugs its height", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      three("w-[20px]", "w-[20px] h-[80px]", "size-[20px]"),
      {},
      THREE
    );
    expect(row.browser).toEqual([
      [0, 80],
      [0, 80],
      [0, 20],
    ]);
    expect(row.root.counterAlign).toBe("MIN");
    expect(THREE.map((key) => downOf(row.root, key))).toEqual(["fill", "fixed", "fixed"]);
  });

  // The part packs its 10px box at its top, so stretched to the 80px line it still holds the box at its
  // top, and a fill down draws it there.
  it("stretches a column that packs its layers at its top", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      pair("flex w-[20px] flex-col", "w-[20px] h-[80px]", "h-[10px]"),
      {},
      ["a", "inside", "b"]
    );
    expect(row.browser).toEqual([
      [0, 80],
      [0, 10],
      [0, 80],
    ]);
    expect(["a", "inside", "b"].map((key) => downOf(row.root, key))).toEqual(["fill", "fixed", "fixed"]);
    expect(row.coverage.filter(({ outcome }) => outcome === "unmapped")).toEqual([]);
  });

  // The part centers its 10px box down its height, so stretched to the 80px line it holds the box 35px
  // down. The build fills only a column that packs its layers at its top, so the part keeps its height
  // and `align-items` stays unmapped.
  it("leaves align-items unmapped where a column centers its layers down its height", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      pair("flex w-[20px] flex-col justify-center", "w-[20px] h-[80px]", "h-[10px]"),
      {},
      ["a", "inside", "b"]
    );
    expect(row.browser).toEqual([
      [0, 80],
      [35, 10],
      [0, 80],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(downOf(row.root, "a")).toBe("hug");
  });

  // A part that stretches itself, in either spelling, beside no layer that keeps its height takes the
  // line as a part that defers to a row that stretches does, so the row first picks the layer whose
  // height sets the line. The 80px column that stretches itself sets the line, and the empty part fills
  // to it. A lone part that holds a 20px box is the line itself. Beside the 80px part, a part that
  // centers its 10px box fills to the line that part sets. Beside the 20px square, which the row's
  // `items-center` sets 20px down, a part that holds a 60px box would fill to 20px, so it keeps the
  // 60px it holds, which is the line, and its stretch stays unmapped. A part that holds a box of 10px
  // in one Density mode and 50px in the other, beside a part that pads the same box to 20px and 60px,
  // fills to that part's height in each mode, and so does an empty part the row stretches whose
  // top padding is that box's height. In the `items-stretch` row beside the 80px part and an
  // empty part whose 80px least height the row may not stretch, the part holding a 10px box still
  // fills to the 80px line those two parts set at their own heights.
  it.each([
    [
      "a column that self-stretch stretches holds the 80px box",
      "flex w-[200px] gap-[8px]",
      pair("flex w-[20px] flex-col self-stretch", "w-[20px]", "h-[80px]"),
      "self-stretch",
      "align-self",
      undefined,
      [
        [
          [0, 80],
          [0, 80],
        ],
      ],
      ["hug", "fill"],
      "literal",
    ],
    ...(["place-self-stretch", "[align-self:normal]"] as const).map(
      (spelling) =>
        [
          `a lone part that ${spelling} stretches holds a 20px box`,
          "flex w-[200px] items-center",
          [
            {
              slot: "a",
              classes: `w-[20px] ${spelling}`,
              children: [{ slot: "inside", classes: "size-[20px]" }],
            },
          ],
          spelling,
          spelling === "place-self-stretch" ? "place-self" : "align-self",
          undefined,
          [[[0, 20]]],
          ["hug"],
          "literal",
        ] as const
    ),
    [
      "a part that self-stretch stretches holds a 60px box beside a 20px square",
      "flex w-[200px] gap-[8px] items-center",
      pair("w-[20px] self-stretch", "size-[20px]", "h-[60px]"),
      "self-stretch",
      "align-self",
      undefined,
      [
        [
          [0, 60],
          [20, 20],
        ],
      ],
      ["hug", "fixed"],
      "unmapped",
    ],
    [
      "a row that self-stretch stretches centers a 10px box beside an 80px part",
      "flex w-[200px] gap-[8px]",
      pair("flex items-center self-stretch bg-[#000000]", "w-[20px] h-[80px]", "size-[10px]"),
      "self-stretch",
      "align-self",
      undefined,
      [
        [
          [0, 80],
          [0, 80],
        ],
      ],
      ["fill", "fixed"],
      "literal",
    ],
    [
      "a part that self-stretch stretches centers a 10px box beside a part an 80px box sets in an items-stretch row",
      "flex w-[200px] gap-[8px] items-stretch",
      [
        {
          slot: "a",
          classes: "flex items-center self-stretch bg-[#000000]",
          children: [{ slot: "inside", classes: "size-[10px]" }],
        },
        { slot: "b", classes: "w-[20px]", children: [{ slot: "tall", classes: "h-[80px]" }] },
      ],
      "self-stretch",
      "align-self",
      undefined,
      [
        [
          [0, 80],
          [0, 80],
        ],
      ],
      ["fill", "hug"],
      "literal",
    ],
    [
      "a part that self-stretch stretches holds a box shorter in each Density mode than the part beside it",
      "flex w-[200px] gap-[8px] items-center",
      [
        {
          slot: "a",
          classes: "w-[20px] self-stretch bg-[#000000]",
          children: [{ slot: "inside", classes: "w-[10px] h-(--tall)" }],
        },
        {
          slot: "b",
          classes: "w-[20px] py-[5px]",
          children: [{ slot: "tall", classes: "w-[10px] h-(--tall)" }],
        },
      ],
      "self-stretch",
      "align-self",
      { name: "tall", values: [10, 50] },
      [
        [
          [0, 20],
          [0, 20],
        ],
        [
          [0, 60],
          [0, 60],
        ],
      ],
      ["fill", "hug"],
      "literal",
    ],
    [
      "a part that self-stretch stretches holds a 10px box beside an 80px part and an empty part of an 80px least height in an items-stretch row",
      "flex w-[200px] gap-[8px] items-stretch",
      [
        {
          slot: "a",
          classes: "flex items-center self-stretch bg-[#000000]",
          children: [{ slot: "inside", classes: "size-[10px]" }],
        },
        { slot: "b", classes: "w-[20px] h-[80px]" },
        { slot: "c", classes: "w-[20px] min-h-[80px]" },
      ],
      "self-stretch",
      "align-self",
      undefined,
      [
        [
          [0, 80],
          [0, 80],
          [0, 80],
        ],
      ],
      ["fill", "fixed", "hug"],
      "literal",
    ],
    [
      "a row that items-stretch stretches pads an empty part shorter in each Density mode than the part beside it",
      "flex w-[200px] gap-[8px] items-stretch",
      [
        { slot: "a", classes: "w-[20px] pt-(--tall)" },
        {
          slot: "b",
          classes: "w-[20px] py-[5px]",
          children: [{ slot: "tall", classes: "w-[10px] h-(--tall)" }],
        },
      ],
      "items-stretch",
      "align-items",
      { name: "tall", values: [10, 50] },
      [
        [
          [0, 20],
          [0, 20],
        ],
        [
          [0, 60],
          [0, 60],
        ],
      ],
      ["fill", "hug"],
      "literal",
    ],
  ] as const)(
    "takes the line's height from the layer that sets it where %s",
    async (_, rowClasses, parts, spelling, property, density, browser, downs, outcome) => {
      const keys = parts.map(({ slot }) => slot);
      const row = await layOut(rowClasses, parts, {}, keys, undefined, density);
      expect(row.browserInModes).toEqual(browser);
      expect(keys.map((key) => downOf(row.root, key))).toEqual(downs);
      expect(kitCheckOf(row)).toBe("accepted");
      expect(outcomesOf(row.coverage, spelling, property)).toEqual([outcome]);
    }
  );

  // The `items-center` row's 60px part sets itself at the line's start, and the part beside it
  // stretches itself to the 60px line, its `h-full` box with it, since a stretched item's height is
  // definite (CSS Flexbox 1 §9.8). The part fills to the 60px part's height and the box fills the part.
  it("fills a part that stretches itself beside a part that sets its own start, and its h-full box", async () => {
    const row = await layOut(
      "flex w-[200px] items-center",
      [
        { slot: "s", classes: "w-[20px] h-[60px] self-start" },
        {
          slot: "a",
          classes: "flex items-center self-stretch",
          children: [
            {
              slot: "inside",
              classes: "h-full",
              children: [{ slot: "content", classes: "size-[10px] bg-[#000000]" }],
            },
          ],
        },
      ],
      {},
      ["s", "a", "inside", "content"]
    );
    expect(row.browser).toEqual([
      [0, 60],
      [0, 60],
      [0, 60],
      [0, 10],
    ]);
    expect(["a", "inside"].map((key) => downOf(row.root, key))).toEqual(["fill", "fill"]);
    expect(kitCheckOf(row)).toBe("accepted");
    expect(outcomesOf(row.coverage, "self-stretch", "align-self")).toEqual(["literal"]);
    // The row's `center` places neither part: the 60px part sets its own start and the other fills the
    // line. The row draws the start, and its `center` stays unmapped.
    expect(row.root.counterAlign).toBe("MIN");
    expect(
      row.coverage
        .filter(({ part, className }) => part === "chip" && className === "items-center")
        .map(({ outcome }) => outcome)
    ).toEqual(["unmapped"]);
  });

  // The lone part's own `self-stretch` takes it to the line its 20px box and 2px margins set, which
  // no other layer sets for a fill to stretch to, so the part keeps its own height, which is that
  // line, and the frame around it carries the margins. A fill alone in the row would be refused by
  // the kit check.
  it("keeps the height of a lone part that stretches itself and sets margins down the row", async () => {
    const row = await layOut(
      "flex w-[200px] items-center",
      [
        {
          slot: "a",
          classes: "w-[20px] my-[2px] self-stretch",
          children: [{ slot: "inside", classes: "size-[20px]" }],
        },
      ],
      {},
      ["a"]
    );
    expect(row.browser).toEqual([[2, 20]]);
    expect(downOf(row.root, "a")).not.toBe("fill");
    expect(kitCheckOf(row)).toBe("accepted");
    expect(outcomesOf(row.coverage, "self-stretch", "align-self")).toEqual(["literal"]);
  });

  // In a reversed row, which settles no line, the lone part's fill would draw alone, which the kit
  // check refuses. Beside the 20px part that sets its own start, the part's fill would draw at those
  // 20px, where Chromium stretches it to the 60px box it holds, so the line refuses the fill. Beside
  // the 40px part, the box the part holds is 20px in one Density mode and 60px in the other, where
  // Chromium grows the line to 60px, past the 40px a fill would draw. In the row whose `max-height`
  // sets the line at 30px, Chromium stretches the part holding a 40px box to 30px, past the 20px part
  // a fill would follow. In the `items-stretch` row, whose least height on the empty part the row may
  // not stretch, the part holding a 100px box sets the line itself, past the 80px a fill would follow.
  // The part keeps its own height and its stretch stays unmapped.
  it.each([
    [
      "flex flex-row-reverse w-[200px] items-center",
      [
        {
          slot: "a",
          classes: "w-[20px] place-self-stretch",
          children: [{ slot: "inside", classes: "size-[20px]" }],
        },
      ],
      "a",
      undefined,
      [[[0, 20]]],
    ],
    [
      "flex w-[200px] gap-[8px] items-center",
      [
        { slot: "b", classes: "size-[20px] self-start" },
        {
          slot: "a",
          classes: "w-[20px] place-self-stretch",
          children: [{ slot: "inside", classes: "h-[60px]" }],
        },
      ],
      "a",
      undefined,
      [
        [
          [0, 20],
          [0, 60],
        ],
      ],
    ],
    [
      "flex w-[200px] gap-[4px] items-center",
      [
        { slot: "b", classes: "w-[20px] h-[40px]" },
        {
          slot: "a",
          classes: "w-[20px] place-self-stretch",
          children: [{ slot: "inside", classes: "w-[10px] h-(--tall)" }],
        },
      ],
      "a",
      { name: "tall", values: [20, 60] },
      [
        [
          [0, 40],
          [0, 40],
        ],
        [
          [10, 40],
          [0, 60],
        ],
      ],
    ],
    [
      "flex w-[200px] max-h-[30px] gap-[8px] items-center",
      [
        { slot: "b", classes: "size-[20px]" },
        {
          slot: "a",
          classes: "w-[20px] place-self-stretch",
          children: [{ slot: "inside", classes: "h-[40px]" }],
        },
      ],
      "a",
      undefined,
      [
        [
          [5, 20],
          [0, 30],
        ],
      ],
    ],
    [
      "flex w-[200px] gap-[8px] items-stretch",
      [
        {
          slot: "a",
          classes: "w-[20px] place-self-stretch",
          children: [{ slot: "inside", classes: "h-[100px]" }],
        },
        { slot: "b", classes: "w-[20px] h-[80px]" },
        { slot: "c", classes: "w-[20px] min-h-[80px]" },
      ],
      "a",
      undefined,
      [
        [
          [0, 100],
          [0, 80],
          [0, 100],
        ],
      ],
    ],
  ] as const)(
    "keeps the height of a part that stretches itself in %s",
    async (rowClasses, parts, key, density, browser) => {
      const row = await layOut(
        rowClasses,
        parts,
        {},
        parts.map(({ slot }) => slot),
        undefined,
        density
      );
      expect(row.browserInModes).toEqual(browser);
      expect(downOf(row.root, key)).toBe("hug");
      expect(kitCheckOf(row)).toBe("accepted");
      expect(outcomesOf(row.coverage, "place-self-stretch", "place-self")).toEqual(["unmapped"]);
    }
  );

  // The empty part stretches itself to the 30px line the instance part sets. Figma's fill follows the
  // instance's height, so the part fills down.
  it("fills a part that stretches itself to the line an instance sets", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      [
        { slot: "a", classes: "w-[1px] self-stretch" },
        { slot: "b", classes: "w-[20px] h-[30px]", instance: true },
      ],
      {},
      ["a", "b"]
    );
    expect(row.browser).toEqual([
      [0, 30],
      [0, 30],
    ]);
    expect(downOf(row.root, "a")).toBe("fill");
    expect(outcomesOf(row.coverage, "self-stretch", "align-self")).toEqual(["literal"]);
  });

  // The first part's `me-auto` spaces the two parts to the row's ends, which SPACE_BETWEEN draws
  // without grouping them in frames, so the empty part fills to the 80px line its sibling sets.
  it("stretches a part beside an auto margin the row draws without frames", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      pair("w-[20px] h-[80px] me-auto", "w-[20px]"),
      FREE,
      ["a", "b"]
    );
    expect(row.boxes).toEqual([
      [0, 0, 20, 80],
      [180, 0, 20, 80],
    ]);
    expect(["a", "b"].map((key) => downOf(row.root, key))).toEqual(["fixed", "fill"]);
    expect(row.root.primaryAlign).toBe("SPACE_BETWEEN");
    expect(kitCheckOf(row)).toBe("accepted");
  });

  // `place-items-center` sets `align-items: center` (CSS Box Alignment 3 §5.3), so Chromium keeps the
  // empty part at its 0px height in the middle of the line.
  it("keeps a part's height under place-items-center", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px] place-items-center",
      pair("w-[20px]", "w-[20px] h-[80px]"),
      {},
      ["a", "b"]
    );
    expect(row.browser).toEqual([
      [40, 0],
      [0, 80],
    ]);
    expect(downOf(row.root, "a")).not.toBe("fill");
  });

  // `block-size` is the part's `height` on a horizontal page (CSS Logical Properties 1 §4.2), so
  // Chromium keeps the part 20px tall at the line's start.
  it("keeps a part's height where block-size sets it", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      pair("w-[20px] [block-size:20px]", "w-[20px] h-[80px]"),
      {},
      ["a", "b"]
    );
    expect(row.browser).toEqual([
      [0, 20],
      [0, 80],
    ]);
    expect(downOf(row.root, "a")).not.toBe("fill");
  });

  // `place-self-center` sets the part's `align-self: center` the same way.
  it("keeps a part's height under place-self-center", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      pair("w-[20px] place-self-center", "w-[20px] h-[80px]"),
      {},
      ["a", "b"]
    );
    expect(row.browser).toEqual([
      [40, 0],
      [0, 80],
    ]);
    expect(downOf(row.root, "a")).not.toBe("fill");
  });

  // Chromium stretches the column to the 80px line, and its `h-full` box with it, since a stretched
  // item's height is definite (CSS Flexbox 1 §9.8). The column mapped at its own height gives the box
  // none, so it keeps its height and `align-items` stays unmapped.
  it("leaves align-items unmapped where a part inside reads the stretched height", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      pair("flex w-[20px] flex-col", "w-[20px] h-[80px]", "w-[10px] h-full"),
      {},
      ["a", "inside"]
    );
    expect(row.browser).toEqual([
      [0, 80],
      [0, 80],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(downOf(row.root, "a")).toBe("hug");
  });

  // The column's ratio gives its 20px width a height of 100px (CSS Sizing 4 §5.1), as the capture
  // measured, which its fixed height draws, and its growing part takes the 90px below the lead. A ratio
  // gives way to a stretch, as the next case shows, so the build lets no part with one set the line,
  // and the column beside it keeps its height with `align-items` unmapped.
  it("leaves align-items unmapped where a ratio gives the tallest column its height", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      ratioBeside("flex w-[20px] flex-col", "h-[40px]"),
      {},
      ["a", "rest", "b"]
    );
    expect(row.browser).toEqual([
      [0, 100],
      [10, 90],
      [0, 100],
    ]);
    expect(["a", "rest", "b"].map((key) => downOf(row.root, key))).toEqual(["fixed", "fill", "hug"]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(growthOf(row.coverage)).toEqual(["literal"]);
  });

  // Beside a 140px sibling Chromium stretches the column past its ratio to the 140px line, and its
  // growing part to 130px. The column keeps the 100px its ratio gives it, its part filling that, and
  // `align-items` stays unmapped.
  it("leaves align-items unmapped where a taller sibling stretches a column past its ratio", async () => {
    const row = await layOut("flex w-[200px] gap-[8px]", ratioBeside("w-[20px] h-[140px]"), {}, [
      "a",
      "rest",
      "b",
    ]);
    expect(row.browser).toEqual([
      [0, 140],
      [10, 130],
      [0, 140],
    ]);
    expect(["a", "rest", "b"].map((key) => downOf(row.root, key))).toEqual(["fixed", "fill", "fixed"]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(growthOf(row.coverage)).toEqual(["literal"]);
  });

  // The column's 10px box holds an absolute box half as tall as the column, its containing block, which
  // is 40px once Chromium stretches the column to the 80px line. The column mapped at its own height
  // gives the box none of that, so the column keeps its height and `align-items` stays unmapped.
  it("leaves align-items unmapped where an absolute box below a part reads its height", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      [
        {
          slot: "a",
          classes: "relative flex w-[20px] flex-col",
          children: [
            {
              slot: "inside",
              classes: "w-[10px] h-[10px]",
              children: [{ slot: "deep", classes: "absolute top-0 left-0 w-[4px] h-1/2" }],
            },
          ],
        },
        { slot: "b", classes: "w-[20px] h-[80px]" },
      ],
      {},
      ["a", "inside", "deep"]
    );
    expect(row.browser).toEqual([
      [0, 80],
      [0, 10],
      [0, 40],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(downOf(row.root, "a")).toBe("hug");
  });

  // The column's row holds an `h-full` box. Chromium leaves it 0px tall, since the row's height is its
  // content's, but the build does not follow a percentage height through the layers between, so the
  // column keeps its height and `align-items` stays unmapped.
  it("leaves align-items unmapped where a box deeper below a part sets a percentage height", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      [
        {
          slot: "a",
          classes: "flex w-[20px] flex-col",
          children: [
            {
              slot: "inside",
              classes: "flex w-[10px]",
              children: [{ slot: "deep", classes: "w-[4px] h-full" }],
            },
          ],
        },
        { slot: "b", classes: "w-[20px] h-[80px]" },
      ],
      {},
      ["a", "inside", "deep"]
    );
    expect(row.browser).toEqual([
      [0, 80],
      [0, 0],
      [0, 0],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(downOf(row.root, "a")).toBe("hug");
  });

  // The row's 80px least height sets its line above the 40px column, so Chromium stretches the column
  // to 80px, which the 20px sibling cannot set in Figma, so `align-items` stays unmapped.
  it("leaves align-items unmapped where the row's least height sets the line", async () => {
    const row = await layOut(
      "flex w-[200px] min-h-[80px] gap-[8px]",
      pair("flex w-[20px] flex-col", "size-[20px]", "h-[40px]"),
      {},
      ["a", "b"]
    );
    expect(row.browser).toEqual([
      [0, 80],
      [0, 20],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(downOf(row.root, "a")).not.toBe("fill");
  });

  // The column packs its 10px box at its end, so stretched to the 80px line it holds the box 70px down.
  // The build fills only a column that packs its layers at its top, so the part keeps its height and
  // `align-items` stays unmapped.
  it("leaves align-items unmapped where a column packs its layers at its end", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      pair("flex w-[20px] flex-col justify-end", "w-[20px] h-[80px]", "h-[10px]"),
      {},
      ["a", "inside", "b"]
    );
    expect(row.browser).toEqual([
      [0, 80],
      [70, 10],
      [0, 80],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(downOf(row.root, "a")).toBe("hug");
  });

  // `place-content-center` sets the column's `justify-content: center` (CSS Box Alignment 3 §5.3), so
  // Chromium holds the 10px box 35px down the 80px line. The build reads a column's packing only from
  // the longhand, so the part keeps its height and `align-items` stays unmapped.
  it("leaves align-items unmapped where place-content packs a column's layers", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      pair("flex w-[20px] flex-col place-content-center", "w-[20px] h-[80px]", "h-[10px]"),
      {},
      ["a", "inside", "b"]
    );
    expect(row.browser).toEqual([
      [0, 80],
      [35, 10],
      [0, 80],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(downOf(row.root, "a")).toBe("hug");
  });

  // Chromium stretches the empty part to the 80px line, which its 10px least height does not limit.
  // A limit down the row can, so the build stretches no part that sets one, and `align-items` stays
  // unmapped.
  it("leaves align-items unmapped where a part sets a least height", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      pair("w-[20px] min-h-[10px]", "w-[20px] h-[80px]"),
      {},
      ["a", "b"]
    );
    expect(row.browser).toEqual([
      [0, 80],
      [0, 80],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(downOf(row.root, "a")).toBe("hug");
  });

  // The capture measured the wrapping row on one line, so Chromium stretches the empty part to the
  // 80px line as a row that does not wrap would.
  it("stretches a part of a wrapping row measured on one line", async () => {
    const row = await layOut(
      "flex flex-wrap w-[200px] gap-[8px]",
      pair("w-[20px]", "w-[20px] h-[80px]"),
      { oneFlexLine: true },
      ["a", "b"]
    );
    expect(row.browser).toEqual([
      [0, 80],
      [0, 80],
    ]);
    expect(["a", "b"].map((key) => downOf(row.root, key))).toEqual(["fill", "fixed"]);
    // The row's `flex-wrap` stays unmapped on its own account, since no definition says the row fits
    // its parts on one line.
    expect(alignItemsOf(row.coverage)).not.toContain("unmapped");
  });

  // With no such measurement the row may break into lines, so the part keeps its height and
  // `align-items` stays unmapped where Chromium stretches it.
  it("leaves align-items unmapped in a wrapping row not measured on one line", async () => {
    const row = await layOut(
      "flex flex-wrap w-[200px] gap-[8px]",
      pair("w-[20px]", "w-[20px] h-[80px]"),
      {},
      ["a", "b"]
    );
    expect(row.browser).toEqual([
      [0, 80],
      [0, 80],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(downOf(row.root, "a")).not.toBe("fill");
  });

  // Chromium stretches the instance's 10px root to the 80px line, which the instance, drawn at its
  // component's height, does not take, so `align-items` stays unmapped.
  it("leaves align-items unmapped where an instance part of auto height is shorter than the line", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      [
        { slot: "t", classes: "w-[20px] pt-[10px]", instance: true },
        { slot: "b", classes: "w-[20px] h-[80px]" },
      ],
      {},
      ["t", "b"]
    );
    expect(row.browser).toEqual([
      [0, 80],
      [0, 80],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
  });

  // A reversed column lays its parts down the page, so Chromium leaves the empty part 0px tall; the
  // kit reads the box as a row, which stretches nothing that CSS does not.
  it("stretches no part of a reversed column", async () => {
    const row = await layOut(
      "flex flex-col-reverse w-[200px]",
      pair("w-[20px] bg-[#000000]", "w-[20px] h-[80px]"),
      {},
      ["a", "b"]
    );
    expect(row.browser).toEqual([
      [80, 0],
      [0, 80],
    ]);
    expect(downOf(row.root, "a")).not.toBe("fill");
  });

  // The row's 30px greatest height sets its line below the 40px column, so Chromium stretches the
  // column to 30px, which the 20px sibling cannot set in Figma, so `align-items` stays unmapped.
  it("leaves align-items unmapped where the row's greatest height sets the line", async () => {
    const row = await layOut(
      "flex w-[200px] max-h-[30px] gap-[8px]",
      pair("flex w-[20px] flex-col", "size-[20px]", "h-[40px]"),
      {},
      ["a", "b"]
    );
    expect(row.browser).toEqual([
      [0, 30],
      [0, 20],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(downOf(row.root, "a")).not.toBe("fill");
  });

  // `flex-flow` sets the row's wrap too (CSS Flexbox 1 §5.3), so with no measurement of one line the
  // row may break into lines, as `flex-wrap` leaves it, and `align-items` stays unmapped where
  // Chromium stretches the part.
  it("leaves align-items unmapped in a row flex-flow wraps, not measured on one line", async () => {
    const row = await layOut(
      "flex [flex-flow:row_wrap] w-[200px] gap-[8px]",
      pair("w-[20px]", "w-[20px] h-[80px]"),
      {},
      ["a", "b"]
    );
    expect(row.browser).toEqual([
      [0, 80],
      [0, 80],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(downOf(row.root, "a")).not.toBe("fill");
  });

  // `flex-flow: column-reverse` reverses the column as `flex-col-reverse` does, so Chromium leaves the
  // empty part 0px tall.
  it("stretches no part of a column flex-flow reverses", async () => {
    const row = await layOut(
      "flex [flex-flow:column-reverse] w-[200px]",
      pair("w-[20px] bg-[#000000]", "w-[20px] h-[80px]"),
      {},
      ["a", "b"]
    );
    expect(row.browser).toEqual([
      [80, 0],
      [0, 80],
    ]);
    expect(downOf(row.root, "a")).not.toBe("fill");
  });
});

// Each row below hugs its height and sets no `align-items`, yet the build stretches none of its parts,
// so each keeps the height it has where the row stretches none, and `align-items` stays unmapped.
describe("a flex row that hugs its height and stretches no part", () => {
  // The first part's `me-auto` makes the row group its layers in frames that hug them, and a part that
  // fills inside such a frame has no sibling to set its height, which the kit check refuses. Chromium
  // stretches both empty parts to the 80px line, so `align-items` stays unmapped.
  it("leaves align-items unmapped where a part sets an auto margin", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      three("w-[20px] h-[80px] me-auto", "w-[20px]", "w-[20px]"),
      FREE,
      THREE
    );
    expect(row.browser).toEqual([
      [0, 80],
      [0, 80],
      [0, 80],
    ]);
    expect(kitCheckOf(row)).toBe("accepted");
    expect(THREE.map((key) => downOf(row.root, key))).toEqual(["fixed", "hug", "hug"]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
  });

  // The row's 30px greatest height, its padding inside it, leaves a 10px content box, and the single
  // line is clamped to it (CSS Flexbox 1 §9.4 step 8), so Chromium stretches the empty part to 10px
  // beside the 20px part.
  it("leaves align-items unmapped where the row's greatest height and padding set the line", async () => {
    const row = await layOut(
      "flex w-[200px] box-border max-h-[30px] py-[10px] gap-[8px]",
      pair("w-[20px]", "w-[20px] h-[20px]"),
      {},
      ["a", "b"]
    );
    expect(row.browser).toEqual([
      [10, 10],
      [10, 20],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(["a", "b"].map((key) => downOf(row.root, key))).toEqual(["hug", "fixed"]);
  });

  // `max-h-0` clamps the line to 0px, so Chromium keeps the empty part 0px tall beside the 80px part
  // that overflows the row. The build reads no such line.
  it("leaves align-items unmapped where the row's greatest height is 0", async () => {
    const row = await layOut("flex w-[200px] max-h-0 gap-[8px]", pair("w-[20px]", "w-[20px] h-[80px]"), {}, [
      "a",
      "b",
    ]);
    expect(row.browser).toEqual([
      [0, 0],
      [0, 80],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(["a", "b"].map((key) => downOf(row.root, key))).toEqual(["hug", "fixed"]);
  });

  // `max-block-size` is the row's `max-height` on a horizontal page (CSS Logical Properties 1 §4.2),
  // so the 80px part sets a line the 30px maximum clamps, and Chromium stretches the empty part to
  // 30px. The build reads no such line.
  it("leaves align-items unmapped where the row's greatest block size sets the line", async () => {
    const row = await layOut(
      "flex w-[200px] [max-block-size:30px] gap-[8px]",
      pair("w-[20px]", "w-[20px] h-[80px]"),
      {},
      ["a", "b"]
    );
    expect(row.browser).toEqual([
      [0, 30],
      [0, 80],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(["a", "b"].map((key) => downOf(row.root, key))).toEqual(["hug", "fixed"]);
  });

  // `block-size` is the row's `height` on a horizontal page (CSS Logical Properties 1 §4.2), so the
  // row is 0px tall, its line too, and Chromium keeps the empty part 0px tall beside the 80px part
  // that overflows the row. The build reads no such line.
  it("leaves align-items unmapped where the row's block size sets the line", async () => {
    const row = await layOut(
      "flex w-[200px] [block-size:0] gap-[8px]",
      pair("w-[20px] bg-[#000000]", "w-[20px] h-[80px]"),
      {},
      ["a", "b"]
    );
    expect(row.browser).toEqual([
      [0, 0],
      [0, 80],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(["a", "b"].map((key) => downOf(row.root, key))).toEqual(["hug", "fixed"]);
  });

  // `max-block-size` is the column's `max-height` on a horizontal page, so its 0px maximum keeps the
  // column 0px tall over the 60px box that overflows it, the line takes that 0px, and Chromium keeps
  // the empty part 0px tall. The build leaves that maximum unmapped, so the column may not set the
  // line.
  it("leaves align-items unmapped where a part's greatest block size sets its height", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      [
        { slot: "a", classes: "w-[20px] bg-[#000000]" },
        {
          slot: "b",
          classes: "flex w-[20px] flex-col [max-block-size:0]",
          children: [{ slot: "inside", classes: "h-[60px]" }],
        },
      ],
      {},
      ["a", "b"]
    );
    expect(row.browser).toEqual([
      [0, 0],
      [0, 0],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(downOf(row.root, "a")).toBe("hug");
  });

  // `block-size` holds the middle part 100px tall, which sets the line, and Chromium stretches the
  // empty part to it. The build leaves that `block-size` unmapped, so the part may not set the line.
  it("leaves align-items unmapped where a part's block size sets the line", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      three("w-[20px] bg-[#000000]", "w-[20px] [block-size:100px]", "w-[20px] h-[80px]"),
      {},
      THREE
    );
    expect(row.browser).toEqual([
      [0, 100],
      [0, 100],
      [0, 80],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(downOf(row.root, "a")).toBe("hug");
  });

  // The same 0px maximum on a box inside the column keeps the box and the column 0px tall, so Chromium
  // keeps the empty part 0px tall. The build leaves that maximum unmapped at any depth.
  it("leaves align-items unmapped where a box inside a part sets a greatest block size", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      [
        { slot: "a", classes: "w-[20px] bg-[#000000]" },
        {
          slot: "b",
          classes: "flex w-[20px] flex-col",
          children: [
            {
              slot: "box",
              classes: "flex flex-col [max-block-size:0]",
              children: [{ slot: "inside", classes: "h-[60px]" }],
            },
          ],
        },
      ],
      {},
      ["a", "b"]
    );
    expect(row.browser).toEqual([
      [0, 0],
      [0, 0],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(downOf(row.root, "a")).toBe("hug");
  });

  // `max-h-0` is the physical spelling of the same maximum, and Chromium draws it alike.
  it("leaves align-items unmapped where a box inside a part sets a greatest height", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      [
        { slot: "a", classes: "w-[20px] bg-[#000000]" },
        {
          slot: "b",
          classes: "flex w-[20px] flex-col",
          children: [
            {
              slot: "box",
              classes: "flex flex-col max-h-0",
              children: [{ slot: "inside", classes: "h-[60px]" }],
            },
          ],
        },
      ],
      {},
      ["a", "b"]
    );
    expect(row.browser).toEqual([
      [0, 0],
      [0, 0],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(downOf(row.root, "a")).toBe("hug");
  });

  // The icon's 0px greatest block size keeps the 20px icon 0px tall, so the box that holds it, the
  // column and the line are 0px tall, and Chromium keeps the empty part 0px tall.
  it("leaves align-items unmapped where an icon inside a part sets a greatest block size", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      [
        { slot: "a", classes: "w-[20px] bg-[#000000]" },
        {
          slot: "b",
          classes: "flex w-[20px] flex-col",
          children: [
            {
              slot: "box",
              classes: "flex flex-col",
              icons: ["block size-[20px] text-[#000000] [max-block-size:0]"],
            },
          ],
        },
      ],
      {},
      ["a", "b", iconKey("box", 0)]
    );
    expect(row.browser).toEqual([
      [0, 0],
      [0, 0],
      [0, 0],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(downOf(row.root, "a")).toBe("hug");
  });

  // The instance's 80px root sets the line Chromium stretches the empty part to, but an override or a
  // hidden instance changes the height the instance draws, so it sets no line a fill stretches to.
  it("leaves align-items unmapped where only an instance could set the line", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      [
        { slot: "t", classes: "w-[20px] h-[80px]", instance: true },
        { slot: "b", classes: "w-[20px]" },
      ],
      {},
      ["t", "b"]
    );
    expect(row.browser).toEqual([
      [0, 80],
      [0, 80],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(downOf(row.root, "b")).toBe("hug");
  });

  // Under `vertical-rl` the row lays its parts down the page, so its line runs across it and the
  // empty part keeps its 0px height, set above the 80px part 8px apart. The build reads no vertical
  // line.
  it("leaves align-items unmapped in a vertical writing mode", async () => {
    const row = await layOut(
      "flex w-[200px] [writing-mode:vertical-rl] gap-[8px]",
      pair("w-[20px]", "w-[20px] h-[80px]"),
      {},
      ["a", "b"]
    );
    expect(row.browser).toEqual([
      [0, 0],
      [8, 80],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(["a", "b"].map((key) => downOf(row.root, key))).toEqual(["hug", "fixed"]);
  });
});

// Each row below sets no `align-items` longhand, yet its line or a layer does not start at the

describe("a flex row of a fixed height", () => {
  // `place-items-stretch` stretches the auto-height row to the 80px row it sits in, and its part's
  // `self-stretch` stretches the part down that 80px, so a fill draws both.
  it("stretches a row of auto height and its part under place-items-stretch", async () => {
    const row = await layOut(
      "flex w-[200px] h-[80px] place-items-stretch",
      [
        {
          slot: "a",
          classes: "flex w-[40px]",
          children: [{ slot: "inside", classes: "w-[10px] self-stretch" }],
        },
      ],
      {},
      ["a", "inside"]
    );
    expect(row.browser).toEqual([
      [0, 80],
      [0, 80],
    ]);
    expect(["a", "inside"].map((key) => downOf(row.root, key))).toEqual(["fill", "fill"]);
    expect(kitCheckOf(row)).toBe("accepted");
  });

  // `place-self-stretch` stretches the empty part down the 80px row, which a fill draws.
  it("stretches a part under place-self-stretch", async () => {
    const row = await layOut(
      "flex w-[200px] h-[80px]",
      [{ slot: "a", classes: "w-[20px] place-self-stretch" }],
      {},
      ["a"]
    );
    expect(row.browser).toEqual([[0, 80]]);
    expect(downOf(row.root, "a")).toBe("fill");
  });

  // The row fills the 100px row around it, or the 80px column, and its `stretch` takes the painted part
  // of auto height down that height beside a 20px square. The kit maps the row FILL and the part at its
  // own height, which no fill draws, so the row's stretch stays unmapped.
  it.each([
    ["flex w-[200px] h-[100px]", "items-stretch", "align-items", 100],
    ["flex w-[200px] h-[100px]", "place-items-stretch", "place-items", 100],
    ["flex flex-col w-[200px] h-[80px]", "items-stretch", "align-items", 80],
  ] as const)(
    "leaves the stretch of a row that fills %s unmapped under %s",
    async (around, spelling, property, height) => {
      const row = await layOut(
        around,
        [
          {
            slot: "a",
            classes: `flex h-full w-[100px] ${spelling}`,
            children: [
              { slot: "inside", classes: "w-[20px] bg-[#000000]" },
              { slot: "square", classes: "size-[20px]" },
            ],
          },
        ],
        {},
        ["a", "inside", "square"]
      );
      expect(row.browser).toEqual([
        [0, height],
        [0, height],
        [0, 20],
      ]);
      expect(downOf(row.root, "inside")).toBe("hug");
      expect(outcomesOf(row.coverage, spelling, property)).toEqual(["unmapped"]);
    }
  );

  // The row stretches the painted part down its 80px less the part's 4px margins, or keeps the 40px
  // its `block-size` sets, whether `items-stretch` or its unset `align-items` stretches it. The build
  // fills neither so, so the part keeps its own height and the row's stretch stays unmapped.
  it.each([
    ["items-stretch", "items-stretch", "w-[20px] my-[4px] bg-[#000000]", 4, 72],
    ["items-stretch", "items-stretch", "w-[20px] [block-size:40px] bg-[#000000]", 0, 40],
    ["place-items-stretch", "place-items-stretch", "w-[20px] my-[4px] bg-[#000000]", 4, 72],
    ["", "flex", "w-[20px] my-[4px] bg-[#000000]", 4, 72],
  ] as const)(
    "leaves the stretch of a row '%s' (%s) unmapped beside two parts of %s",
    async (spelling, className, a, top, height) => {
      const row = await layOut(
        `flex w-[200px] h-[80px] ${spelling}`.trim(),
        [
          { slot: "a", classes: a },
          { slot: "b", classes: a },
        ],
        {},
        ["a", "b"]
      );
      expect(row.browser).toEqual([
        [top, height],
        [top, height],
      ]);
      expect(["a", "b"].map((key) => downOf(row.root, key))).not.toContain("fill");
      // The row notes its stretch once, on the declaration that sets it or on its `display`.
      expect(
        row.coverage.filter(({ property, outcome }) => property.endsWith("-items") && outcome === "unmapped")
      ).toEqual([expect.objectContaining({ className })]);
    }
  );
});

/**
 * A set whose one root wraps its box in a frame inside an unclipped root for its shadow, which no
 * instance part builds in place, so the build refuses an instance of it
 * (`wrapped-root-instance.test.ts`).
 */
const TIP = chip({ key: "tip", name: "Tip", slot: "tip" });

/** The tip's root: a box that casts a shadow, with a square hanging from its bottom edge. */
const TIP_ROOT: FixtureElement = {
  slot: "tip",
  classes: "relative w-[100px] h-[40px] bg-white shadow-[0_0_4px_#000000]",
  measured: { pseudoBoxes: ["before"] },
  pseudo: {
    before: {
      classes: "absolute bottom-0 left-1/2 box-border size-[8px] bg-white",
      written: [
        { className: "before:content-['']", property: "content", value: '""' },
        {
          className: "before:[transform:translate(-50%,50%)_rotate(45deg)]",
          property: "transform",
          value: "translate(-50%,50%) rotate(45deg)",
        },
      ],
    },
  },
};

describe("a part the build leaves out below a flex row that hugs its height", () => {
  // `ghost` is transparent and its top margin is minus its 40px height, so it takes no room in the
  // column and the build draws no layer for it (`empty-part.ts`). The column is the 60px of `body`,
  // and Chromium stretches the empty part to that 60px line, which a fill draws. Chromium lays out a
  // box of the tip's size in place of the tip, whose `::before` sits out of the flow. The build reads
  // nothing below a part it leaves out, so the tip, which it refuses as an instance, does not abort
  // the set.
  it("builds the row without reading what the left-out part holds", async () => {
    const column = (held: RowElement): readonly RowElement[] => [
      { slot: "a", classes: "w-[20px] bg-[#000000]" },
      {
        slot: "b",
        classes: "flex w-[20px] flex-col",
        children: [
          { slot: "ghost", classes: "h-[40px] -mt-[40px] opacity-0", children: [held] },
          { slot: "body", classes: "h-[60px]" },
        ],
      },
    ];
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      column({ slot: "box", classes: "relative w-[100px] h-[40px] bg-white" }),
      {},
      ["a", "b", "ghost"]
    );
    expect(row.browser).toEqual([
      [0, 60],
      [0, 60],
      [-40, 40],
    ]);
    const built = await buildCaptured(
      chip({
        parts: [
          part({ key: "a", slot: "a" }),
          part({
            key: "b",
            slot: "b",
            parts: [
              part({ key: "ghost", slot: "ghost", parts: [{ ...instanceOf("tip", TIP) }] }),
              part({ key: "body", slot: "body" }),
            ],
          }),
        ],
      }),
      rest({
        slot: "chip",
        classes: "flex w-[200px] gap-[8px]",
        children: [
          { slot: "a", classes: "w-[20px] bg-[#000000]" },
          {
            slot: "b",
            classes: "flex w-[20px] flex-col",
            children: [
              { slot: "ghost", classes: "h-[40px] -mt-[40px] opacity-0", children: [TIP_ROOT] },
              { slot: "body", classes: "h-[60px]" },
            ],
          },
        ],
      }),
      { inner: [{ manifest: TIP, cells: rest(TIP_ROOT) }] }
    );
    const root = built.variant?.root;
    if (root === undefined) {
      throw new Error("the build drew no variant");
    }
    expect(["a", "b", "ghost"].map((key) => downOf(root, key))).toEqual(["fill", "hug", undefined]);
    expect(kitCheckOf(built)).toBe("accepted");
  });
});

// The shorthands `place-items` and `place-self` set `align-items` and `align-self` as the longhands do
// (CSS Box Alignment 3 §5.3, §6.3). An explicit `stretch`, or `normal`, which stretches a flex item
// (§6.1, §6.2.4), stretches a part of auto height as an unset alignment does, and `align-self: auto`
// defers to the row's `align-items`. Each spelling draws the same.
describe("a part of auto height whose stretch a row or the part spells", () => {
  // The row places its parts at the center of its 80px line, so Chromium keeps the empty part 0px
  // tall in the middle of the line, which no fill draws.
  it.each([
    ["items-center", "w-[20px]"],
    ["place-items-center", "w-[20px]"],
    ["", "w-[20px] self-center"],
    ["", "w-[20px] place-self-center"],
  ])("keeps the part's height in a row of a fixed height under %s %s", async (rowClasses, a) => {
    const row = await layOut(`flex w-[200px] h-[80px] ${rowClasses}`, one(a), {}, ["a"]);
    expect(row.browser).toEqual([[40, 0]]);
    expect(downOf(row.root, "a")).not.toBe("fill");
  });

  // The row stretches its part of auto height down its 80px and sets the 20px part at its top.
  it.each([
    ["", ""],
    ["items-stretch", "align-items"],
    ["place-items-stretch", "place-items"],
    ["[align-items:normal]", "align-items"],
  ])("stretches the part in a row of a fixed height under '%s'", async (rowClasses, property) => {
    const row = await layOut(
      `flex w-[200px] h-[80px] gap-[8px] ${rowClasses}`,
      pair("w-[20px]", "size-[20px]"),
      {},
      ["a", "b"]
    );
    expect(row.browser).toEqual([
      [0, 80],
      [0, 20],
    ]);
    expect(row.root.counterAlign).toBe("MIN");
    expect(["a", "b"].map((key) => downOf(row.root, key))).toEqual(["fill", "fixed"]);
    expect(row.coverage.filter(({ outcome }) => outcome === "unmapped")).toEqual([]);
    if (property !== "") {
      expect(outcomesOf(row.coverage, rowClasses, property)).toEqual(["literal"]);
    }
  });

  // The part's own `stretch` or `normal` stretches it down the 80px line of an `items-center` row.
  it.each([
    ["self-stretch", "align-self"],
    ["place-self-stretch", "place-self"],
    ["[align-self:normal]", "align-self"],
    ["[place-self:normal]", "place-self"],
  ])("stretches a part that sets %s in a row of a fixed height", async (spelling, property) => {
    const row = await layOut("flex w-[200px] h-[80px] items-center", one(`w-[20px] ${spelling}`), {}, ["a"]);
    expect(row.browser).toEqual([[0, 80]]);
    expect(downOf(row.root, "a")).toBe("fill");
    expect(outcomesOf(row.coverage, spelling, property)).toEqual(["literal"]);
  });

  // The row's icon has a definite height, so the stretch leaves it at the line's start, as MIN draws.
  it.each(["items-stretch", "place-items-stretch"])(
    "sets the icon at the top of a row of a fixed height under %s",
    async (spelling) => {
      const row = await layOut(
        `flex w-[200px] h-[80px] gap-[8px] ${spelling}`,
        [{ slot: "b", classes: "w-[20px]" }],
        {},
        ["b", ICON.key],
        "size-[20px] text-[#000000]"
      );
      expect(row.browser).toEqual([
        [0, 80],
        [0, 20],
      ]);
      expect(row.root.counterAlign).toBe("MIN");
      expect(downOf(row.root, "b")).toBe("fill");
    }
  );

  // In a row that hugs its height, Chromium stretches the empty part to the 80px line its sibling sets.
  it.each([
    ["items-stretch", "w-[20px]", "items-stretch", "align-items", "literal"],
    ["place-items-stretch", "w-[20px]", "place-items-stretch", "place-items", "literal"],
    ["[align-items:normal]", "w-[20px]", "[align-items:normal]", "align-items", "literal"],
    ["", "w-[20px] self-auto", "self-auto", "align-self", "dropped"],
    ["", "w-[20px] place-self-auto", "place-self-auto", "place-self", "dropped"],
    ["", "w-[20px] place-self-stretch", "place-self-stretch", "place-self", "literal"],
    ["items-center", "w-[20px] self-stretch", "self-stretch", "align-self", "literal"],
    ["items-center", "w-[20px] place-self-stretch", "place-self-stretch", "place-self", "literal"],
    ["items-center", "w-[20px] [align-self:normal]", "[align-self:normal]", "align-self", "literal"],
  ])(
    "stretches a part to the line of a row that hugs its height under '%s' '%s'",
    async (rowClasses, a, className, property, outcome) => {
      const row = await layOut(`flex w-[200px] gap-[8px] ${rowClasses}`, pair(a, "w-[20px] h-[80px]"), {}, [
        "a",
        "b",
      ]);
      expect(row.browser).toEqual([
        [0, 80],
        [0, 80],
      ]);
      expect(["a", "b"].map((key) => downOf(row.root, key))).toEqual(["fill", "fixed"]);
      expect(kitCheckOf(row)).toBe("accepted");
      expect(row.coverage.filter(({ outcome }) => outcome === "unmapped")).toEqual([]);
      expect(outcomesOf(row.coverage, className, property)).toEqual([outcome]);
    }
  );

  // The first part's `me-auto` groups the row's layers in frames that hug them, where a fill has no
  // sibling to set its height, so each part keeps its height and the row's alignment, in whichever
  // spelling, stays unmapped where Chromium stretches both empty parts.
  it.each([
    ["items-stretch", "align-items"],
    ["place-items-stretch", "place-items"],
  ])("leaves %s unmapped where a part sets an auto margin", async (spelling, property) => {
    const row = await layOut(
      `flex w-[200px] gap-[8px] ${spelling}`,
      three("w-[20px] h-[80px] me-auto", "w-[20px]", "w-[20px]"),
      FREE,
      THREE
    );
    expect(row.browser).toEqual([
      [0, 80],
      [0, 80],
      [0, 80],
    ]);
    expect(kitCheckOf(row)).toBe("accepted");
    expect(THREE.map((key) => downOf(row.root, key))).toEqual(["fixed", "hug", "hug"]);
    expect(outcomesOf(row.coverage, spelling, property)).toEqual(["unmapped"]);
    expect(alignItemsOf(row.coverage)).toEqual([]);
  });
});

// `flex-flow` sets `flex-direction` and `flex-wrap` together (CSS Flexbox 1 §5.3), each value in
// either order and either left out for its initial value.
describe("a row whose flow `flex-flow` spells", () => {
  // A row that does not wrap stretches the empty part to the 80px line, as its longhands would.
  it.each(["[flex-flow:row]", "[flex-flow:row_nowrap]", "[flex-flow:nowrap]", "[flex-flow:nowrap_row]"])(
    "stretches a part of auto height in a row under %s",
    async (spelling) => {
      const row = await layOut(
        `flex ${spelling} w-[200px] gap-[8px]`,
        pair("w-[20px]", "w-[20px] h-[80px]"),
        {},
        ["a", "b"]
      );
      expect(row.browser).toEqual([
        [0, 80],
        [0, 80],
      ]);
      expect(["a", "b"].map((key) => downOf(row.root, key))).toEqual(["fill", "fixed"]);
      expect(row.coverage.filter(({ outcome }) => outcome === "unmapped")).toEqual([]);
      expect(outcomesOf(row.coverage, spelling, "flex-flow")).toEqual(["literal"]);
    }
  );

  // A column `flex-flow` spells lays its two 20px parts down the page from its top.
  it("lays a column flex-flow spells out from its top", async () => {
    const row = await layOut(
      "flex [flex-flow:column] w-[200px] gap-[8px]",
      pair("size-[20px]", "size-[20px]"),
      {},
      ["a", "b"]
    );
    expect(row.browser).toEqual([
      [0, 20],
      [28, 20],
    ]);
    expect(row.root.direction).toBe("VERTICAL");
  });
});

// Each table below draws a row in each spelling of one alignment, the longhand and the shorthand, and
// the kit draws each spelling the same, where it maps and where it refuses.
describe("an alignment read through its shorthand where a rule refuses or reshapes the row", () => {
  // The part between the `me-auto` part and the 40px part stretches to the 40px line. A row that
  // groups its layers in a frame that hugs them would hold it at its own height, so the row keeps
  // its layers ungrouped, the auto margin stays unmapped, and the part fills by its own alignment.
  it.each(["self-stretch", "place-self-stretch", "[align-self:normal]"])(
    "leaves the auto margin unmapped beside a part that %s stretches",
    async (spelling) => {
      const row = await layOut(
        "flex w-[200px] gap-[8px]",
        three("size-[20px] me-auto", `w-[20px] ${spelling}`, "w-[20px] h-[40px]"),
        FREE,
        THREE
      );
      expect(row.browser).toEqual([
        [0, 20],
        [0, 40],
        [0, 40],
      ]);
      expect(kitCheckOf(row)).toBe("accepted");
      expect(THREE.map((key) => downOf(row.root, key))).toEqual(["fixed", "fill", "fixed"]);
      expect(outcomesOf(row.coverage, "me-auto", "margin-right")).toEqual(["unmapped"]);
    }
  );

  // The part's own stretch takes it down the 80px line less its 5px margins, which a frame that fills
  // down, padded by the margins, draws around the part.
  it.each([
    ["self-stretch", "align-self"],
    ["place-self-stretch", "place-self"],
    ["[align-self:normal]", "align-self"],
    ["[place-self:normal]", "place-self"],
  ])("draws the margins around a part that %s stretches", async (spelling, property) => {
    const row = await layOut(
      "flex w-[200px] h-[80px] items-center",
      one(`w-[20px] my-[5px] ${spelling}`),
      {},
      ["a"]
    );
    expect(row.browser).toEqual([[5, 70]]);
    expect(downOf(row.root, "a")).toBe("fill");
    expect(outcomesOf(row.coverage, spelling, property)).toEqual(["literal"]);
    expect(outcomesOf(row.coverage, "my-[5px]", "margin-top")).toEqual(["literal"]);
  });

  // The capture measured the wrapping row on one line. `align-content: center` centers that line,
  // as tall as the 40px part, in the 80px row, so Chromium stretches the empty part to 40px, 20px
  // down, which no fill of the row draws, while `stretch` grows the line to the row's height.
  it.each([
    ["content-center", "align-content", 20, 40, "hug"],
    ["place-content-center", "place-content", 20, 40, "hug"],
    ["[align-content:stretch]", "align-content", 0, 80, "fill"],
    ["[place-content:stretch_start]", "place-content", 0, 80, "fill"],
  ] as const)("draws a wrapping row on one line under %s", async (spelling, property, top, height, down) => {
    const row = await layOut(
      `flex flex-wrap ${spelling} w-[200px] h-[80px] gap-[8px]`,
      pair("w-[20px]", "w-[20px] h-[40px]"),
      { oneFlexLine: true },
      ["a"]
    );
    expect(row.browser).toEqual([[top, height]]);
    expect(downOf(row.root, "a")).toBe(down);
    // The build reads no line alignment, so it stays unmapped in either spelling.
    expect(outcomesOf(row.coverage, spelling, property)).toContain("unmapped");
  });

  // `flex-flow` sets the wrap of a row of a fixed height the capture measured on one line, as
  // `flex-wrap` does, so the empty part stretches down the 80px row.
  it.each([
    ["flex-wrap", "flex-wrap"],
    ["[flex-flow:row_wrap]", "flex-flow"],
  ])(
    "stretches a part of a row of a fixed height %s wraps, measured on one line",
    async (spelling, property) => {
      const row = await layOut(
        `flex ${spelling} w-[200px] h-[80px] gap-[8px]`,
        pair("w-[20px]", "w-[20px] h-[40px]"),
        { oneFlexLine: true },
        ["a"]
      );
      expect(row.browser).toEqual([[0, 80]]);
      expect(downOf(row.root, "a")).toBe("fill");
      expect(outcomesOf(row.coverage, spelling, property)).toContain("dropped");
      expect(outcomesOf(row.coverage, spelling, property)).not.toContain("unmapped");
    }
  );

  // With no measurement the row may break into lines, so the part keeps its height, `align-items`
  // stays unmapped, and so does the wrap, in either spelling. Measured on one line, the empty part
  // fills to the 80px line, as `flex-wrap` stretches it, and `align-items` draws.
  it.each([
    ["flex-wrap", "flex-wrap", {}, "", ["hug", "fixed"], ["unmapped"]],
    ["[flex-flow:row_wrap]", "flex-flow", {}, "", ["hug", "fixed"], ["unmapped"]],
    ["flex-wrap", "flex-wrap", { oneFlexLine: true }, "", ["fill", "fixed"], []],
    ["[flex-flow:row_wrap]", "flex-flow", { oneFlexLine: true }, "", ["fill", "fixed"], []],
    ["flex-wrap", "flex-wrap", { oneFlexLine: true }, "self-stretch", ["fill", "fixed"], []],
  ] as const)(
    "notes the wrap of a row that hugs its height and %s wraps by %s, measured %o, beside a part's '%s'",
    async (spelling, property, measured, own, downs, alignItems) => {
      const row = await layOut(
        `flex ${spelling} w-[200px] gap-[8px]`,
        pair(`w-[20px] ${own}`, "w-[20px] h-[80px]"),
        measured,
        ["a", "b"]
      );
      expect(row.browser).toEqual([
        [0, 80],
        [0, 80],
      ]);
      expect(["a", "b"].map((key) => downOf(row.root, key))).toEqual(downs);
      expect(alignItemsOf(row.coverage)).toEqual(alignItems);
      expect(outcomesOf(row.coverage, spelling, property)).toContain("unmapped");
    }
  );

  // The row's 30px greatest height sets its line below the 40px column, which the build does not
  // read, so the column keeps its height and the row's stretch, in either spelling, stays unmapped.
  it.each([
    ["items-stretch", "align-items"],
    ["place-items-stretch", "place-items"],
  ])("leaves %s unmapped where the row's greatest height sets the line", async (spelling, property) => {
    const row = await layOut(
      `flex w-[200px] max-h-[30px] gap-[8px] ${spelling}`,
      pair("flex w-[20px] flex-col", "size-[20px]", "h-[40px]"),
      {},
      ["a", "b"]
    );
    expect(row.browser).toEqual([
      [0, 30],
      [0, 20],
    ]);
    expect(downOf(row.root, "a")).not.toBe("fill");
    expect(outcomesOf(row.coverage, spelling, property)).toEqual(["unmapped"]);
    expect(alignItemsOf(row.coverage)).toEqual([]);
  });

  // The first part's `me-auto` takes the row's free space before `justify-content` shares it out (CSS
  // Flexbox 1 §8.1), so in either spelling the parts sit at the row's ends, as SPACE_BETWEEN draws,
  // and the row's `justify-content` places nothing.
  it.each([
    ["justify-center", "justify-content"],
    ["place-content-center", "place-content"],
  ])("lets the auto margin take the free space before %s", async (spelling, property) => {
    const row = await layOut(
      `flex w-[200px] gap-[8px] ${spelling}`,
      pair("size-[20px] me-auto", "size-[20px]"),
      FREE,
      ["a", "b"]
    );
    expect(row.boxes).toEqual([
      [0, 0, 20, 20],
      [180, 0, 20, 20],
    ]);
    expect(row.root.primaryAlign).toBe("SPACE_BETWEEN");
    expect(outcomesOf(row.coverage, "me-auto", "margin-right")).toEqual(["literal"]);
    expect(outcomesOf(row.coverage, spelling, property)).toEqual(["dropped"]);
  });

  // The column packs its 10px box at its top in each spelling, so stretched to the 80px line it still
  // holds the box there, and a fill down draws it.
  it.each(["justify-start", "place-content-start", "[place-content:end_start]"])(
    "stretches a column that %s packs at its top",
    async (spelling) => {
      const row = await layOut(
        "flex w-[200px] gap-[8px]",
        pair(`flex w-[20px] flex-col ${spelling}`, "w-[20px] h-[80px]", "h-[10px]"),
        {},
        ["a", "inside", "b"]
      );
      expect(row.browser).toEqual([
        [0, 80],
        [0, 10],
        [0, 80],
      ]);
      expect(["a", "inside", "b"].map((key) => downOf(row.root, key))).toEqual(["fill", "fixed", "fixed"]);
      expect(row.coverage.filter(({ outcome }) => outcome === "unmapped")).toEqual([]);
    }
  );
});

// A column places its layers across by `align-items` in either spelling. Its unset `align-items`
// stretches them, and so does a set `stretch` or `normal` in either spelling, as `roomInside` reads it,
// so the empty part fills the 200px column. A `center` sets it at its own width in the middle.
describe("a flex column whose alignment a shorthand spells", () => {
  it.each([
    ["items-center", "align-items", 100, 0, "CENTER", "hug"],
    ["place-items-center", "place-items", 100, 0, "CENTER", "hug"],
    ["items-stretch", "align-items", 0, 200, "MIN", "fill"],
    ["place-items-stretch", "place-items", 0, 200, "MIN", "fill"],
    ["[place-items:normal]", "place-items", 0, 200, "MIN", "fill"],
  ] as const)("places a column's layers under %s", async (spelling, property, left, width, align, across) => {
    const row = await layOut(
      `flex flex-col w-[200px] gap-[8px] ${spelling}`,
      pair("h-[20px]", "size-[20px]"),
      {},
      ["a"]
    );
    expect(row.boxes).toEqual([[left, 0, width, 20]]);
    expect(row.root.counterAlign).toBe(align);
    expect(acrossOf(row.root, "a")).toBe(across);
    expect(outcomesOf(row.coverage, spelling, property)).toEqual(["literal"]);
  });

  // The column hugs its width, which its widest part's content sets. Each part's own stretch takes it
  // across that width, which a fill draws only beside another layer that keeps its width and sets the
  // column's, so where every layer stretches, each keeps its width and its stretch stays unmapped.
  it.each([
    ["self-stretch", "align-self", [20], [[0, 0, 20, 20]]],
    ["place-self-stretch", "place-self", [20], [[0, 0, 20, 20]]],
    [
      "self-stretch",
      "align-self",
      [40, 60],
      [
        [0, 0, 60, 20],
        [0, 20, 60, 20],
      ],
    ],
    [
      "place-self-stretch",
      "place-self",
      [40, 60],
      [
        [0, 0, 60, 20],
        [0, 20, 60, 20],
      ],
    ],
  ] as const)(
    "keeps the width of a hugging column's parts that %s (%s) stretches, holding %o",
    async (spelling, property, insides, boxes) => {
      const keys = insides.map((_, index) => `p${index}`);
      const row = await layOut(
        "inline-flex flex-col items-center",
        insides.map((width, index) => ({
          slot: `p${index}`,
          classes: `h-[20px] ${spelling}`,
          children: [{ slot: `inside${index}`, classes: `w-[${width}px] h-[10px] bg-[#000000]` }],
        })),
        {},
        keys
      );
      expect(row.boxes).toEqual(boxes);
      expect(keys.map((key) => acrossOf(row.root, key))).toEqual(keys.map(() => "hug"));
      expect(kitCheckOf(row)).toBe("accepted");
      expect(outcomesOf(row.coverage, spelling, property)).toEqual(keys.map(() => "unmapped"));
    }
  );

  // The part's own `self-start` sets it at its content's width at the column's start, whatever the
  // column's `items-stretch` asks of the parts that defer to it, and so does an auto margin across,
  // which places the part in place of its alignment (CSS Flexbox 1 §8.1): `me-auto` at the start,
  // `ml-auto` at the end. The kit draws no auto margin across a column, so the margin stays unmapped.
  it.each([
    ["w-[100px]", "self-start", "size-[20px]", 0, 20, "align-self"],
    ["w-[200px]", "self-start", "w-[40px] h-[10px]", 0, 40, "align-self"],
    ["w-[100px]", "me-auto", "size-[20px]", 0, 20, "margin-right"],
    ["w-[200px]", "ml-auto", "w-[40px] h-[10px]", 160, 40, "margin-left"],
  ] as const)(
    "keeps the width of a part in a %s items-stretch column that %s places",
    async (width, placing, inside, left, across, property) => {
      const row = await layOut(
        `flex flex-col ${width} items-stretch`,
        [{ slot: "a", classes: `${placing} bg-[#000000]`, children: [{ slot: "inside", classes: inside }] }],
        {},
        ["a"]
      );
      expect([row.boxes[0]?.[0], row.boxes[0]?.[2]]).toEqual([left, across]);
      expect(acrossOf(row.root, "a")).toBe("hug");
      expect(outcomesOf(row.coverage, placing, property)).toEqual(["unmapped"]);
    }
  );

  // The column hugs its width, which its 60px part sets, and its `items-stretch` takes the narrower
  // part across those 60px. That part maps at its own 20px, so the stretch stays unmapped.
  it("leaves items-stretch unmapped in a column that hugs its width", async () => {
    const row = await layOut(
      "inline-flex flex-col items-stretch",
      [
        { slot: "a", classes: "bg-[#000000]", children: [{ slot: "inside", classes: "w-[20px] h-[10px]" }] },
        { slot: "b", classes: "w-[60px] h-[10px]" },
      ],
      {},
      ["a"]
    );
    expect(row.boxes).toEqual([[0, 0, 60, 10]]);
    expect(acrossOf(row.root, "a")).toBe("hug");
    expect(outcomesOf(row.coverage, "items-stretch", "align-items")).toEqual(["unmapped"]);
  });
});
