/**
 * How the build ends a label in an ellipsis or a line clamp, in a box of its own or in the `<span>`
 * that holds it in a row, as a capture records the browser's winners. The unit under test is
 * `buildSetsInOrder` on hand-built captures (`test/capture-fixtures.ts`). Each case names its oracle:
 * the CSS specification or a Chromium reading that says how the browser cuts the text off, or a
 * Figma probe that says how Figma draws it.
 */
import { describe, expect, it } from "vitest";

import { buildCaptured, chip, FILL, HUG, notesOf, rest, textOf } from "../../test/capture-fixtures";
import type { FixtureElement, FixtureOptions } from "../../test/capture-fixtures";
import type { LabelManifest } from "../capture/manifest";
import { makeVariableIndex } from "./css-values";

/** A label that a `Label` text property sets, starting as `Label`. */
const LABEL: LabelManifest = {
  key: "label",
  name: "label",
  characters: "Label",
  textProperty: "Label",
  shownIn: () => true,
};

/** The text classes a label needs, which the chip's root carries. */
const TEXT_STYLE = "font-sans text-[14px] leading-[20px] text-[#000000]";

/** A build whose `font-sans` binds the synced family, as every kit label's does. */
const FONT_SANS: FixtureOptions = {
  variables: makeVariableIndex([
    { ref: { collection: "Fuse tokens", name: "font-sans" }, webSyntax: "var(--font-sans)" },
  ]),
};

/** Build a chip whose root wins the text style and `classes` and holds `label` itself. */
function buildLabelled(classes: string, root: Partial<FixtureElement> = {}, label = LABEL) {
  return buildCaptured(
    chip({ label }),
    rest({ slot: "chip", classes: `${TEXT_STYLE} ${classes}`, text: "Label", ...root }),
    FONT_SANS
  );
}

/** The prefix of the classes a row gives the `<span>` that holds its label. */
const SPAN = "[&>span:last-child]";

/**
 * Build a chip whose flex root wins `row` and holds the label, showing `characters`, in a `<span>`
 * that the root's `[&>span:last-child]:` classes give `span`, with the facts the capture measured of
 * the span.
 */
function buildSpan(
  row: string,
  span: string,
  measured: FixtureElement["measured"] = {},
  characters = "Label"
) {
  const classes = span
    .split(" ")
    .map((each) => `${SPAN}:${each}`)
    .join(" ");
  return buildLabelled(
    row,
    {
      text: "",
      carried: classes,
      children: [{ tag: "span", text: characters, textIndex: 0, fromParent: classes, measured }],
    },
    { ...LABEL, characters }
  );
}

/** The label's text layer, and whether the build drew it at all, which an absent truncation needs. */
async function truncationOf(build: ReturnType<typeof buildLabelled>) {
  const { variant, coverage } = await build;
  const text = textOf(variant?.root);
  return { drawn: text !== undefined, text, coverage };
}

describe("a label that ends in an ellipsis", () => {
  // Oracle: CSS Overflow 3 §3.2 and CSS Overflow 4 §4.2. In a block of a fixed width, `truncate`
  // keeps the text on one line and ends it in an ellipsis, and `line-clamp-2` ends it in one after its
  // second line. Figma's `textTruncation: "ENDING"` with `maxLines` cuts a text that fills its frame
  // the same way, and the kit writes both from the label's `truncation`. A one-line ellipsis needs the
  // capture's measurement that the box holds its first character and the ellipsis, as a 120px box
  // holds `B…`.
  //
  // Each axis takes its keyword from the declaration that wins its longhand, and beside a `hidden`,
  // `auto` or `scroll` axis a `visible` one computes to `auto` (CSS Overflow 3 §3). Chromium draws
  // these the way `overflow: hidden` draws them, as `overflow-truncation.chromium.test.ts` checks: the
  // ellipsis where either axis computes to anything but `visible`, and the clamp's cut where
  // `overflow-y` does. With both axes `visible` the line runs on past the box with no ellipsis. With
  // `overflow-y` `visible` beside an `overflow-x: clip`, which leaves it `visible`, Chromium still
  // clamps the box at two lines and ends the second in an ellipsis, but the lines after it show below
  // the box, which no Figma text that ends after two lines draws. With `overflow-x` `visible` beside
  // an `overflow-y: clip`, Chromium cuts the lines past the clamp but paints a long first word past
  // the box's right edge, where a Figma frame that clips cuts both axes, so the clamp maps only where
  // the inline axis clips too.
  it.each([
    ["truncate", { maxLines: 1 }],
    ["line-clamp-2", { maxLines: 2 }],
    ["overflow-visible overflow-x-hidden whitespace-nowrap text-ellipsis", { maxLines: 1 }],
    ["truncate overflow-x-visible", { maxLines: 1 }],
    ["overflow-x-clip whitespace-nowrap text-ellipsis", { maxLines: 1 }],
    ["overflow-x-scroll whitespace-nowrap text-ellipsis", { maxLines: 1 }],
    ["overflow-y-clip whitespace-nowrap text-ellipsis", { maxLines: 1 }],
    [
      "[display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2] overflow-visible overflow-y-hidden",
      { maxLines: 2 },
    ],
    ["line-clamp-2 overflow-y-visible", { maxLines: 2 }],
    ["line-clamp-2 overflow-visible overflow-y-clip", undefined],
    ["whitespace-nowrap text-ellipsis", undefined],
    ["line-clamp-2 overflow-visible overflow-x-clip", undefined],
  ])("truncates a label that fills a 120px block under %s as %o", async (classes, truncation) => {
    const { drawn, text } = await truncationOf(
      buildLabelled(`block w-[120px] ${classes}`, { measured: { ellipsisFits: true } })
    );
    expect([drawn, text?.truncation]).toEqual([true, truncation]);
  });

  // Oracle: as above. Under `overflow: visible clip` Chromium paints a long first word past the box's
  // right edge, which the clamp's frame would cut, so the clamp stays unmapped.
  it("leaves a clamp that clips only down unmapped", async () => {
    const { coverage } = await truncationOf(
      buildLabelled("block w-[120px] line-clamp-2 overflow-visible overflow-y-clip", {
        measured: { ellipsisFits: true },
      })
    );
    expect(
      notesOf(coverage, "line-clamp-2")
        .filter(([property]) => property === "-webkit-line-clamp")
        .map(([, outcome]) => outcome)
    ).toEqual(["unmapped"]);
  });

  // Oracle: Chromium and CSS Text 4 §3.1. `whitespace-pre` keeps a line break as written, so a text
  // that holds one sets two lines. In a 120px block under `overflow-x-hidden text-ellipsis` Chromium
  // ends the first line in an ellipsis and still paints "Second line" under it, which no Figma text
  // cut to one line draws, so the ellipsis stays unmapped.
  it("draws no one-line ellipsis for a text whose kept line break sets a second line", async () => {
    const twoLines: LabelManifest = { ...LABEL, characters: "First line that runs long\nSecond line" };
    const { drawn, text, coverage } = await truncationOf(
      buildCaptured(
        chip({ label: twoLines }),
        rest({
          slot: "chip",
          classes: `${TEXT_STYLE} block w-[120px] whitespace-pre overflow-x-hidden text-ellipsis`,
          text: twoLines.characters,
          measured: { ellipsisFits: true },
        }),
        FONT_SANS
      )
    );
    expect([
      drawn,
      text?.truncation,
      notesOf(coverage, "text-ellipsis").map(([, outcome]) => outcome),
    ]).toEqual([true, undefined, ["unmapped"]]);
  });

  // Oracle: Chromium and CSS Text 4 §3.1. A line break that ends the text starts no line after it, so
  // under `whitespace-pre` Chromium sets the text on one line and ends it in an ellipsis.
  it("ends a text in an ellipsis whose one kept line break trails it", async () => {
    const trailing: LabelManifest = { ...LABEL, characters: "First line that runs long\n" };
    const { text } = await truncationOf(
      buildLabelled(
        "block w-[120px] whitespace-pre overflow-x-hidden text-ellipsis",
        { text: trailing.characters, measured: { ellipsisFits: true } },
        trailing
      )
    );
    expect(text?.truncation).toEqual({ maxLines: 1 });
  });

  // Oracle: Chromium's rendering of `Dashboard` in 14px type under `truncate`, read on 2026-11-17 for
  // U3.5: in an 8px box it draws part of the `D`, in a 16px box `D` and part of the ellipsis, and in
  // 24px `D…`. It keeps the first character however narrow the box, where a Figma text that ends in
  // an ellipsis draws the ellipsis alone, as the collapsed Sidebar row drew `…` for a browser's `D`.
  // A box the capture did not measure with room for the first character and the ellipsis takes none.
  it("draws no ellipsis in a box the capture did not measure with room for its first character and the ellipsis", async () => {
    const { drawn, text, coverage } = await truncationOf(buildLabelled("block w-[8px] truncate"));
    expect([drawn, text?.truncation]).toEqual([true, undefined]);
    expect(notesOf(coverage, "truncate")).toContainEqual([
      "text-overflow",
      "unmapped",
      "the box has no room for its first character and the ellipsis, where Chromium draws both clipped at the box and a Figma text draws the ellipsis alone",
    ]);
  });

  // Oracle: CSS Overflow 3 and 4 and probe P7. A box that hugs its width grows to its `max-width` and
  // no further, so CSS wraps and clamps the label there, while a Figma text in a hugging frame keeps
  // its own width past the frame's limit, so the clamp and the limit stay unmapped.
  it("leaves a clamp in a box that hugs up to a max-width unmapped", async () => {
    const detail =
      "the box hugs its width up to its max-width, where CSS wraps or cuts off the label, and a text in a hugging frame keeps its own width";
    const { drawn, text, coverage } = await truncationOf(buildLabelled("w-fit max-w-[100px] line-clamp-2"));
    expect([drawn, text?.truncation]).toEqual([true, undefined]);
    expect(notesOf(coverage, "line-clamp-2")).toContainEqual(["-webkit-line-clamp", "unmapped", detail]);
    expect(notesOf(coverage, "max-w-[100px]")).toContainEqual(["max-width", "unmapped", detail]);
  });
});

/** Why a narrow label span's clip stays unmapped in a row that does not clip. */
const NARROW_SPAN =
  "the label's element clips its text at its own edge, where a label with no room for its ellipsis hugs its text, and the row does not clip it at that edge";

/** Why a label span's clip draws in a row that fills or clips it. */
const CLIPS = "the label's element clips its text at the room the row leaves it";

/** Why a label span's ellipsis drops where the span hugs its text. */
const HUGS = "the box hugs the label, so it never overflows";

/** Why a `visible` axis of a label span clips nothing. */
const VISIBLE_AXIS = "the axis it wins stays visible, which clips nothing";

/** Why a label span with an automatic minimum and no scroll container clips nothing. */
const KEEPS_WIDTH =
  "the label's element is no scroll container and keeps its automatic minimum width, which is its one line's, so it never overflows";

describe("a label in a span of its own", () => {
  // Oracle: CSS Overflow 3 §3. A label's `<span>` that hides its overflow clips its text at its own
  // edge, so in an 8px row Chromium draws part of the first character and nothing past the span. A
  // hugging Figma text keeps its whole width, and only a frame around it that clips cuts it off. With
  // no ellipsis to draw, the label hugs, so the span's clip draws only where the row's frame clips at
  // the span's end: a row that clips with no end padding, as the large collapsed Sidebar row. A row
  // that does not clip, or clips at a padding edge past the span, shows text Chromium hides.
  // `overflow-x-hidden` and `overflow-y-hidden` set the two axes `overflow-hidden` sets, so each
  // longhand reads as the shorthand does.
  it.each([
    ["flex w-[8px]", "truncate", [["truncate", "overflow", "unmapped", NARROW_SPAN]]],
    [
      "flex w-[8px] overflow-hidden pr-[4px]",
      "truncate",
      [["truncate", "overflow", "unmapped", NARROW_SPAN]],
    ],
    ["flex w-[8px] overflow-hidden", "truncate", [["truncate", "overflow", "literal", CLIPS]]],
    [
      "flex w-[8px] overflow-hidden",
      "overflow-x-hidden overflow-y-hidden whitespace-nowrap text-ellipsis",
      [
        ["overflow-x-hidden", "overflow-x", "literal", CLIPS],
        ["overflow-y-hidden", "overflow-y", "literal", CLIPS],
      ],
    ],
  ])("notes the clip of a narrow label span in a `%s` row under %s", async (row, span, notes) => {
    const { coverage } = await buildSpan(row, span);
    expect(
      notes.map(([className = "", property]) =>
        notesOf(coverage, `${SPAN}:${className}`).find((note) => note[0] === property)
      )
    ).toEqual(notes.map(([, ...note]) => note));
  });

  // Oracle: Chromium, read on 2026-12-02, and CSS Flexbox 1 §4.5 and §9.7. In a 120px flex row, a
  // label span that keeps its text on one line and ends it in an ellipsis shrinks to the room the row
  // leaves it only where its `flex-shrink` and its minimum width allow. A scroll container, as
  // `hidden` on either axis makes it, takes an automatic minimum of zero, and `min-width: 0` sets one;
  // `initial` and `unset` give `min-width` its initial `auto`. `clip` makes no scroll container, and
  // an intrinsic `min-width` is the line's own width, so there the span keeps its text's width and
  // draws it whole past the row's edge, even as a scroll container. A `flex-shrink` of 0 keeps it at
  // its text's width whatever its minimum. A span holding a 311px line in 14px Arial drew 120px wide
  // under `overflow-x: hidden`, `overflow-y: hidden`, `min-width: 0` beside `overflow-x: clip`, and
  // `min-width: initial` or `unset` beside `overflow: hidden`, and 311px wide under `overflow-x: clip`
  // alone, beside `min-width: max-content`, and beside `min-width: 0; flex-shrink: 0`, and under
  // `overflow: hidden; min-width: max-content`. A span keeping its text's width never overflows, so
  // its clip and its ellipsis draw nothing, and an `overflow-x: visible` beside an `overflow-y: clip`
  // stays `visible`, which clips nothing.
  it.each([
    ["overflow-x-hidden", { maxLines: 1 }, FILL, []],
    ["overflow-y-hidden", { maxLines: 1 }, FILL, []],
    ["overflow-x-clip min-w-0", { maxLines: 1 }, FILL, []],
    ["overflow-hidden min-w-[initial]", { maxLines: 1 }, FILL, []],
    ["overflow-hidden min-w-[unset]", { maxLines: 1 }, FILL, []],
    [
      "overflow-x-clip",
      undefined,
      HUG,
      [
        ["overflow-x-clip", "overflow-x", "dropped", KEEPS_WIDTH],
        ["text-ellipsis", "text-overflow", "dropped", HUGS],
      ],
    ],
    [
      "overflow-x-clip min-w-max",
      undefined,
      HUG,
      [
        [
          "overflow-x-clip",
          "overflow-x",
          "dropped",
          "the label's element keeps a min-width of its one line's width, so it never overflows",
        ],
      ],
    ],
    [
      "overflow-hidden min-w-max",
      undefined,
      HUG,
      [
        [
          "overflow-hidden",
          "overflow",
          "dropped",
          "the label's element keeps a min-width of its one line's width, so it never overflows",
        ],
      ],
    ],
    [
      "overflow-x-clip min-w-0 shrink-0",
      undefined,
      HUG,
      [
        [
          "overflow-x-clip",
          "overflow-x",
          "dropped",
          "the label's element does not shrink, so it keeps its one line's width and never overflows",
        ],
      ],
    ],
    [
      "overflow-x-visible overflow-y-clip",
      undefined,
      HUG,
      [
        ["overflow-x-visible", "overflow-x", "dropped", VISIBLE_AXIS],
        ["overflow-y-clip", "overflow-y", "dropped", KEEPS_WIDTH],
      ],
    ],
    // Chromium truncated a `w-full shrink-0` span at the row's 120px: its declared width, not its
    // text, sets its flex base size, so its `flex-shrink` of 0 keeps it at the row's width.
    ["w-full shrink-0 overflow-hidden", { maxLines: 1 }, FILL, []],
    // The span is the row's one item, so at a `flex-shrink` of 1 or more it takes the whole overflow
    // (CSS Flexbox 1 §9.7): Chromium drew a `shrink-[2]` span 120px wide with an ellipsis. `initial` is
    // the property's initial value, 1.
    ["shrink-[2] overflow-hidden", { maxLines: 1 }, FILL, []],
    ["[flex-shrink:initial] overflow-hidden", { maxLines: 1 }, FILL, []],
    ["[flex:initial] overflow-hidden", { maxLines: 1 }, FILL, []],
  ])("sizes a label span in a 120px row under %s", async (overflow, truncation, horizontal, notes) => {
    const { variant, coverage } = await buildSpan(
      "flex w-[120px]",
      `${overflow} whitespace-nowrap text-ellipsis`,
      {
        ellipsisFits: true,
      }
    );
    const text = textOf(variant?.root);
    expect([
      text?.truncation,
      text?.sizing.horizontal,
      notes.map(([className = "", property]) =>
        notesOf(coverage, `${SPAN}:${className}`).find((note) => note[0] === property)
      ),
    ]).toEqual([truncation, horizontal, notes.map(([, ...note]) => note)]);
  });

  // Oracle: Chromium, read on 2026-12-02, and CSS Flexbox 1 §9.7. A span that wraps its text but
  // does not shrink keeps its flex base size, its text's one line, so Chromium drew a 311px line in
  // the 120px row on one line.
  it("keeps a wrapping label span that does not shrink on one line", async () => {
    const { drawn, text } = await truncationOf(buildSpan("flex w-[120px]", "shrink-0"));
    expect([drawn, text?.sizing.horizontal, text?.truncation]).toEqual([true, HUG, undefined]);
  });

  // Oracle: Chromium, as above, and the coverage contract. A `min-width` of 200px held the span at
  // 200px in the 120px row, and a `max-width` of 60px cut it off at 60px with an ellipsis, with or
  // without `flex-shrink: 0`, which
  // neither a filling nor a hugging text draws. Chromium reads `overflow-x: overlay` as `auto`, a
  // keyword the build does not read, so it cannot tell whether the span clips or shrinks. The span's
  // layout stays unmapped in each.
  it.each([
    [
      "overflow-x-clip min-w-[200px]",
      ["overflow-x-clip", "overflow-x"],
      "the label's element keeps its text on one line at a min-width of a length, which holds it at that length where the row leaves it less room, where a text that fills the room or hugs its own width would not",
    ],
    [
      "overflow-x-clip max-w-[60px] shrink-0",
      ["overflow-x-clip", "overflow-x"],
      "the label's element stops at a max-width, which cuts its text off where a text that fills the room or hugs its own width would not",
    ],
    [
      "overflow-x-clip max-w-[60px]",
      ["overflow-x-clip", "overflow-x"],
      "the label's element stops at a max-width, which cuts its text off where a text that fills the room or hugs its own width would not",
    ],
    [
      "[overflow-x:overlay]",
      ["[overflow-x:overlay]", "overflow-x"],
      "the build reads no overflow keyword from the declaration that wins an axis of the label's element, so it cannot tell whether the element clips or shrinks",
    ],
    // Chromium kept the span at its text's 336px under `flex-[0_1_auto] shrink-0 min-w-0`, where the
    // later `shrink-0` won, but the capture keeps `flex` beside its longhands with no order, so the
    // build cannot tell which won.
    [
      "flex-[0_1_auto] shrink-0 min-w-0 overflow-x-clip",
      ["overflow-x-clip", "overflow-x"],
      "the build reads no flex factors from the label's element, whose `flex` and longhands disagree or hold a value it does not parse, so it cannot tell whether the element shrinks",
    ],
    // Chromium drew a `shrink-[0.5]` span 258.06px wide, sharing the row's overflow with no other layer
    // at half the rate, where a text that fills the room would end at the row's 120px.
    [
      "shrink-[0.5] overflow-x-hidden",
      ["overflow-x-hidden", "overflow-x"],
      "the label's element shrinks by a factor between 0 and 1, which leaves it a width between the room and its text's, where a text that fills the room or hugs its own width would not",
    ],
  ])(
    "leaves the layout of a label span in a 120px row unmapped under %s",
    async (overflow, [className, property], detail) => {
      const { drawn, coverage } = await truncationOf(
        buildSpan("flex w-[120px]", `${overflow} whitespace-nowrap text-ellipsis`, { ellipsisFits: true })
      );
      expect([drawn, notesOf(coverage, `${SPAN}:${className}`).find((note) => note[0] === property)]).toEqual(
        [true, [property, "unmapped", detail]]
      );
    }
  );

  // Oracle: CSS Text 3 §4.1.1. Under the span's own `white-space: pre` Chromium renders both spaces and
  // the line break the span's text holds, so the label shows them as written, wherever the span's
  // layout stays unmapped: under a `max-width`, or at a `flex-shrink` between 0 and 1.
  it.each([
    ["inline-flex", "max-w-[60px] whitespace-pre"],
    ["flex w-[120px]", "shrink-[0.5] whitespace-pre"],
  ])("shows the white space a label span keeps in a `%s` row under %s", async (row, span) => {
    const characters = "First  line\nSecond line";
    const { drawn, text } = await truncationOf(buildSpan(row, span, {}, characters));
    expect([drawn, text?.characters]).toEqual([true, characters]);
  });

  // Oracle: CSS Overflow 3 §3 and CSS Text 4 §3.1. Under `white-space: pre` a span holding a line
  // break sets two lines, so it draws no one-line ellipsis, and in an 8px row it still clips both
  // lines at its own edge. The label hugs its text, which shows past the span where the row does not
  // clip, so the span's clip stays unmapped.
  it("leaves the clip of a narrow span that sets two lines unmapped", async () => {
    const { text, coverage } = await truncationOf(
      buildSpan("flex w-[8px]", "whitespace-pre overflow-hidden text-ellipsis", {}, "First\nSecond")
    );
    expect([
      text?.truncation,
      notesOf(coverage, `${SPAN}:overflow-hidden`).find((note) => note[0] === "overflow"),
    ]).toEqual([undefined, ["overflow", "unmapped", NARROW_SPAN]]);
  });

  // Oracle: Chromium. In an `inline-flex` row with no cap, a span under `max-w-[60px]` stops at 60px
  // and ends its text there in an ellipsis, which a text hugging its own width does not draw.
  it("leaves the layout of a label span under a max-width in an uncapped row unmapped", async () => {
    const { drawn, coverage } = await truncationOf(
      buildSpan("inline-flex", "max-w-[60px] overflow-x-clip whitespace-nowrap text-ellipsis", {
        ellipsisFits: true,
      })
    );
    expect([
      drawn,
      notesOf(coverage, `${SPAN}:overflow-x-clip`).find((note) => note[0] === "overflow-x"),
    ]).toEqual([
      true,
      [
        "overflow-x",
        "unmapped",
        "the label's element stops at a max-width, which cuts its text off where a text that fills the room or hugs its own width would not",
      ],
    ]);
  });
});
