/**
 * Unit under test: the stretch of a part of auto height to the line of a flex row that hugs its
 * height and sets no `align-items`, as `lineGate`, `lineTake` and `mappedTake` in `box-mapping.ts`
 * decide for each part and `settleLine` in `box-flow.ts` settles, and the room `selfStretchedRoom` in
 * `box-room.ts` gives a part that stretches across a row of a fixed height, on hand-built captures of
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

import { buildCaptured, chip, instanceOf, part, rest } from "../../test/capture-fixtures.ts";
import type { FixtureElement, Written } from "../../test/capture-fixtures.ts";
import { downOf, FREE, iconKey, kitCheckOf, rowLayout, THREE, three } from "../../test/laid-out-row.ts";
import type { RowElement } from "../../test/laid-out-row.ts";
import type { CoverageRow } from "./coverage.ts";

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

  // The 80px sibling stretches its own height to the line by `self-stretch`, so no layer of the row
  // keeps its height to set the line a fill stretches to. The empty part keeps its height and
  // `align-items` stays unmapped.
  it("leaves align-items unmapped where only a layer that fills could set the line", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      pair("flex w-[20px] flex-col self-stretch", "w-[20px]", "h-[80px]"),
      {},
      ["a", "b"]
    );
    expect(row.browser).toEqual([
      [0, 80],
      [0, 80],
    ]);
    expect(alignItemsOf(row.coverage)).toEqual(["unmapped"]);
    expect(downOf(row.root, "b")).not.toBe("fill");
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

  // `place-self-stretch` sets the part's `align-self: stretch`, so Chromium stretches it to the 80px
  // line. The build fills only a part whose `align-self` longhand stretches it, so the part keeps its
  // height and `align-items` stays unmapped.
  it("leaves align-items unmapped where place-self-stretch stretches a part", async () => {
    const row = await layOut(
      "flex w-[200px] gap-[8px]",
      pair("w-[20px] place-self-stretch", "w-[20px] h-[80px]"),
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

  // `flex-flow` sets the row's wrap too (CSS Flexbox 1 §5.3). The build reads the flow only as
  // longhands, so it stretches nothing in such a row, as it drew it before.
  it("stretches no part of a row flex-flow wraps", async () => {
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
    expect(kitCheckOf({ ...built, browser: [], root })).toBe("accepted");
  });
});
