import { describe, expect, it } from "vitest";

import { mdxPageProblems } from "../scripts/lib/mdx-page-checks.ts";

const PROSE_FILE = "apps/docs/src/app/(docs)/handbook/widgets/page.mdx";
const SIDEBAR_FILE = "apps/docs/src/app/(docs)/components/sidebar/page.mdx";

/** A prose page that imports `imports` and renders `body` inside its `<DocsPage>`. */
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

// Each case states, by hand, the problem oxlint reports on the same import or element in a
// `page.tsx`, here written in the words of the MDX check.
describe("mdxPageProblems", () => {
  it("passes a page whose every import is rendered, called or spread, past its frontmatter and code fences", () => {
    const source = [
      "---",
      "lede: >",
      "  Wraps one <Widget> in a frame.",
      "---",
      "",
      prosePage(
        [
          'import { Card } from "@elmeragroup/fuse/card";',
          'import { widgetCount, WIDGET_PROPS } from "../../../../lib/widgets";',
        ],
        [
          "<Card.Root {...WIDGET_PROPS} />",
          "",
          "There are {widgetCount()} widgets.",
          "",
          "{/* prettier-ignore */}",
          "```tsx",
          'import { Sidebar } from "@elmeragroup/fuse/sidebar";',
          '<p className="bg-red-500" />',
          "```",
        ]
      ),
    ].join("\n");
    expect(mdxPageProblems(source, PROSE_FILE)).toEqual([]);
  });

  it("fails an import the page never uses, as no-unused-vars does", () => {
    const source = prosePage(['import { WidgetDemo } from "./demos/widget-demo";'], ["Prose only."]);
    expect(mdxPageProblems(source, PROSE_FILE)).toEqual([
      `${PROSE_FILE}: line 2 imports WidgetDemo, which the page never uses`,
    ]);
    // A component page: the line counts from the top of the file, frontmatter included, and an
    // import in the same block as an export is still checked on its own.
    const componentPage = [
      "---",
      "lede: >",
      "  A widget.",
      "---",
      "",
      'import { WidgetDemo } from "./demos/widget-demo";',
      'export const metadata = componentMetadata("widget");',
      "",
      "<ComponentIntro />",
    ].join("\n");
    expect(mdxPageProblems(componentPage, PROSE_FILE)).toEqual([
      `${PROSE_FILE}: line 6 imports WidgetDemo, which the page never uses`,
    ]);
  });

  it("fails an import of the library source, resolved from the page or by path, as APP_DEEP_IMPORT does", () => {
    const source = prosePage(
      [
        'import { cn } from "../../../../../../../packages/fuse/lib/../src/styles/cn";',
        'import { tv } from "@repo/packages/fuse/src/styles/tv";',
      ],
      ["<p>{cn(tv())}</p>"]
    );
    expect(mdxPageProblems(source, PROSE_FILE)).toEqual([
      `${PROSE_FILE}: line 2 imports ../../../../../../../packages/fuse/lib/../src/styles/cn; a docs page consumes @elmeragroup/fuse through its package exports, never packages/fuse/src`,
      `${PROSE_FILE}: line 3 imports @repo/packages/fuse/src/styles/tv; a docs page consumes @elmeragroup/fuse through its package exports, never packages/fuse/src`,
    ]);
  });

  it("fails the library Sidebar outside the Sidebar page, as DOCS_CHROME_SIDEBAR does", () => {
    const imports = [
      'import { Sidebar } from "@elmeragroup/fuse/sidebar";',
      'import { Sidebar as Nav } from "@elmeragroup/fuse";',
    ];
    const source = prosePage(imports, ["<Sidebar.Root />", "", "<Nav.Root />"]);
    expect(mdxPageProblems(source, PROSE_FILE)).toEqual([
      `${PROSE_FILE}: line 2 imports the library Sidebar, which only the Sidebar page demonstrates`,
      `${PROSE_FILE}: line 3 imports the library Sidebar, which only the Sidebar page demonstrates`,
    ]);
    expect(mdxPageProblems(source, SIDEBAR_FILE)).toEqual([]);
  });

  it("fails a className or style on an element, which the class rules check in a page.tsx", () => {
    const source = prosePage(
      ['import { Button } from "@elmeragroup/fuse/button";'],
      ['<Button className="bg-red-500">Save</Button>', "", 'Some <span style={{ color: "red" }}>red</span>.']
    );
    expect(mdxPageProblems(source, PROSE_FILE)).toEqual([
      `${PROSE_FILE}: line 8 gives <Button> a className; a page.mdx writes no styling, so style the TSX component it renders`,
      `${PROSE_FILE}: line 10 gives <span> a style; a page.mdx writes no styling, so style the TSX component it renders`,
    ]);
  });
});
