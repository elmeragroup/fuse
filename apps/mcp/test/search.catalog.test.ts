import * as Schema from "effect/Schema";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { Catalog } from "@elmeragroup/docs-catalog";

import { buildLibrary, readDocs } from "../src/read-doc.ts";
import { buildIndex, search } from "../src/search.ts";

// Unit under test: the search ranking, on the catalog that `docs#generate` writes. Oracle:
// hand-written expectations for queries that agents send, the retired build-ui skill's examples
// among them. A query that names a page and asks for its API lands on its API reference, a description
// of a need finds the component for it before pages whose demo or block source holds the words, and an
// excerpt shows the identifier the query names. A need that two pages serve equally well accepts
// either, so the pin fails only when neither ranks.

const catalogFile = join(import.meta.dirname, "..", "..", "docs", "src", "generated", "catalog.json");
const catalog = Schema.decodeSync(Schema.fromJsonString(Catalog))(readFileSync(catalogFile, "utf8"));
const index = buildIndex(catalog.documents);
const library = buildLibrary(catalog.documents, catalog.index, new URL("https://fuse.invalid"));

const hrefs = (query: string, limit = 8) => search(index, query, limit).hits.map((hit) => hit.href);

/** The page of an href, without its section fragment. */
const pageOf = (href: string) => href.split("#", 1)[0];

/** Where the first of the pages ranks for a query, or -1 when none is in the first eight. */
const rankOf = (query: string, pages: readonly string[]) =>
  hrefs(query).findIndex((href) => pages.includes(pageOf(href) ?? ""));

describe("search on the generated catalog", () => {
  it("lands a page name and API on that page's API reference", () => {
    expect(hrefs("select API", 1)).toEqual(["/components/select#api-reference"]);
    expect(hrefs("button API", 1)).toEqual(["/components/button#api-reference"]);
  });

  it("finds a select or radio group first for picking one option, above any data table filter demo", () => {
    const found = hrefs("pick one option from a list");
    const pick = found.findIndex((href) => /^\/components\/(?:select|select-field|radio-group)#/u.test(href));
    expect(pick).toBe(0);
  });

  it("shows the prop a query names in the excerpt", () => {
    const [hit] = search(index, "select onValueChange", 1).hits;
    expect(hit?.href).toMatch(/^\/components\/select#/u);
    expect(hit?.excerpt).toContain("onValueChange");
  });

  it("lands a page name and a topic on that page", () => {
    expect(hrefs("button pending", 1)[0]).toMatch(/^\/components\/button#/u);
  });

  it.each([
    { query: "show a loading state on a button", pages: ["/components/button"], within: 1 },
    {
      query: "multi-line text input",
      pages: ["/components/textarea", "/components/textarea-field"],
      within: 2,
    },
    { query: "confirmation dialog", pages: ["/components/alert-dialog", "/components/dialog"], within: 2 },
    { query: "choose a date range", pages: ["/components/date-range-picker"], within: 2 },
    { query: "table with sorting", pages: ["/components/data-table"], within: 2 },
    { query: "text field label", pages: ["/components/text-field"], within: 2 },
    { query: "toast", pages: ["/components/toast"], within: 1 },
    { query: "command menu", pages: ["/components/command"], within: 1 },
    { query: "show a message briefly after a save", pages: ["/components/toast"], within: 3 },
    { query: "date picker", pages: ["/components/date-picker"], within: 1 },
    { query: "dialog", pages: ["/components/dialog"], within: 1 },
    { query: "theme", pages: ["/foundations/theming"], within: 1 },
    { query: "isPending", pages: ["/components/button", "/components/confirm-button"], within: 1 },
    // "A set of buttons" describes Toggle Group, and Button's title alone leaves "set" unmatched.
    { query: "set button", pages: ["/components/toggle-group"], within: 1 },
    { query: "breaking change", pages: ["/releases"], within: 3 },
    { query: "language switcher", pages: ["/handbook/localization"], within: 3 },
    { query: "app shell with a sidebar and a header", pages: ["/blocks/app-shell"], within: 1 },
    { query: "user menu", pages: ["/components/dropdown-menu"], within: 1 },
    // A person asks to try a theme edit in the browser, and only a studio page lets them.
    {
      query: "compare default and compact spacing on the same controls",
      pages: ["/studio/density"],
      within: 3,
    },
    {
      query: "drag corner radius controls and watch the preview change",
      pages: ["/studio/shape"],
      within: 3,
    },
    {
      query: "play with the typography scale in the browser",
      pages: ["/studio/type", "/foundations/typography"],
      within: 3,
    },
  ])("ranks $pages within the first $within for $query", ({ query, pages, within }) => {
    const rank = rankOf(query, pages);
    expect(rank).toBeGreaterThanOrEqual(0);
    expect(rank).toBeLessThan(within);
  });

  it("finds a confirmation for deleting above every chart whose demo steps before a point", () => {
    const found = hrefs("confirm before deleting", 20);
    const confirmations = found.filter((href) =>
      /^\/components\/(?:alert-dialog|confirm-button)#/u.test(href)
    );
    const firstChart = found.findIndex((href) => href.includes("chart") || href.includes("sparkline"));
    expect(confirmations).toHaveLength(2);
    expect(found.indexOf(confirmations[1] ?? "")).toBeLessThan(firstChart === -1 ? found.length : firstChart);
  });

  it.each([
    { query: "DatePicker", href: "/components/date-picker#overview" },
    { query: "AlertDialog", href: "/components/alert-dialog#overview" },
    { query: "Line Chart", href: "/components/line-chart#overview" },
  ])("lands the component name $query on its page", ({ query, href }) => {
    expect(hrefs(query, 1)).toEqual([href]);
  });

  it.each([
    { query: "Tabs.List", href: "/components/tabs#api-tabs-list" },
    { query: "Select.Item", href: "/components/select#api-select-item" },
    { query: "Dialog.Trigger", href: "/components/dialog#api-dialog-trigger" },
    // Each part shares its words with a chart page's title, such as Line chart.
    { query: "Chart.Line", href: "/components/chart#api-chart-line" },
    { query: "Chart.Bar", href: "/components/chart#api-chart-bar" },
    { query: "Chart.Area", href: "/components/chart#api-chart-area" },
    // The catalog names Chart's part section for this Area Chart part, which the generator resolves.
    { query: "AreaChart.Marker", href: "/components/chart#api-chart-marker" },
    // Written in lower case, the name shares no term with its target, so only the catalog's mapping finds it.
    { query: "areachart.tooltiptotal", href: "/components/chart#api-chart-tooltiptotal" },
  ])("lands the part $query on its API section", ({ query, href }) => {
    expect(hrefs(query, 1)).toEqual([href]);
  });

  // The title "Confirm button" holds every term of `onConfirm`, so no section has a term left to
  // match, and a pattern that quotes the prop would outrank the part that documents it.
  it("lands the prop onConfirm on the ConfirmButton part that documents it, in a search of every kind", () => {
    expect(hrefs("onConfirm", 1)).toEqual(["/components/confirm-button#api-confirmbutton"]);
  });

  // A part's name can hold the words of a question. The part answers it when its own text takes up
  // one of them: Chart.SlotLabel documents the label, and the useToastManager hook the manager.
  // ActionBar.ButtonLabel has no props of its own, so the question about the label goes to
  // ActionBar.Button, which says how to give one.
  it.each([
    { query: "Chart slot label props", href: "/components/chart#api-chart-slotlabel" },
    { query: "use toast manager API", href: "/components/toast#api-toast-usetoastmanager" },
    { query: "Action Bar button label prop", href: "/components/action-bar#api-actionbar-button" },
  ])("lands the question $query on the part that answers it", ({ query, href }) => {
    expect(hrefs(query, 1)).toEqual([href]);
  });

  it("lands on the section that holds the rarer of two query words", () => {
    expect(hrefs("keyboard shortcut", 1)).toEqual(["/components/kbd#shortcut-hint"]);
  });

  it("lands a question about importing on the usage section, whose import line is code", () => {
    expect(hrefs("how do I import a dialog", 1)).toEqual(["/components/dialog#usage"]);
  });

  it("lands a chart, a curve and its variant on that demo", () => {
    expect(hrefs("line chart step before", 1)).toEqual(["/components/line-chart#step-before"]);
  });

  // ColorSchemeScript is documented in the color-scheme section. The TanStack and Vite sections both
  // call colorSchemeScriptSource, and the TanStack one comes first and shows the call in its code.
  it.each([
    { query: "ColorSchemeScript", href: "/foundations/theming#color-scheme" },
    { query: "colorSchemeScriptSource", href: "/foundations/theming#tanstack-start" },
  ])("lands the export $query on the section that documents it", ({ query, href }) => {
    expect(hrefs(query, 1)).toEqual([href]);
  });

  // A font recipe, an icon's name and the locale provider each have a section of their own.
  it.each([
    { query: "next/font", href: "/foundations/fonts#next-js" },
    { query: "MagnifyingGlass", href: "/foundations/icons#phosphor-adapters" },
    { query: "LocaleProvider", href: "/handbook/localization#locale-source" },
  ])("lands $query on the section that shows it", ({ query, href }) => {
    expect(hrefs(query, 1)).toEqual([href]);
  });

  // The reduced-motion rule and the target-size floor each have a section of the accessibility page.
  it.each([
    { query: "reduced motion", href: "/accessibility#motion" },
    { query: "target size", href: "/accessibility#target-size" },
  ])("lands $query on the accessibility section that states it", ({ query, href }) => {
    expect(hrefs(query, 1)).toEqual([href]);
  });

  it.each([
    { query: "kanban board drag and drop", lacks: ["kanban", "board"] },
    { query: "rich text editor", lacks: ["rich", "editor"] },
  ])("names the words that $query's best hit lacks", ({ query, lacks }) => {
    expect(search(index, query, 1).hits[0]?.missing).toEqual(lacks);
  });

  it.each(["button pending", "Chart.Line", "date picker", "how do I import a dialog"])(
    "marks no word missing from the best hit for %s",
    (query) => {
      expect(search(index, query, 1).hits[0]?.missing).toEqual([]);
    }
  );

  // The studio's color page leads this question by its title. It is an editor for a person in a
  // browser, so the text `read_doc` returns for the first hit must hold each theme's role colors or
  // link them. The question leaves the identity open, and the two identities' values differ, so
  // it needs both the neutral and the branded roles.
  it("answers a theme's role color with text that holds or links the neutral and branded roles", () => {
    const [first] = hrefs("what is Fjordkraft primary color in dark", 1);
    const text = readDocs(library, [first ?? ""])[0]?.text ?? "";
    for (const [id, heading] of [
      ["roles-neutral", "### Roles in every Neutral theme"],
      ["roles-branded", "### Roles in every Branded theme"],
    ] as const) {
      expect(text.includes(`](/foundations/palettes#${id})`) || text.includes(heading), id).toBe(true);
    }
  });

  // A design question searched among the guidance pages alone lands on the Loading pattern, and the
  // section `read_doc` returns for it says which to choose.
  it("answers a guidance search for a skeleton over a spinner with the Loading pattern's advice", () => {
    const [first] = search(index, "skeleton instead of a spinner", 1, { kind: "guidance" }).hits;
    expect(first?.href).toMatch(/^\/patterns\/loading#/u);
    const text = (readDocs(library, [first?.href ?? ""])[0]?.text ?? "").replace(/\s+/gu, " ");
    expect(text).toContain("Show a [Skeleton](/components/skeleton) instead of a spinner.");
  });

  // A query that names a guidance page's whole title asks for that page, though the title also names
  // a component. A pattern whose title is no longer than a component's, such as Forms beside Form,
  // leaves the component first.
  it.each([
    { query: "Button guidelines", href: "/components/button/guidelines#overview" },
    { query: "DataTable guidelines", href: "/components/data-table/guidelines#overview" },
    // SelectField and TextField also name the component's API part, which ranks a page first in
    // most searches.
    { query: "SelectField guidelines", href: "/components/select-field/guidelines#overview" },
    { query: "TextField guidelines", href: "/components/text-field/guidelines#overview" },
    { query: "forms", href: "/components/form#overview" },
  ])("lands $query on $href in a search of every kind", ({ query, href }) => {
    expect(hrefs(query, 1)).toEqual([href]);
  });

  // BankID is written as an identifier, but no reference page documents it as an export, so the
  // reference pages do not rank above the pattern that covers signing in with it.
  it("finds the Sign-in and signing pattern first for logging in with BankID", () => {
    expect(hrefs("log in with BankID", 1).map(pageOf)).toEqual(["/patterns/sign-in-and-signing"]);
  });

  it("answers applying a brand theme with the section on setting the document theme", () => {
    expect(hrefs("how do I apply a brand theme", 1)).toEqual(["/foundations/theming#document-theme"]);
  });
});
