import * as Result from "effect/Result";
import { describe, expect, it } from "vitest";

import { proseSections } from "../scripts/lib/prose-page.ts";
import type { ProsePageInput } from "../scripts/lib/prose-page.ts";

// The pair rules of `do-and-dont-pairs.ts`, read through `proseSections`, because the twin it prints
// is the contract the pair module serves. Each test writes the page's text and its demo's source.
const input: ProsePageInput = {
  source: "",
  page: { href: "/handbook/widgets", label: "Widgets", description: "How widgets work." },
  label: "widgets/page.mdx",
  leadLine: null,
  readDemo: () => null,
  dataElements: new Map(),
  sectionElements: new Map(),
};

describe("a comparison demo paired with its list", () => {
  /** A demo file of one Do case and one Don't case, each a direct child of the grid. */
  const PAIR_DEMO = [
    "export function PairDemo() {",
    "  return (",
    "    <DoDontGrid>",
    '      <DoDontCard tone="do">',
    "        <Button>Confirm move</Button>",
    "      </DoDontCard>",
    '      <DoDontCard tone="dont">',
    "        <Button>OK</Button>",
    "      </DoDontCard>",
    "    </DoDontGrid>",
    "  );",
    "}",
  ].join("\n");

  const DEMO = [
    "<Demo",
    '  page="/handbook/widgets"',
    '  id="pair-demo"',
    '  title="A label"',
    "  level={3}",
    '  file="pair-demo.tsx">',
    "  <PairDemo />",
    "</Demo>",
  ];

  /** The demo's section as the twin prints it, written out by hand. */
  const DEMO_SECTION = ["### A label", "", "Source: `demos/pair-demo.tsx`", "", "```tsx", PAIR_DEMO, "```"];

  /** The sections of a page whose body, from line 3, is these lines, with `demo` as the demo's source. */
  const read = (lines: readonly string[], demo = PAIR_DEMO) =>
    proseSections({
      ...input,
      source: `<DocsPage href="/handbook/widgets">\n\n${lines.join("\n")}\n\n</DocsPage>\n`,
      readDemo: ({ file }) =>
        file === "pair-demo.tsx" ? { sourcePath: "demos/pair-demo.tsx", source: demo } : null,
    });

  /** A section holding one pair: the list, then the demo, as a pattern writes them. */
  const pair = (list: readonly string[], demo: readonly string[] = DEMO) => [
    '<h2 id="pairs">Pairs</h2>',
    "",
    "<DoAndDont>",
    "",
    ...list,
    "",
    ...demo,
    "",
    "</DoAndDont>",
  ];

  /** A section holding one pair: the demo, then the list, as a Guidelines page writes them. */
  const demoFirst = (list: readonly string[]) => [
    '<h2 id="pairs">Pairs</h2>',
    "",
    "<DoAndDont>",
    "",
    ...DEMO,
    "",
    ...list,
    "",
    "</DoAndDont>",
  ];

  // Unit under test: proseSections. Oracle: the sections below, written out by hand. The twin prints
  // the page as if `<DoAndDont>` were not there: the tag lines and the blank line beside each go,
  // and every other line, lists included, prints as written.
  it.each([
    {
      page: "a list and then its demo, as a pattern writes them",
      lines: [
        '<h2 id="do-and-dont">Do and don\'t</h2>',
        "",
        "<DoAndDont>",
        "",
        "- Do name the action.",
        "- Don't write OK.",
        "",
        ...DEMO,
        "",
        "</DoAndDont>",
        "",
        '<h2 id="after">After</h2>',
        "",
        "Text.",
      ],
      sections: [
        "## Do and don't\n\n- Do name the action.\n- Don't write OK.",
        DEMO_SECTION.join("\n"),
        "## After\n\nText.",
      ],
    },
    {
      page: "a demo and then its list, with a list of rules in another bullet after it",
      lines: [
        '<h2 id="write-the-label">Write the label</h2>',
        "",
        "<DoAndDont>",
        "",
        ...DEMO,
        "",
        "- **Do.** A verb and its object.",
        "- **Don't.** A bare OK.",
        "",
        "</DoAndDont>",
        "",
        "* Keep it short.",
        "",
        "More in [Theming](/foundations/theming).",
      ],
      sections: [
        "## Write the label",
        [
          ...DEMO_SECTION,
          "",
          "- **Do.** A verb and its object.",
          "- **Don't.** A bare OK.",
          "",
          "* Keep it short.",
          "",
          "More in [Theming](/foundations/theming).",
        ].join("\n"),
      ],
    },
    {
      page: "a list of rules right before a pair that opens with its list",
      lines: [
        '<h2 id="write-it">Write it</h2>',
        "",
        "- Keep it short.",
        "",
        "<DoAndDont>",
        "",
        "- Do name the action.",
        "- Don't write OK.",
        "",
        ...DEMO,
        "",
        "</DoAndDont>",
      ],
      sections: [
        "## Write it\n\n- Keep it short.\n\n- Do name the action.\n- Don't write OK.",
        DEMO_SECTION.join("\n"),
      ],
    },
    {
      page: "a list whose first words after the lead word sit in a link and in emphasis",
      lines: demoFirst(["- Do [name the action](/foundations/theming).", "- **Don't.** _write_ OK."]),
      sections: [
        "## Pairs",
        [
          ...DEMO_SECTION,
          "",
          "- Do [name the action](/foundations/theming).",
          "- **Don't.** _write_ OK.",
        ].join("\n"),
      ],
    },
  ])("prints $page as written, without the element's tag lines", ({ lines, sections }) => {
    const printed = Result.getOrThrow(read(lines)).slice(1);
    expect(printed.map(({ markdown }) => markdown)).toEqual(sections);
  });

  it("names the page's own line in a failure after a pair", () => {
    // Unit under test: proseSections. Oracle: the page's line numbers, counted by hand. The body
    // starts on line 3, the pair takes lines 3 to 19, and the element stands on line 21, which the
    // failure names although the reader read the text with the pair's tag lines cut.
    const result = read([...pair(["- Do name the action.", "- Don't write OK."]), "", "<Widget />"]);
    expect(Result.isFailure(result) ? result.failure.message : "no problem").toBe(
      "widgets/page.mdx: line 21 renders <Widget />, which has no markdown"
    );
  });

  const grid = (cards: string) =>
    [
      "export function PairDemo() {",
      "  return (",
      "    <DoDontGrid>",
      cards,
      "    </DoDontGrid>",
      "  );",
      "}",
    ].join("\n");
  const DO_CARD = '      <DoDontCard tone="do">Confirm move</DoDontCard>';
  const DONT_CARD = '      <DoDontCard tone="dont">OK</DoDontCard>';
  const LIST = ["- Do name the action.", "- Don't write OK."];

  // Unit under test: proseSections. Oracle: the hand-written rule each page breaks, a page the site
  // would caption differently from the list its twin prints.
  it.each([
    {
      mismatch: "a list with fewer items than the demo has cards",
      lines: pair(["- Do name the action."]),
      demo: PAIR_DEMO,
      reason: "line 7 lists 1 items for the 2 DoDontCard cases in pair-demo.tsx",
    },
    {
      mismatch: "a list with more items than the demo has cards",
      lines: pair([...LIST, "- Do name it again."]),
      demo: PAIR_DEMO,
      reason: "line 7 lists 3 items for the 2 DoDontCard cases in pair-demo.tsx",
    },
    {
      mismatch: "an item whose lead word names the other card's tone",
      lines: pair(["- **Don't.** A bare OK.", "- **Do.** A verb and its object."]),
      demo: PAIR_DEMO,
      reason: "line 7 opens with Don't, but card 1 in pair-demo.tsx is a Do case",
    },
    {
      mismatch: "cards that do not pair each Do with a Don't",
      lines: pair(["- Name the action.", "- Write OK."]),
      demo: PAIR_DEMO.replace('tone="dont"', 'tone="do"'),
      reason:
        "renders the DoDontCard cases of pair-demo.tsx as Do, Do; order them Do, Don't, pair after pair",
    },
    {
      mismatch: "a numbered list",
      lines: pair(["1. Do name the action.", "2. Don't write OK."]),
      demo: PAIR_DEMO,
      reason: "line 7 numbers the list of cases",
    },
    {
      mismatch: "a list with a blank line between its items",
      lines: pair(["- Do name the action.", "", "- Don't write OK."]),
      demo: PAIR_DEMO,
      reason: "line 7 separates the cases with blank lines",
    },
    {
      mismatch: "an item that holds a list of its own",
      lines: pair(["- Do name the action.", "  - Then confirm it.", "- Don't write OK."]),
      demo: PAIR_DEMO,
      reason: "line 7 holds more than one block in a case",
    },
    {
      mismatch: "a lead word followed by code",
      lines: pair(["- Do `name` the action.", "- Don't write OK."]),
      demo: PAIR_DEMO,
      reason: "line 7 follows its lead word with something other than a word",
    },
    {
      mismatch: "cards inside a fragment",
      lines: pair(LIST),
      demo: grid(`      <>\n${DO_CARD}\n${DONT_CARD}\n      </>`),
      reason: "renders something other than a DoDontCard",
    },
    {
      mismatch: "cards a component of the file renders",
      lines: pair(LIST),
      demo: `${grid("      <Pair />")}\nfunction Pair() {\n  return (\n    <>\n${DO_CARD}\n${DONT_CARD}\n    </>\n  );\n}`,
      reason: "renders something other than a DoDontCard",
    },
    {
      mismatch: "a second grid",
      lines: pair(LIST),
      demo: `${grid(DO_CARD)}\nexport function More() {\n  return <DoDontGrid>\n${DONT_CARD}\n  </DoDontGrid>;\n}`,
      reason: "renders 2 DoDontGrid elements in pair-demo.tsx",
    },
    {
      mismatch: "a paired demo at level 2",
      lines: pair(
        LIST,
        DEMO.map((line) => (line === "  level={3}" ? "  level={2}" : line))
      ),
      demo: PAIR_DEMO,
      reason: "gives a paired <Demo> a level other than level={3}",
    },
    {
      mismatch: "a comparison demo outside <DoAndDont>",
      lines: ['<h2 id="pairs">Pairs</h2>', "", ...LIST, "", ...DEMO],
      demo: PAIR_DEMO,
      reason: "line 8 renders the comparison demo pair-demo.tsx outside a <DoAndDont>",
    },
    {
      // The cut would leave the text against the list, which then reads it as part of its last item.
      mismatch: "text directly under the closing tag",
      lines: [...demoFirst(LIST), "Text right after."],
      demo: PAIR_DEMO,
      reason: "line 19 writes a <DoAndDont> tag beside other text",
    },
    {
      mismatch: "a heading directly under the closing tag",
      lines: [...demoFirst(LIST), '<h2 id="after">After</h2>'],
      demo: PAIR_DEMO,
      reason: "line 19 writes a <DoAndDont> tag beside other text",
    },
    {
      // The cut would leave the block under the list, which then reads it as part of its last item.
      mismatch: "a block indented four spaces after the closing tag",
      lines: [...demoFirst(LIST), "", "    Some text here."],
      demo: PAIR_DEMO,
      reason: "line 19 writes a <DoAndDont> tag beside other text",
    },
    {
      mismatch: "a block indented a tab after the closing tag",
      lines: [...demoFirst(LIST), "", "\tSome text here."],
      demo: PAIR_DEMO,
      reason: "line 19 writes a <DoAndDont> tag beside other text",
    },
    {
      mismatch: "an opening tag that shares its line with the demo",
      lines: [
        '<h2 id="pairs">Pairs</h2>',
        "",
        `<DoAndDont>${DEMO[0] ?? ""}`,
        ...DEMO.slice(1),
        "",
        ...LIST,
        "",
        "</DoAndDont>",
      ],
      demo: PAIR_DEMO,
      reason: "line 5 writes a <DoAndDont> tag beside other text",
    },
    {
      mismatch: "a bullet directly above the opening tag",
      lines: ['<h2 id="pairs">Pairs</h2>', "", "- Keep it short.", ...demoFirst(LIST).slice(2)],
      demo: PAIR_DEMO,
      reason: "line 6 writes a <DoAndDont> tag beside other text",
    },
    {
      mismatch: "an attribute on <DoAndDont>",
      lines: pair(LIST).map((line) => (line === "<DoAndDont>" ? '<DoAndDont id="cases">' : line)),
      demo: PAIR_DEMO,
      reason: "line 5 wraps other content in <DoAndDont>",
    },
    {
      mismatch: "a paragraph beside the list and the demo",
      lines: [
        '<h2 id="pairs">Pairs</h2>',
        "",
        "<DoAndDont>",
        "",
        ...LIST,
        "",
        "Then the demo.",
        "",
        ...DEMO,
        "",
        "</DoAndDont>",
      ],
      demo: PAIR_DEMO,
      reason: "line 5 wraps other content in <DoAndDont>",
    },
    {
      mismatch: "a paired demo that renders no cards",
      lines: pair(LIST),
      demo: "export function PairDemo() {\n  return <Button>OK</Button>;\n}",
      reason: "line 10 pairs the demo pair-demo.tsx, which renders no DoDontGrid of DoDontCard cases",
    },
    {
      mismatch: "a Do card with no Don't card after it",
      lines: pair([...LIST, "- Do name it again."]),
      demo: grid(`${DO_CARD}\n${DONT_CARD}\n${DO_CARD}`),
      reason: "renders the DoDontCard cases of pair-demo.tsx as Do, Don't, Do",
    },
    {
      mismatch: "a card outside the grid",
      lines: pair(LIST),
      demo: `${grid(`${DO_CARD}\n${DONT_CARD}`)}\nexport function Stray() {\n  return <DoDontCard tone="do">Again</DoDontCard>;\n}`,
      reason: "renders a DoDontCard outside its DoDontGrid in pair-demo.tsx",
    },
    {
      mismatch: "an item that holds its lead word alone",
      lines: pair(["- Do", "- Don't write OK."]),
      demo: PAIR_DEMO,
      reason: "line 7 holds its lead word alone",
    },
    {
      mismatch: "a bold lead word followed by code",
      lines: pair(["- **Do.** `name` the action.", "- **Don't.** A bare OK."]),
      demo: PAIR_DEMO,
      reason: "line 7 follows its lead word with something other than a word",
    },
    {
      mismatch: "a task-list item",
      lines: pair(["- [ ] Do name the action.", "- Don't write OK."]),
      demo: PAIR_DEMO,
      reason: "line 7 writes a case as a task-list item",
    },
  ])("fails $mismatch", ({ lines, demo, reason }) => {
    const result = read(lines, demo);
    expect(Result.isFailure(result) ? result.failure.message : "no problem").toContain(reason);
  });

  it('reads cards the formatter separates with {" "} as the grid numbers them', () => {
    // Unit under test: proseSections. Oracle: `DoDontGrid` numbers its element children only, so a
    // `{" "}` between two cards, which oxfmt writes when they do not fit on one line, is no case.
    const result = read(pair(LIST), grid(`${DO_CARD}{" "}\n${DONT_CARD}`));
    expect(Result.isFailure(result) ? result.failure.message : "no problem").toBe("no problem");
  });
});
