import * as Effect from "effect/Effect";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
  mdxFileProblems,
  mdxProviderComponents,
  mdxSourceProblems,
  readMdxFiles,
} from "../scripts/lib/mdx-page-checks.ts";
import type { MdxContext } from "../scripts/lib/mdx-page-checks.ts";
import { parsePageLede } from "../scripts/lib/page-frontmatter.ts";

const FILE = "app/(docs)/handbook/widgets/page.mdx";
const LABEL = `apps/docs/src/${FILE}`;
const CONTEXT: MdxContext = {
  fuseEntries: new Set(["@elmeragroup/fuse", "@elmeragroup/fuse/card", "@elmeragroup/fuse/sidebar"]),
  registered: new Set(["Demo", "DefaultDemo", "ComponentIntro", "DoAndDont"]),
};

/**
 * A prose page: line 1 imports `DocsPage`, `imports` follow from line 2, then the metadata export,
 * then `<DocsPage>` with `body` starting `imports.length + 7` lines down.
 */
function prosePage(imports: readonly string[], body: readonly string[]): string {
  return [
    'import { DocsPage, pageMetadata } from "../../../../components/docs-page";',
    ...imports,
    "",
    'export const metadata = pageMetadata("/handbook/widgets");',
    "",
    '<DocsPage href="/handbook/widgets">',
    "",
    ...body,
    "",
    "</DocsPage>",
    "",
  ].join("\n");
}

/** The problems of one MDX file at `file`, whose `demos/` folder holds `demoFiles`. */
function problems(source: string, file = FILE, demoFiles: readonly string[] = []): readonly string[] {
  return mdxFileProblems({ source, file, demoFiles: new Set(demoFiles) }, CONTEXT);
}

// Every expected diagnostic below is written by hand from the allowlist in the module's doc: what
// a page may hold, and the instruction each rule gives instead.
describe("mdxFileProblems", () => {
  it("passes a page that uses every allowed form, past its frontmatter and code fences", () => {
    const source = [
      "---",
      "lede: >",
      "  Wraps one <Widget> in a frame.",
      "---",
      "",
      'import { WidgetDemo } from "./demos/widget-demo";',
      'import WidgetFrame from "./demos/widget-frame";',
      'import { Ærlig as Honest } from "./demos/aerlig";',
      'import { ApiTable } from "../../../../components/page-data";',
      'import { Card } from "@elmeragroup/fuse/card";',
      'import widget from "./demos/widget.tsx";',
      'import { componentMetadata as metadataFor } from "../../../../lib/component-page.ts";',
      "",
      'export const metadata = metadataFor("widget");',
      "",
      "<ComponentIntro />",
      "",
      '<h2 id="usage">Usage</h2>',
      "",
      "## Plain heading",
      "",
      "See [the install step](#install), [the site](/quick-start) and ![a frame](/frame.png).",
      "Text with *emphasis*, **strength**, ~~a strike~~ and `code`,  ",
      "then a hard break.",
      "",
      "- One item",
      "- Two items",
      "",
      "1. First",
      "",
      "> A quote.",
      "",
      "---",
      "",
      '<Demo title="Frame" level={3} open wide={true}>',
      "  <WidgetDemo />",
      "</Demo>",
      "",
      "<WidgetFrame />",
      "",
      "<Honest />",
      "",
      "<Card.Root />",
      "",
      "<widget.Part />",
      "",
      '<h3 id="api">API</h3>',
      "",
      "<ApiTable />",
      "",
      "{/* prettier-ignore */}",
      "```tsx",
      'import * as Everything from "react";',
      'export const answer = <p className="bg-red-500" style={{}} />;',
      "```",
    ].join("\n");
    expect(problems(source, "app/(docs)/components/widget/page.mdx")).toEqual([]);
  });

  it("fails a demo whose file is not the module its stage renders", () => {
    const source = prosePage(
      ['import { WidgetVariants } from "./demos/widget-variants";'],
      [
        '<Demo page="/handbook/widgets" id="variants" title="Variants" file="widget-sizes.tsx">',
        "  <WidgetVariants />",
        "</Demo>",
      ]
    );
    expect(problems(source, FILE, ["widget-sizes.tsx", "widget-variants.tsx"])).toEqual([
      `${LABEL}:8 [demo-file] names the demo file widget-sizes.tsx, but renders app/(docs)/handbook/widgets/demos/widget-variants.tsx; render the component widget-sizes.tsx exports, or name the file it comes from`,
    ]);
  });

  it("fails a demo whose file shares its stage module's name but not its extension", () => {
    // Oracle: the frame reads `example.ts`, a file the stage's `example.tsx` is not, written out
    // by hand. Both files sit in demos/, so an extensionless import resolves to the one on disk
    // TypeScript tries first.
    const source = (specifier: string) =>
      prosePage(
        [`import { Example } from "${specifier}";`],
        [
          '<Demo page="/handbook/widgets" id="example" title="Example" file="example.ts">',
          "  <Example />",
          "</Demo>",
        ]
      );
    const problem = `${LABEL}:8 [demo-file] names the demo file example.ts, but renders app/(docs)/handbook/widgets/demos/example.tsx; render the component example.ts exports, or name the file it comes from`;
    expect(problems(source("./demos/example.tsx"), FILE, ["example.tsx"])).toEqual([problem]);
    expect(problems(source("./demos/example"), FILE, ["example.tsx"])).toEqual([problem]);
    expect(problems(source("./demos/example"), FILE, ["example.ts", "example.tsx"])).toEqual([]);
  });

  it("passes a demo that renders its file's module, however the import names it", () => {
    const source = prosePage(
      [
        'import { WidgetSizes } from "./demos/widget-sizes.tsx";',
        'import WidgetStates from "./demos/widget-states";',
        'import { WidgetDemo } from "./demos/widget-demo.js";',
      ],
      [
        '<Demo page="/handbook/widgets" id="sizes" title="Sizes" file="widget-sizes.tsx">',
        "  <WidgetSizes />",
        "</Demo>",
        "",
        '<Demo page="/handbook/widgets" id="states" title="States" file="widget-states.tsx">',
        "  <WidgetStates />",
        "</Demo>",
        "",
        '<DefaultDemo slug="widget" file="widget-demo.tsx">',
        "  <WidgetDemo />",
        "</DefaultDemo>",
      ]
    );
    expect(problems(source, FILE, ["widget-demo.tsx", "widget-sizes.tsx", "widget-states.tsx"])).toEqual([]);
  });

  it("accepts the frontmatter the component reader accepts: a byte-order mark and spaces after the closing fence", () => {
    const withMark = "\uFEFF---\nlede: Wraps one <Widget>.\n---\n\n<ComponentIntro />\n";
    const trailingSpaces = "---\nlede: Wraps one <Widget>.\n---   \n\n<ComponentIntro />\n";
    // Oracle: the component reader's own parse of the same two files.
    expect(parsePageLede(withMark, "with-mark")).toBe("Wraps one <Widget>.");
    expect(parsePageLede(trailingSpaces, "trailing-spaces")).toBe("Wraps one <Widget>.");
    expect(problems(withMark)).toEqual([]);
    expect(problems(trailingSpaces)).toEqual([]);
  });

  it("fails a frontmatter block that is never closed", () => {
    expect(problems("---\nlede: A widget.\n\n<ComponentIntro />\n")).toEqual([
      `${LABEL}:1 [mdx] opens a frontmatter block it never closes; close it with a --- line`,
    ]);
  });

  it("fails every ESM statement but a static import and the one metadata export", () => {
    const source = [
      'export { Sidebar } from "./demos/sidebar";',
      'export * from "./demos/widget-demo";',
      'export const loaded = import("./demos/widget-demo");',
      'export const metadata = pageMetadata("/handbook/widgets");',
      'export const title = "Widgets";',
      'export const Red = () => <span style={{ color: "red" }} />;',
      "",
      '<DocsPage href="/handbook/widgets" />',
      "",
      'import { DocsPage, pageMetadata } from "../../../../components/docs-page";',
    ].join("\n");
    const instead =
      'writes a statement a page may not hold; a page imports components and exports only its metadata, as export const metadata = pageMetadata("/href"), so move code into a component in src/components/page-data.tsx, or a module of its own in src/components for one that is a client component or renders one';
    expect(problems(source)).toEqual([
      `${LABEL}:1 [esm-statement] ${instead}`,
      `${LABEL}:2 [esm-statement] ${instead}`,
      `${LABEL}:3 [esm-statement] ${instead}`,
      `${LABEL}:5 [esm-statement] ${instead}`,
      `${LABEL}:6 [esm-statement] ${instead}`,
    ]);
    expect(problems(prosePage(['export const metadata = pageMetadata("/handbook/widgets");'], []))).toEqual([
      `${LABEL}:4 [esm-statement] exports metadata a second time; keep one metadata export`,
    ]);
  });

  it("fails a namespace import, read by destructuring or not, and an import for its side effect", () => {
    const source = prosePage(
      [
        'import * as Demos from "./demos/widget-demo";',
        "export const { WidgetDemo } = Demos;",
        'import "./widgets.css";',
      ],
      ["<Demos.WidgetFrame />"]
    );
    expect(problems(source)).toEqual([
      `${LABEL}:2 [import-form] imports * as Demos; import each component by name`,
      `${LABEL}:3 [esm-statement] writes a statement a page may not hold; a page imports components and exports only its metadata, as export const metadata = pageMetadata("/href"), so move code into a component in src/components/page-data.tsx, or a module of its own in src/components for one that is a client component or renders one`,
      `${LABEL}:4 [import-form] imports ./widgets.css for its side effect; a page imports only components it renders`,
    ]);
  });

  it("fails a metadata export that calls anything but a docs-page metadata function or componentMetadata from its own module", () => {
    const instead =
      "the metadata export calls pageMetadata, guidelineMetadata or patternMetadata from src/components/docs-page, or componentMetadata from src/lib/component-page";
    const unimported = ['export const metadata = eval("/handbook/widgets");', "", "<ComponentIntro />"].join(
      "\n"
    );
    expect(problems(unimported)).toEqual([`${LABEL}:1 [metadata] calls eval; ${instead}`]);
    const otherFunction = [
      'import { useTheme } from "../../../../components/theme";',
      "",
      'export const metadata = useTheme("button");',
    ].join("\n");
    expect(problems(otherFunction)).toEqual([`${LABEL}:3 [metadata] calls useTheme; ${instead}`]);
    const otherModule = [
      'import { pageMetadata } from "../../../../lib/component-page";',
      "",
      'export const metadata = pageMetadata("/handbook/widgets");',
    ].join("\n");
    expect(problems(otherModule)).toEqual([`${LABEL}:3 [metadata] calls pageMetadata; ${instead}`]);
  });

  it("fails a metadata call that passes anything but one string", () => {
    const twoArguments = [
      'import { pageMetadata } from "../../../../components/docs-page";',
      "",
      'export const metadata = pageMetadata("/handbook/widgets", "extra");',
    ].join("\n");
    expect(problems(twoArguments)).toEqual([
      `${LABEL}:3 [metadata] passes pageMetadata something other than one string; call it with one, as pageMetadata("/href") or componentMetadata("slug")`,
    ]);
  });

  it("rejects stale metadata on a copied page whose DocsPage href names its new route", () => {
    const copied = prosePage([], []).replace(
      '<DocsPage href="/handbook/widgets">',
      '<DocsPage href="/handbook/gadgets">'
    );
    const gadgets = "app/(docs)/handbook/gadgets/page.mdx";
    expect(problems(copied, gadgets)).toEqual([
      `apps/docs/src/${gadgets}:3 [metadata-href] calls pageMetadata("/handbook/widgets") on the /handbook/gadgets page; call pageMetadata("/handbook/gadgets")`,
    ]);
    // A parallel-route slot adds no segment; a private folder is no route, so nothing is compared.
    expect(problems(copied, "app/@modal/handbook/gadgets/page.mdx")).toEqual([
      `apps/docs/src/app/@modal/handbook/gadgets/page.mdx:3 [metadata-href] calls pageMetadata("/handbook/widgets") on the /handbook/gadgets page; call pageMetadata("/handbook/gadgets")`,
    ]);
    expect(problems(copied, "app/(docs)/_drafts/gadgets/page.mdx")).toEqual([]);
  });

  it("tells a component page to call componentMetadata with its slug, whichever metadata call it makes", () => {
    const button = "app/(docs)/components/button/page.mdx";
    const pageCall = [
      'import { pageMetadata } from "../../../../components/docs-page";',
      "",
      'export const metadata = pageMetadata("button");',
    ].join("\n");
    // The slug is right, so only the helper is wrong: pageMetadata throws for a component route.
    expect(problems(pageCall, button)).toEqual([
      `apps/docs/src/${button}:3 [metadata-href] calls pageMetadata("button") on the /components/button page; call componentMetadata("button"), imported from src/lib/component-page`,
    ]);
    const componentCall = (slug: string, local = "componentMetadata"): string =>
      [
        `import { ${local === "componentMetadata" ? local : `componentMetadata as ${local}`} } from "../../../../lib/component-page";`,
        "",
        `export const metadata = ${local}("${slug}");`,
        "",
        "<ComponentIntro />",
      ].join("\n");
    expect(problems(componentCall("button"), button)).toEqual([]);
    expect(problems(componentCall("badge"), button)).toEqual([
      `apps/docs/src/${button}:3 [metadata-href] calls componentMetadata("badge") on the /components/button page; call componentMetadata("button")`,
    ]);
    // An aliased import keeps its local name in the advice, so following it passes the import check.
    expect(problems(componentCall("badge", "metadataFor"), button)).toEqual([
      `apps/docs/src/${button}:3 [metadata-href] calls metadataFor("badge") on the /components/button page; call metadataFor("button")`,
    ]);
    expect(problems(componentCall("widgets"))).toEqual([
      `${LABEL}:3 [metadata-href] calls componentMetadata("widgets") on the /handbook/widgets page; call pageMetadata("/handbook/widgets"), imported from src/components/docs-page`,
    ]);
  });

  it("tells a guidance page to call the metadata function its route names, with its slug", () => {
    // Oracle: the two guidance routes, `components/<slug>/guidelines` and `patterns/<slug>`, and
    // the function each one's metadata calls, written out by hand.
    // `file` sits under `src`, so its import climbs one folder per folder it names.
    const guidance = (call: string, file: string): string =>
      [
        `import { ${call.slice(0, call.indexOf("("))} } from "${"../".repeat(file.split("/").length - 1)}components/docs-page";`,
        "",
        `export const metadata = ${call};`,
      ].join("\n");
    const guidelines = "app/(docs)/components/button/guidelines/page.mdx";
    const pattern = "app/(docs)/patterns/loading/page.mdx";
    expect(problems(guidance('guidelineMetadata("button")', guidelines), guidelines)).toEqual([]);
    expect(problems(guidance('patternMetadata("loading")', pattern), pattern)).toEqual([]);
    expect(problems(guidance('guidelineMetadata("badge")', guidelines), guidelines)).toEqual([
      `apps/docs/src/${guidelines}:3 [metadata-href] calls guidelineMetadata("badge") on the /components/button/guidelines page; call guidelineMetadata("button")`,
    ]);
    expect(problems(guidance('pageMetadata("/patterns/loading")', pattern), pattern)).toEqual([
      `apps/docs/src/${pattern}:3 [metadata-href] calls pageMetadata("/patterns/loading") on the /patterns/loading page; call patternMetadata("loading"), imported from src/components/docs-page`,
    ]);
    // A slot's page renders at its parent's URL, so its metadata names the parent's route.
    const slot = "app/(docs)/patterns/loading/@aside/page.mdx";
    expect(problems(guidance('patternMetadata("loading")', slot), slot)).toEqual([]);
  });

  it("fails a guidance page with no metadata export, which would publish it without its title and card", () => {
    // Oracle: the call each guidance route names, written out by hand. A handbook page, which no
    // guidance route names, may leave it out.
    const body = "## Usage\n\nSome prose.\n";
    const guidelines = "app/(docs)/components/button/guidelines/page.mdx";
    const pattern = "app/(docs)/patterns/loading/page.mdx";
    expect(problems(body, guidelines)).toEqual([
      `apps/docs/src/${guidelines}:1 [metadata] exports no metadata; a guidance page writes export const metadata = guidelineMetadata("button"), imported from src/components/docs-page, which gives it its title, card and markdown alternate`,
    ]);
    expect(problems(body, pattern)).toEqual([
      `apps/docs/src/${pattern}:1 [metadata] exports no metadata; a guidance page writes export const metadata = patternMetadata("loading"), imported from src/components/docs-page, which gives it its title, card and markdown alternate`,
    ]);
    expect(problems(body)).toEqual([]);
  });

  it("fails a <DoAndDont> outside a guidance page, and one that holds a list but no <Demo>", () => {
    // Oracle: the element's two rules, written out by hand. Only a guidance page draws a paired demo
    // as captioned cards, and the cards take their captions from the one list beside the one demo.
    // The pair rule itself belongs to `pairContents`, which generation applies too.
    const body = ["<DoAndDont>", "", "- Do name the action.", "- Don't write OK.", "", "</DoAndDont>"];
    const guidelines = "app/(docs)/components/button/guidelines/page.mdx";
    const guidelinesPage = [
      'import { guidelineMetadata } from "../../../../../components/docs-page";',
      "",
      'export const metadata = guidelineMetadata("button");',
      "",
      ...body,
      "",
    ].join("\n");
    const children =
      "[do-and-dont] wraps other content in <DoAndDont>, which takes no attributes and holds one <Demo> and one list of its cases, in either order";
    expect(problems(prosePage([], body))).toEqual([
      `${LABEL}:7 [do-and-dont] writes <DoAndDont> on a page that is no guidance page; only a Guidelines or pattern page pairs a comparison demo with its list`,
      `${LABEL}:7 ${children}`,
    ]);
    expect(problems(guidelinesPage, guidelines)).toEqual([`apps/docs/src/${guidelines}:5 ${children}`]);
  });

  it("asks a pattern inside a route group for its metadata, and a private draft and a slot's page for none", () => {
    // Oracle: Next.js's routing rules. A `(group)` adds no URL segment, so the page serves
    // /patterns/loading; a `_draft` folder serves nothing; a slot's page renders inside its parent.
    const body = "## Usage\n\nSome prose.\n";
    const grouped = "app/(docs)/patterns/(library)/loading/page.mdx";
    expect(problems(body, grouped)).toEqual([
      `apps/docs/src/${grouped}:1 [metadata] exports no metadata; a guidance page writes export const metadata = patternMetadata("loading"), imported from src/components/docs-page, which gives it its title, card and markdown alternate`,
    ]);
    expect(problems(body, "app/(docs)/patterns/_draft/page.mdx")).toEqual([]);
    expect(problems(body, "app/(docs)/patterns/loading/@aside/page.mdx")).toEqual([]);
  });

  it("fails a component the file neither imports nor finds registered, and a name the compiler reads as HTML", () => {
    const source = prosePage(
      [],
      ["<ReviewNotice />", "", "<notes.Entry />", "", "<Svg:Path />", "", "<Widget-foo />", "", "<Demo />"]
    );
    expect(problems(source)).toEqual([
      `${LABEL}:7 [element] writes <ReviewNotice>, but the file does not import ReviewNotice and apps/docs/mdx-components.tsx does not register it; import it`,
      `${LABEL}:9 [element] writes <notes.Entry>, but the file does not import notes and apps/docs/mdx-components.tsx does not register it; import it`,
      `${LABEL}:11 [element] writes <Svg:Path>; a page writes markdown for prose and <h2 id> or <h3 id> for headings, so move other HTML into a component in src/components/page-data.tsx, or a module of its own in src/components for one that is a client component or renders one`,
      `${LABEL}:13 [element] writes <Widget-foo>; a page writes markdown for prose and <h2 id> or <h3 id> for headings, so move other HTML into a component in src/components/page-data.tsx, or a module of its own in src/components for one that is a client component or renders one`,
    ]);
  });

  it("passes a GitHub table of authored prose, which the markdown twin prints as written", () => {
    const source = prosePage([], ["| Moment | Owner |", "| --- | --- |", "| Someone submits | `Fuse` |"]);
    expect(problems(source)).toEqual([]);
  });

  it("fails a markdown node outside the allowlist: a reference link, its definition and a footnote", () => {
    const source = prosePage(
      [],
      ["See [the start][start].", "", "[start]: /quick-start", "", "A note.[^1]", "", "[^1]: The note."]
    );
    const instead = "which a page may not hold; write prose, lists, fences and inline links";
    expect(problems(source)).toEqual([
      `${LABEL}:7 [markdown] holds a markdown linkReference, ${instead}`,
      `${LABEL}:9 [markdown] holds a markdown definition, ${instead}`,
      `${LABEL}:11 [markdown] holds a markdown footnoteReference, ${instead}`,
      `${LABEL}:13 [markdown] holds a markdown footnoteDefinition, ${instead}`,
    ]);
  });

  it("reports a parse error at the line the parser names", () => {
    expect(problems(prosePage([], ["{1 +}"]))).toEqual([
      `${LABEL}:7 [mdx] is not valid MDX: Could not parse expression with acorn`,
    ]);
  });

  it("fails an import from outside the page's folder, src/components, src/lib/component-page and the library's entries", () => {
    const source = prosePage(
      [
        'import { Widget } from "../other/widget";',
        'import { Fragment } from "react";',
        'import { Button } from "@elmeragroup/fuse/button-internals";',
      ],
      ["<Widget />", "", "<Fragment />", "", "<Button />"]
    );
    const allowed =
      "a page imports from its own folder, src/components, src/lib/component-page or a package entry of @elmeragroup/fuse";
    expect(problems(source)).toEqual([
      `${LABEL}:2 [import-source] imports ../other/widget; ${allowed}`,
      `${LABEL}:3 [import-source] imports react; ${allowed}`,
      `${LABEL}:4 [import-source] imports @elmeragroup/fuse/button-internals; ${allowed}`,
    ]);
  });

  it("fails an import of the library source, resolved from the page or written as a path", () => {
    const source = prosePage(
      [
        'import { Card } from "../../../../../../../packages/fuse/lib/../src/components/card";',
        'import { Tile } from "@repo/packages/fuse/src/tile";',
      ],
      ["<Card />", "", "<Tile />"]
    );
    expect(problems(source)).toEqual([
      `${LABEL}:2 [fuse-source] imports ../../../../../../../packages/fuse/lib/../src/components/card; a docs page takes @elmeragroup/fuse through its package entries, never packages/fuse/src`,
      `${LABEL}:3 [fuse-source] imports @repo/packages/fuse/src/tile; a docs page takes @elmeragroup/fuse through its package entries, never packages/fuse/src`,
    ]);
  });

  it("fails the library Sidebar outside the Sidebar page's subtree", () => {
    const source = prosePage(
      [
        'import { Sidebar } from "@elmeragroup/fuse/sidebar";',
        'import { Sidebar as Nav } from "@elmeragroup/fuse";',
      ],
      ["<Sidebar.Root />", "", "<Nav.Root />"]
    );
    const instead =
      "imports the library Sidebar, which only the Sidebar page demonstrates; draw the docs chrome with the docs app's own components";
    expect(problems(source)).toEqual([`${LABEL}:2 [sidebar] ${instead}`, `${LABEL}:3 [sidebar] ${instead}`]);
  });

  it("fails an import used only as a word: in a string, a comment, text or a heading", () => {
    const source = prosePage(
      ['import { Button } from "@elmeragroup/fuse";', 'import { _Hidden } from "./demos/hidden";'],
      ['<Demo title="Button" />', "", "{/* Button */}", "", "## Button", "", "A Button and _Hidden."]
    );
    expect(problems(source)).toEqual([
      `${LABEL}:2 [unused-import] imports Button and never uses it as an element or its metadata call; delete the import`,
      `${LABEL}:3 [unused-import] imports _Hidden and never uses it as an element or its metadata call; delete the import`,
    ]);
  });

  it("fails a spread, and an attribute expression other than a number or a boolean", () => {
    const source = prosePage(
      [],
      [
        '<Demo {...{ style: { color: "inherit" } }} />',
        "",
        "<Demo render={<span />} />",
        "",
        '<Demo title={"Widgets"} />',
      ]
    );
    expect(problems(source)).toEqual([
      `${LABEL}:7 [jsx-attribute] spreads {...{ style: { color: "inherit" } }} into <Demo>; write each attribute by name`,
      `${LABEL}:9 [jsx-attribute] gives <Demo> render={<span />}; an attribute's braces hold only a number or a boolean, such as level={3}, so compute the value in a component in src/components/page-data.tsx, or a module of its own in src/components for one that is a client component or renders one`,
      `${LABEL}:11 [jsx-attribute] gives <Demo> title={"Widgets"}; an attribute's braces hold only a number or a boolean, such as level={3}, so compute the value in a component in src/components/page-data.tsx, or a module of its own in src/components for one that is a client component or renders one`,
    ]);
  });

  it("fails a className or a style on any element, whatever its case", () => {
    const source = prosePage(
      [],
      [
        '<Demo className="bg-red-500" />',
        "",
        '<h2 id="usage" style={{ color: "red" }}>Usage</h2>',
        "",
        '<h3 id="api" class="text-danger">API</h3>',
        "",
        '<Demo STYLE="padding: 0" />',
      ]
    );
    const instead =
      "a page carries no styling, so move the styled element into a component in src/components/page-data.tsx, or a module of its own in src/components for one that is a client component or renders one";
    expect(problems(source)).toEqual([
      `${LABEL}:7 [no-style] gives <Demo> a className; ${instead}`,
      `${LABEL}:9 [no-style] gives <h2> a style; ${instead}`,
      `${LABEL}:11 [no-style] gives <h3> a class; ${instead}`,
      `${LABEL}:13 [no-style] gives <Demo> a STYLE; ${instead}`,
    ]);
  });

  it("fails a body expression, JSX and an import() among them", () => {
    const source = prosePage(
      [],
      ['{<span style={{ color: "red" }} />}', "", 'There are {import("./count")} widgets.']
    );
    expect(problems(source)).toEqual([
      `${LABEL}:7 [body-expression] writes the expression {<span style={{ color: "red" }} />}; a page's braces hold only a comment, so compute the content in a component in src/components/page-data.tsx, or a module of its own in src/components for one that is a client component or renders one`,
      `${LABEL}:9 [body-expression] writes the expression {import("./count")}; a page's braces hold only a comment, so compute the content in a component in src/components/page-data.tsx, or a module of its own in src/components for one that is a client component or renders one`,
    ]);
  });

  it("fails an HTML element other than an anchored heading, a heading attribute other than its id, and a fragment", () => {
    const source = prosePage(
      [],
      [
        "<p>Prose.</p>",
        "",
        '<a href="/quick-start">Start</a>',
        "",
        "<>Prose.</>",
        "",
        '<h2 id="usage" title="Usage">Usage</h2>',
      ]
    );
    const instead =
      "a page writes markdown for prose and <h2 id> or <h3 id> for headings, so move other HTML into a component in src/components/page-data.tsx, or a module of its own in src/components for one that is a client component or renders one";
    expect(problems(source)).toEqual([
      `${LABEL}:7 [element] writes <p>; ${instead}`,
      `${LABEL}:9 [element] writes <a>; ${instead}`,
      `${LABEL}:11 [element] writes a fragment <>; write its children without it`,
      `${LABEL}:13 [element] gives <h2> title; an anchored heading carries one string id and nothing else`,
    ]);
  });

  it("fails a heading with no text", () => {
    const source = prosePage([], ["## {/* prettier-ignore */}", "", '<h3 id="empty"></h3>']);
    expect(problems(source)).toEqual([
      `${LABEL}:7 [heading-text] writes a heading with no text; give it text or delete it`,
      `${LABEL}:9 [heading-text] writes an <h3> with no text; give it text or delete it`,
    ]);
  });

  it("fails a link to # alone", () => {
    expect(problems(prosePage([], ["Back to [the top](#)."]))).toEqual([
      `${LABEL}:7 [link-href] links to # alone; link to the heading's id, such as #install`,
    ]);
  });

  it("fails a UK spelling in prose, in any case or inflection, at its own line", () => {
    const source = prosePage(
      [],
      [
        "## Colour and greys",
        "",
        "The Colours are greyed out, and the behaviours of a neighbouring row are labelled",
        "beside a centred icon, the centres, centring, a favourite, two licences, a cancelled",
        "and a labelling step.",
        "",
        "See [Grey](/tokens) and the *behaviour* part.",
        "",
        '<h2 id="colour-tokens">COLOUR</h2>',
        "",
        'A greyer fill, the greyest edge, the [grey](http://grey) label and "www.example.com/x" for the grey palette.',
      ]
    );
    const uk = (line: number, written: string, us: string): string =>
      `${LABEL}:${String(line)} [us-spelling] writes "${written}", a UK spelling; use the US spelling "${us}"`;
    expect(problems(source)).toEqual([
      uk(7, "Colour", "Color"),
      uk(7, "greys", "grays"),
      uk(9, "Colours", "Colors"),
      uk(9, "greyed", "grayed"),
      uk(9, "behaviours", "behaviors"),
      uk(9, "neighbouring", "neighboring"),
      uk(9, "labelled", "labeled"),
      uk(10, "centred", "centered"),
      uk(10, "centres", "centers"),
      uk(10, "centring", "centering"),
      uk(10, "favourite", "favorite"),
      uk(10, "licences", "licenses"),
      uk(10, "cancelled", "canceled"),
      uk(11, "labelling", "labeling"),
      uk(13, "Grey", "Gray"),
      uk(13, "behaviour", "behavior"),
      uk(15, "COLOUR", "COLOR"),
      uk(17, "greyer", "grayer"),
      uk(17, "greyest", "grayest"),
      uk(17, "grey", "gray"),
      uk(17, "grey", "gray"),
    ]);
  });

  it("checks whole prose words and skips code, attributes and link destinations", () => {
    const source = prosePage(
      ['import { Swatch } from "./demos/swatch";'],
      [
        "Set `colour` or `--grey-3` in [the tokens](/colour#centre).",
        "",
        "```css",
        ".labelled { colour: grey; }",
        "```",
        "",
        '<Swatch labelledBy="colour-grey" />',
        "",
        '<h2 id="colour-tokens">Tokens</h2>',
        "",
        "A cancellation, discoloured edges and an off-centre label.",
        "",
        "A Greyhound, colourScheme, grey600, background_colour and GREY_6.",
        "",
        "Read https://example.com/colour#centre.",
      ]
    );
    // The check reports the "centre" of the prose word "off-centre". "Cancellation" is US spelling
    // too, and "discoloured" and "Greyhound" are not on the list. A word with letters, digits or
    // underscores joined to a UK spelling is a different word, and a bare URL is a link target.
    expect(problems(source)).toEqual([
      `${LABEL}:18 [us-spelling] writes "centre", a UK spelling; use the US spelling "center"`,
    ]);
  });
});

describe("mdxSourceProblems", () => {
  let srcDir = "";
  afterEach(() => {
    rmSync(srcDir, { recursive: true, force: true });
  });

  function write(file: string, source: string): void {
    mkdirSync(path.join(srcDir, path.dirname(file)), { recursive: true });
    writeFileSync(path.join(srcDir, file), source);
  }

  it("checks every MDX file under src, not only pages, and skips the generated tree", () => {
    srcDir = mkdtempSync(path.join(tmpdir(), "mdx-page-checks-"));
    const sidebarImport = 'import { Sidebar } from "@elmeragroup/fuse/sidebar";\n\n<Sidebar.Root />\n';
    write("components/notes.mdx", sidebarImport);
    write("app/(docs)/components/sidebar/demos/rail.mdx", sidebarImport);
    write("generated/stale.mdx", "<p {...props} />\n");
    const files = Effect.runSync(readMdxFiles(srcDir, new Map()));
    expect(mdxSourceProblems(files, CONTEXT)).toEqual([
      "apps/docs/src/components/notes.mdx:1 [sidebar] imports the library Sidebar, which only the Sidebar page demonstrates; draw the docs chrome with the docs app's own components",
    ]);
  });

  it("checks the text another reader already read rather than reading the file again", () => {
    srcDir = mkdtempSync(path.join(tmpdir(), "mdx-page-checks-"));
    write("components/notes.mdx", "Plain prose.\n");
    const read = new Map([
      [
        path.join(srcDir, "components/notes.mdx"),
        'import { Sidebar } from "@elmeragroup/fuse/sidebar";\n\n<Sidebar.Root />\n',
      ],
    ]);
    expect(mdxSourceProblems(Effect.runSync(readMdxFiles(srcDir, read)), CONTEXT)).toEqual([
      "apps/docs/src/components/notes.mdx:1 [sidebar] imports the library Sidebar, which only the Sidebar page demonstrates; draw the docs chrome with the docs app's own components",
    ]);
  });

  it("resolves an extensionless demo import against the files in the page's demos folder", () => {
    srcDir = mkdtempSync(path.join(tmpdir(), "mdx-page-checks-"));
    const page = (file: string) =>
      prosePage(
        ['import { Example } from "./demos/example";'],
        [
          `<Demo page="/handbook/widgets" id="example" title="Example" file="${file}">`,
          "  <Example />",
          "</Demo>",
        ]
      );
    write(FILE, page("example.ts"));
    write("app/(docs)/handbook/widgets/demos/example.tsx", "export function Example() {}\n");
    write("app/(docs)/handbook/gadgets/page.mdx", page("example.tsx"));
    write("app/(docs)/handbook/gadgets/demos/example.tsx", "export function Example() {}\n");
    const files = Effect.runSync(readMdxFiles(srcDir, new Map()));
    expect(mdxSourceProblems(files, CONTEXT).filter((problem) => problem.includes("[demo-file]"))).toEqual([
      `${LABEL}:8 [demo-file] names the demo file example.ts, but renders app/(docs)/handbook/widgets/demos/example.tsx; render the component example.ts exports, or name the file it comes from`,
    ]);
  });
});

describe("an MDX file directly under src", () => {
  it("imports a sibling, and not a module above src", () => {
    const source =
      'import { Note } from "./note";\nimport { Plan } from "../plan";\n\n<Note />\n\n<Plan />\n';
    expect(mdxFileProblems({ source, file: "notes.mdx", demoFiles: new Set() }, CONTEXT)).toEqual([
      "apps/docs/src/notes.mdx:2 [import-source] imports ../plan; a page imports from its own folder, src/components, src/lib/component-page or a package entry of @elmeragroup/fuse",
    ]);
  });
});

describe("mdxProviderComponents", () => {
  const PROVIDER = "apps/docs/mdx-components.tsx";

  function provider(members: readonly string[]): string {
    return [
      'import { DemoFrame, MDX_HEADINGS, MdxLink } from "./src/components/mdx-elements";',
      "const EXTRA = { Aside: DemoFrame };",
      "export function useMDXComponents() {",
      `  return { ${members.join(", ")} };`,
      "}",
      "",
    ].join("\n");
  }

  it("reads a key written as a name, as a string or as a string in brackets, past the heading overrides", () => {
    const source = provider([
      "...MDX_HEADINGS",
      "a: MdxLink",
      "DemoFrame",
      '"Demo": DemoFrame',
      '["DefaultDemo"]: DemoFrame',
    ]);
    expect([...mdxProviderComponents(source, PROVIDER)]).toEqual(["a", "DemoFrame", "Demo", "DefaultDemo"]);
  });

  it("stops on a spread that could hold components, naming the provider", () => {
    expect(() => mdxProviderComponents(provider(["...EXTRA", "a: MdxLink"]), PROVIDER)).toThrow(
      "apps/docs/mdx-components.tsx spreads EXTRA into the object useMDXComponents returns; write each component as its own property, so the MDX check can read its name"
    );
  });

  it("stops on a key computed from anything but a string", () => {
    expect(() => mdxProviderComponents(provider(["[DemoFrame.name]: DemoFrame"]), PROVIDER)).toThrow(
      "apps/docs/mdx-components.tsx computes the key DemoFrame.name in the object useMDXComponents returns; write the key as a name or a string, so the MDX check can read it"
    );
  });

  it("stops when useMDXComponents returns anything but an object literal", () => {
    const source = "const components = {};\nexport function useMDXComponents() {\n  return components;\n}\n";
    expect(() => mdxProviderComponents(source, PROVIDER)).toThrow(
      "apps/docs/mdx-components.tsx has no useMDXComponents that returns an object literal"
    );
  });
});
