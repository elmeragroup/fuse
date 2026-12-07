import { describe, expect, it } from "vitest";

import type { CatalogDocument } from "@elmeragroup/docs-catalog";

import { buildIndex, search } from "../src/search.ts";
import { catalog } from "./fixtures.ts";

// Unit under test: the search ranking. Oracle: hand-written expectations over the fixture
// catalog. A query that names a page lands on its lead section, the words beyond the title pick
// the section, a word that asks for the API picks an API part, and equal scores keep catalog order.

const index = buildIndex(catalog.documents);

const hrefs = (query: string, limit = 8) => search(index, query, limit).hits.map((hit) => hit.href);

/** A page with one section per markdown body, each under a heading of its own. */
function page(href: string, ...bodies: readonly string[]): CatalogDocument {
  return {
    href,
    title: href.slice(1),
    group: "Components",
    kind: "reference",
    description: "",
    keywords: [],
    reexports: [],
    sections: bodies.map((body, at) => ({
      id: `part-${String(at + 1)}`,
      depth: 2,
      markdown: `## Part ${String(at + 1)}\n\n${body}`,
    })),
  };
}

/** A page with a title and its sections, each as its id and markdown, at the heading's depth. */
function titled(
  href: string,
  title: string,
  ...sections: readonly (readonly [string, string])[]
): CatalogDocument {
  return {
    ...page(href),
    title,
    sections: sections.map(([id, markdown]) => ({ id, depth: markdown.startsWith("###") ? 3 : 2, markdown })),
  };
}

describe("search", () => {
  it("lands on the lead section of the page a query names", () => {
    expect(hrefs("select", 1)).toEqual(["/components/select#overview"]);
  });

  it("picks the section that matches the words beyond the title", () => {
    expect(hrefs("button pending", 1)).toEqual(["/components/button#pending"]);
    expect(hrefs("button disabled", 1)).toEqual(["/components/button#disabled"]);
  });

  it("picks an API part when the query asks for a prop", () => {
    expect(hrefs("button pending prop", 1)).toEqual(["/components/button#api-button"]);
    expect(hrefs("select onValueChange", 1)).toEqual(["/components/select#api-select-root"]);
  });

  it("finds a page from a description in other forms of its words", () => {
    expect(hrefs("picking options from lists", 1)).toEqual(["/components/select#overview"]);
  });

  it("finds the quick start for setting up, though it has no sections", () => {
    expect(hrefs("how do I set up fuse", 1)).toEqual(["/quick-start"]);
  });

  it("returns one hit per page and nothing for a query without terms", () => {
    expect(hrefs("button")).toEqual(["/components/button#overview"]);
    expect(hrefs("the and of")).toEqual([]);
  });

  it("keeps catalog order between pages that score the same", () => {
    const twin = (href: string): CatalogDocument => ({
      href,
      title: "Twin",
      group: "Components",
      kind: "reference",
      description: "Same text.",
      keywords: [],
      reexports: [],
      sections: [{ id: "overview", depth: 2, markdown: "# Twin\n\nSame text." }],
    });
    const twins = buildIndex([twin("/b"), twin("/a")]);
    expect(search(twins, "twin", 2).hits.map((hit) => hit.href)).toEqual(["/b#overview", "/a#overview"]);
  });

  it("shows a title with the section heading and an excerpt around the match", () => {
    expect(search(index, "button disabled", 1).hits).toEqual([
      {
        title: "Button › Disabled",
        href: "/components/button#disabled",
        excerpt: "A disabled button ignores presses.",
        missing: [],
      },
    ]);
  });

  it.each([
    { query: "Pending Buttons with themes", href: "/components/button#pending", missing: ["themes"] },
    { query: "button getting started", href: "/components/button#overview", missing: ["getting started"] },
    { query: "set up a kanban board", href: "/quick-start", missing: ["kanban", "board"] },
    { query: "set up/kanban", href: "/quick-start", missing: ["kanban"] },
    { query: "button café?", href: "/components/button#overview", missing: ["café"] },
    {
      query: "button GETTING STARTED getting started",
      href: "/components/button#overview",
      missing: ["GETTING STARTED"],
    },
  ])("names the words $missing, as written, that the hit for $query lacks", ({ query, href, missing }) => {
    const hit = search(index, query, 8).hits.find((candidate) => candidate.href === href);
    expect(hit?.missing).toEqual(missing);
  });

  it("counts a part name among a page's keywords as held", () => {
    const gauge: CatalogDocument = {
      href: "/gauge",
      title: "Gauge",
      group: "Components",
      kind: "reference",
      description: "",
      keywords: ["Gauge.Needle"],
      reexports: [],
      sections: [{ id: "overview", depth: 2, markdown: "# Gauge\n\nShows a dial." }],
    };
    expect(search(buildIndex([gauge]), "Gauge.Needle dial", 1).hits).toMatchObject([
      { href: "/gauge#overview", missing: [] },
    ]);
  });

  it("tells whether a page beyond the limit holds every word", () => {
    // Needle ranks first on its title, and only Sewing holds "thread".
    const needle: CatalogDocument = { ...page("/needle", "Sharp."), title: "Needle" };
    const sewing = page("/sewing", "A needle pulls the thread.");
    const { hits, anyPageHoldsAll } = search(buildIndex([needle, sewing]), "needle thread", 1);
    expect({ hits: hits.map((hit) => [hit.href, hit.missing]), anyPageHoldsAll }).toEqual({
      hits: [["/needle#part-1", ["thread"]]],
      anyPageHoldsAll: true,
    });
  });

  it.each([
    { query: "frosted tooltip", href: "/chart#frosted-tooltip" },
    { query: "inline text", href: "/span#part-1" },
  ])("ranks a title with a heading or description that holds all of $query first", ({ query, href }) => {
    // Tooltip's title holds one word. Chart's demo heading and Text Field's holds the rest, and
    // Span's description holds the whole query.
    const tooltip: CatalogDocument = { ...page("/tooltip", "A tooltip shows a label."), title: "Tooltip" };
    const chart: CatalogDocument = {
      ...page("/chart", "Plots data."),
      title: "Chart",
      sections: [
        { id: "overview", depth: 2, markdown: "# Chart\n\nPlots data." },
        { id: "frosted-tooltip", depth: 2, markdown: "## Frosted tooltip\n\nBlurs what is behind it." },
      ],
    };
    const span: CatalogDocument = {
      ...page("/span", "Wraps a run."),
      title: "Span",
      description: "Inline text.",
    };
    const textField: CatalogDocument = {
      ...page("/text-field", "Takes a value."),
      title: "Text Field",
      sections: [
        { id: "overview", depth: 2, markdown: "# Text Field\n\nTakes a value." },
        { id: "inline", depth: 2, markdown: "## Inline\n\nSits in a sentence." },
      ],
    };
    const pages = buildIndex([tooltip, chart, textField, span]);
    expect(search(pages, query, 1).hits.map((hit) => hit.href)).toEqual([href]);
  });

  it.each([
    { query: "AreaChart.Marker", href: "/chart#api-chart-marker" },
    { query: "AreaChart.Marker stacked", href: "/area-chart#stacked" },
    { query: "AreaChart.Line", href: "/area-chart#overview" },
  ])("lands $query on the section the catalog names for a re-export written alone", ({ query, href }) => {
    // The catalog names Chart's marker section for `AreaChart.Marker` and nothing for
    // `AreaChart.Line`, so that name stays on Area Chart though Chart documents a `Chart.Line`.
    // With another word, only Area Chart's demo holds both.
    const chart = titled(
      "/chart",
      "Chart",
      ["overview", "# Chart\n\nPlots data."],
      ["api-chart-marker", "### Chart.Marker\n\nDraws a mark at a point."],
      ["api-chart-line", "### Chart.Line\n\nDraws a series."]
    );
    const areaChart: CatalogDocument = {
      ...titled(
        "/area-chart",
        "Area Chart",
        ["overview", "# Area Chart\n\nFills under a series."],
        ["stacked", "## Stacked\n\nPuts one series on another, with a marker."]
      ),
      keywords: ["AreaChart.Marker", "AreaChart.Line"],
      reexports: [{ name: "AreaChart.Marker", href: "/chart", section: "api-chart-marker" }],
    };
    expect(search(buildIndex([areaChart, chart]), query, 1).hits.map((hit) => hit.href)).toEqual([href]);
  });

  it("reads a page's name written as an identifier as its title, so the topic picks the section", () => {
    const buttonGroup: CatalogDocument = {
      ...page("/button-group", "Groups buttons."),
      title: "Button Group",
      sections: [
        { id: "overview", depth: 2, markdown: "# Button Group\n\nGroups buttons." },
        { id: "vertical", depth: 2, markdown: "## Vertical\n\nStacks the buttons in a column." },
        {
          id: "api-buttongroup-root",
          depth: 3,
          markdown: "### ButtonGroup.Root\n\n`ButtonGroup` lays buttons out horizontal or vertical.",
        },
      ],
    };
    expect(search(buildIndex([buttonGroup]), "ButtonGroup vertical", 1).hits.map((hit) => hit.href)).toEqual([
      "/button-group#vertical",
    ]);
  });

  it.each([
    // The title's credit for `DataTable` goes only to a section that holds the other words, so the
    // column toggle, which does, outranks the resize handle, which spells `DataTable` but lacks "hide".
    {
      query: "DataTable hide column",
      href: "/data-table#api-datatable-columntoggle",
      page: titled(
        "/data-table",
        "Data Table",
        ["overview", "# Data Table\n\nShows rows."],
        [
          "api-datatable-resizehandle",
          "### DataTable.ResizeHandle\n\nDrag it to resize a column of a `DataTable`.",
        ],
        [
          "api-datatable-columntoggle",
          "### DataTable.ColumnToggle\n\nA menu that shows or hides each column.",
        ]
      ),
    },
    // Both parts hold every word, and only the field's prose spells `DateRangePicker`. The
    // heading `DateRangePicker.StartInput` only opens a part's name, so it spells nothing.
    {
      query: "DateRangePicker start day name",
      href: "/date-range-picker#api-daterangepickerfield",
      page: titled(
        "/date-range-picker",
        "Date Range Picker",
        ["overview", "# Date Range Picker\n\nPicks a range."],
        [
          "api-daterangepickerfield",
          "### DateRangePickerField\n\nA labeled `DateRangePicker` with its description and error, which the field wires to the inputs. `firstDayOfWeek` sets the start day, and the locale gives each day its name.",
        ],
        [
          "api-daterangepicker-startinput",
          "### DateRangePicker.StartInput\n\nThe start input. Each day segment reads its name.",
        ]
      ),
    },
    // The demo's heading holds both words. The part's heading holds one, and its prose holds both
    // more often.
    {
      query: "Halo dots",
      href: "/chart#halo-dots",
      page: titled(
        "/chart",
        "Chart",
        ["overview", "# Chart\n\nPlots data."],
        ["halo-dots", "## Halo dots\n\nRings each point."],
        [
          "api-chart-dots",
          "### Chart.Dots\n\n| Prop | Description |\n| --- | --- |\n| `halo` | Draws a halo around the dots. |\n| `haloSize` | The halo's width around the dots. |\n| `haloOpacity` | How opaque the dots' halo is. |\n| `haloColor` | The dots' halo color. |",
        ]
      ),
    },
  ])("lands $query on the section that answers it among the page's sections", ({ query, href, page }) => {
    expect(search(buildIndex([page]), query, 1).hits.map((hit) => hit.href)).toEqual([href]);
  });

  it.each([
    // Button's title is in the query and its part holds "label". Popover Info Button's demo
    // heading holds the rest, but the query does not name that page. The heading of Action Bar's
    // part `ActionBar.ButtonLabel` holds both words and more, so it does not state the query.
    // Button keeps the lead its title gives it.
    { query: "button label", href: "/button#api-button" },
    // Toggle Group's title and description hold both words, which outranks Button's part
    // holding "set" for a query that names Button.
    { query: "set button", href: "/toggle-group#overview" },
    // Button Group's title spells `ButtonGroup`, so it holds the identifier as much as Toggle
    // Group's prose does, and its "Vertical" demo holds the rest.
    { query: "ButtonGroup vertical", href: "/button-group#vertical" },
    // A heading counts as holding an identifier, so the section named "TanStack Start"
    // outranks Data Table, whose lead section names TanStack in its prose.
    { query: "TanStack Start", href: "/theming#tanstack-start" },
    // The written word "theme" names Theming, whose section holds the rest. Glued into
    // `themeSET`, it names no page, and Fonts, whose description holds two of the words, leads.
    { query: "theme set brand", href: "/theming#brand-palettes" },
    { query: "themeSET brand", href: "/fonts#overview" },
    // Frame's demo heading holds the whole query, which outranks Collapsible, which the query
    // names by one word and whose tokens hold "panels".
    { query: "Collapsible panels", href: "/frame#collapsible-panels" },
    // Button Group's demo heading holds both words in the other order, so it does not state the
    // query, and Separator, which the query names, keeps its lead.
    { query: "separator horizontal", href: "/separator#api-separator" },
    { query: "Horizontal separator", href: "/button-group#horizontal-separator" },
    // The query names Show, but no section of Show holds "trail" or "ancestors", and Breadcrumb's
    // description holds both.
    { query: "show trail ancestors", href: "/breadcrumb#overview" },
  ])("ranks the page that answers $query first", ({ query, href }) => {
    const pages = buildIndex([
      titled("/data-table", "Data Table", ["overview", "# Data Table\n\nBuilt on TanStack Table."]),
      titled(
        "/popover-info-button",
        "Popover Info Button",
        ["overview", "# Popover Info Button\n\nOpens a popover."],
        ["label", "## Label\n\nNames the popover."]
      ),
      titled(
        "/button",
        "Button",
        ["overview", "# Button\n\nTriggers an action."],
        [
          "api-button",
          "### Button\n\n| Prop | Description |\n| --- | --- |\n| `aria-label` | The label a screen reader announces. Set it on an icon-only button. |",
        ]
      ),
      {
        ...titled(
          "/toggle-group",
          "Toggle Group",
          ["overview", "# Toggle Group\n\nA set of buttons that toggle."],
          ["api-togglegroup", "### ToggleGroup\n\nUnlike `ButtonGroup`, it can stack vertical."]
        ),
        description: "A set of buttons that toggle.",
      },
      titled(
        "/button-group",
        "Button Group",
        ["overview", "# Button Group\n\nGroups buttons."],
        ["vertical", "## Vertical\n\nStacks the segments in a column."],
        ["horizontal-separator", "## Horizontal separator\n\nDivides the buttons in a row."]
      ),
      titled(
        "/separator",
        "Separator",
        ["overview", "# Separator\n\nDivides content."],
        ["api-separator", "### Separator\n\nA rule between groups, horizontal or vertical."]
      ),
      titled("/show", "Show", ["overview", "# Show\n\nRenders its children when a condition holds."]),
      {
        ...titled("/breadcrumb", "Breadcrumb", [
          "overview",
          "# Breadcrumb\n\nA trail of the page's ancestors.",
        ]),
        description: "A trail of the page's ancestors.",
      },
      titled(
        "/theming",
        "Theming",
        ["overview", "# Theming\n\nSets the brand."],
        ["tanstack-start", "## TanStack Start\n\nRender the script in the root route."],
        ["brand-palettes", "## Brand palettes\n\nSet a brand's two palettes."]
      ),
      titled(
        "/action-bar",
        "Action Bar",
        ["overview", "# Action Bar\n\nHolds actions for a selection."],
        ["api-actionbar-buttonlabel", "### ActionBar.ButtonLabel\n\nThe text inside an action."]
      ),
      titled(
        "/frame",
        "Frame",
        ["overview", "# Frame\n\nBoxes content."],
        ["collapsible-panels", "## Collapsible panels\n\nFolds each section away."]
      ),
      titled(
        "/collapsible",
        "Collapsible",
        ["overview", "# Collapsible\n\nShows and hides content."],
        ["tokens-consumed", "## Tokens consumed\n\n- `--panel` for the panel's fill"]
      ),
      {
        ...titled("/fonts", "Fonts", ["overview", "# Fonts\n\nLoads the brand font per theme."]),
        description: "Loads the brand font per theme.",
      },
    ]);
    expect(search(pages, query, 1).hits.map((hit) => hit.href)).toEqual([href]);
  });

  it.each([
    // The query names the part, so its API section outranks the demo whose heading holds the rest.
    { query: "Widget.Root state", href: "/widget#api-widget-root" },
    // The heading `ActionBar.ButtonLabel` holds both words, but its prose holds neither, and
    // `ActionBar.Button` explains how to give the label. Field's sections make "label" a common
    // word, as it is in the docs.
    { query: "Action Bar button label prop", href: "/action-bar#api-actionbar-button" },
    { query: "ActionBar.ButtonLabel", href: "/action-bar#api-actionbar-buttonlabel" },
  ])("lands $query on the part that documents it", ({ query, href }) => {
    const pages = buildIndex([
      titled(
        "/widget",
        "Widget",
        ["overview", "# Widget\n\nShows a widget."],
        ["root-state", "## Root state\n\nReads the state that `Widget.Root` holds."],
        ["api-widget-root", "### Widget.Root\n\nHolds the open state of the widget."]
      ),
      titled(
        "/action-bar",
        "Action Bar",
        ["overview", "# Action Bar\n\nHolds actions for a selection."],
        [
          "api-actionbar-button",
          "### ActionBar.Button\n\n| Prop | Description |\n| --- | --- |\n| `children` | The button's label: an icon, then the button's words in an `ActionBar.ButtonLabel`. |",
        ],
        ["api-actionbar-buttonlabel", "### ActionBar.ButtonLabel\n\nHas no props of its own."]
      ),
      titled(
        "/field",
        "Field",
        ["overview", "# Field\n\nGives a control its label."],
        ["hidden-label", "## Hidden label\n\nKeeps the label for screen readers."],
        ["api-field-label", "### Field.Label\n\nThe label text."]
      ),
    ]);
    expect(search(pages, query, 1).hits.map((hit) => hit.href)).toEqual([href]);
  });

  it("cuts an excerpt to 300 characters around the word that matched", () => {
    const long: CatalogDocument = {
      href: "/long",
      title: "Long",
      group: "Components",
      kind: "reference",
      description: "",
      keywords: [],
      reexports: [],
      sections: [
        {
          id: "overview",
          depth: 2,
          markdown: `# Long\n\n${"filler ".repeat(100)}needle ${"after ".repeat(100)}`,
        },
      ],
    };
    const [hit] = search(buildIndex([long]), "needle", 1).hits;
    const excerpt = hit?.excerpt ?? "";
    expect(excerpt.length).toBeLessThanOrEqual(300);
    expect(excerpt).toContain("needle");
  });

  it("keeps the match in the excerpt when it ends a long token with no space", () => {
    // A path of 102 characters, which the excerpt cannot open at a space before the match.
    const path = page("/path", `Starts here. ${"segment/".repeat(12)}needle ends.`);
    expect(search(buildIndex([path]), "needle", 1).hits.map((hit) => hit.excerpt)).toEqual([
      `…${"segment/".repeat(10)}needle ends.`,
    ]);
  });

  it.each([
    { form: "an indented backtick fence", open: "   ```tsx", close: "   ```", newline: "\n" },
    { form: "a tilde fence", open: "~~~tsx", close: "~~~", newline: "\n" },
    {
      form: "a three-backtick fence shown inside a four-backtick one",
      open: "````markdown\n```tsx",
      close: "```\n````",
      newline: "\n",
    },
    { form: "a fence in CRLF text", open: "```tsx", close: "```", newline: "\r\n" },
  ])("ranks a prose mention above code in $form", ({ open, close, newline }) => {
    const markdown = `Shows a call.\n\n${open}\nneedle(); needle(); needle();\n${close}`;
    const code = page("/code", markdown.replaceAll("\n", newline));
    const prose = page("/prose", "Pass a needle to sew with, among other things a seam can hold.");
    expect(search(buildIndex([code, prose]), "needle", 2).hits.map((hit) => hit.href)).toEqual([
      "/prose#part-1",
      "/code#part-1",
    ]);
  });

  it("cuts the excerpt from the code when only the code holds the query", () => {
    const code = page("/code", "Shows a call.\n\n```tsx\nthreadNeedle();\n```");
    expect(search(buildIndex([code]), "needle", 1).hits.map((hit) => hit.excerpt)).toEqual([
      "threadNeedle();",
    ]);
  });

  it.each([
    {
      inside: "onOpenChangeComplete",
      longer:
        "`onOpenChangeComplete` runs once an open change completes: after the open animation, the change ends.",
    },
    {
      inside: "menuOnOpenChange",
      longer:
        "`menuOnOpenChange` runs once an open change completes: after the open animation, the change ends.",
    },
  ])("matches an identifier whole, not inside $inside", ({ longer }) => {
    const menu = page(
      "/menu",
      longer,
      "`onOpenChange` runs when a press or a key asks the menu to open or close, before any animation starts."
    );
    expect(search(buildIndex([menu]), "onOpenChange", 1).hits.map((hit) => hit.href)).toEqual([
      "/menu#part-2",
    ]);
  });

  it("centers an identifier's excerpt on the identifier whole, not on a longer one before it", () => {
    const dialog = page(
      "/dialog",
      `Starts with \`onOpenChangeComplete\`. ${"filler ".repeat(80)}The exact prop is \`onOpenChange\`.`
    );
    expect(search(buildIndex([dialog]), "onOpenChange", 1).hits[0]?.excerpt).toContain(
      "The exact prop is `onOpenChange`."
    );
  });

  it("centers a partial identifier's excerpt on the identifier that starts with it", () => {
    const dialog = page(
      "/dialog",
      `Set \`defaultOpen\` to start open. ${"filler ".repeat(80)}Then \`onOpenChange\` runs.`
    );
    expect(search(buildIndex([dialog]), "onOpen", 1).hits[0]?.excerpt).toContain("Then `onOpenChange` runs.");
  });

  it.each([
    { body: "Ignores presses.", excerpt: "Ignores presses." },
    { body: "", excerpt: "Shows a needle." },
  ])("cuts a heading match's excerpt from the prose, else the description: $excerpt", ({ body, excerpt }) => {
    const headed: CatalogDocument = {
      href: "/headed",
      title: "Headed",
      group: "Components",
      kind: "reference",
      description: "Shows a needle.",
      keywords: [],
      reexports: [],
      sections: [{ id: "needle", depth: 2, markdown: `## Needle\n\n${body}` }],
    };
    expect(search(buildIndex([headed]), "needle", 1).hits.map((hit) => hit.excerpt)).toEqual([excerpt]);
  });

  it.each([
    { query: "entries", text: "Each entry has a key." },
    { query: "boxes", text: "Draws a box." },
    { query: "selected", text: "Selecting a row." },
  ])("finds $query in $text through the shared stem", ({ query, text }) => {
    expect(search(buildIndex([page("/stem", text)]), query, 1).hits.map((hit) => hit.href)).toEqual([
      "/stem#part-1",
    ]);
  });
});

// Unit under test: `search`'s kind filter and its reference-first rank. Oracle: a hand-built pair of
// pages, a reference page titled Widget and a guidance pattern whose description holds "widget" and
// "pending", which on the match alone outranks Widget, with the order each query must give written
// out.
describe("reference and guidance pages", () => {
  const widget = titled(
    "/components/widget",
    "Widget",
    ["overview", "# Widget\n\nA control."],
    ["pending", "## Pending\n\nA pending widget blocks a second press."]
  );
  const waiting = {
    ...titled(
      "/patterns/waiting",
      "Waiting",
      ["overview", "# Waiting\n\nWhat to show while a widget is pending."],
      [
        "pending-widget",
        "## Pending widget\n\nKeep a pending widget focused. A pending widget keeps its label.",
      ]
    ),
    group: "Patterns",
    kind: "guidance" as const,
    description: "What to show while a widget is pending.",
  };
  const both = buildIndex([waiting, widget]);
  const found = (query: string, kind?: "reference" | "guidance") =>
    search(both, query, 8, kind === undefined ? {} : { kind }).hits.map((hit) => hit.href.split("#", 1)[0]);

  it("ranks the reference page first when the query names its whole title", () => {
    expect(found("widget pending")).toEqual(["/components/widget", "/patterns/waiting"]);
  });

  it("ranks on the match alone when the query names no reference page", () => {
    expect(found("pending")[0]).toBe("/patterns/waiting");
  });

  it("searches only the kind a caller asks for", () => {
    expect(found("widget pending", "guidance")).toEqual(["/patterns/waiting"]);
    expect(found("waiting", "reference")).toEqual([]);
  });
});
