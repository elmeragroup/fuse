/**
 * Unit under test: the counter alignment the build gives a flex row that sets no `align-items`, as
 * `readFlow` in `box-flow.ts` reads it through `startsAcross`, and the centered row that
 * `keepsCenteredForBlock` there keeps for Radio, on hand-built captures of one-cell `chip` sets
 * (`test/capture-fixtures.ts`).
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

import { ICON } from "../../test/capture-fixtures.ts";
import { downOf, FREE, layerOf, rowLayout, THREE, three } from "../../test/laid-out-row.ts";
import type { RowElement } from "../../test/laid-out-row.ts";

const layOut = rowLayout();

/** One part, `a`, of the given classes. */
function one(a: string): readonly RowElement[] {
  return [{ slot: "a", classes: a }];
}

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

  // Radio's shape: a 16px circle with a 1px solid border holds a 16px box, taller than the 14px
  // inside the border, which holds an 8px dot centered on the circle. Chromium sets the box at the
  // line's start, 1px down, and the dot 4px down, on the circle's center. The kit draws the dot
  // centered in the box, so the row keeps the box centered, which puts the dot 4px down too, until
  // the dot is placed against the circle (#1282).
  it("keeps a part centered where a dot inside it centers on the row", async () => {
    const row = await layOut(
      "relative flex size-[16px] box-border border-[1px] border-solid border-[#000000]",
      [
        {
          slot: "box",
          classes: "flex size-[16px] items-center justify-center",
          children: [
            {
              slot: "dot",
              classes: "absolute top-1/2 left-1/2 size-[8px] -translate-x-1/2 -translate-y-1/2 bg-[#000000]",
            },
          ],
        },
      ],
      {},
      ["box", "dot"]
    );
    expect(row.browser).toEqual([
      [1, 16],
      [4, 8],
    ]);
    expect(row.root.counterAlign).toBe("CENTER");
    const box = layerOf(row.root, "box");
    expect(box).toMatchObject({ kind: "frame", primaryAlign: "CENTER", counterAlign: "CENTER" });
    expect(box?.kind === "frame" ? box.children.map(({ key }) => key) : []).toEqual(["dot"]);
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

  // The same row with the `self-center` box as the row's icon.
  it("keeps CENTER where an icon sets align-self beside a part that sets none", async () => {
    const row = await layOut(
      "flex w-[100px] h-[100px] gap-[8px]",
      [{ slot: "b", classes: "w-[20px] h-[80px]" }],
      {},
      [ICON.key, "b"],
      "size-[20px] self-center text-[#000000]"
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
