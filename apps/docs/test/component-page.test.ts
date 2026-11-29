import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import type { ComponentApiArtifact } from "../src/lib/docs-model";
import { COMPONENT_INVENTORY } from "./component-inventory";
import { fetchText } from "./docs-server";
import { markupText } from "./html";

const docsRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

/** The reviewed demo files of the Button page, the oracle for how many frames it renders. */
const BUTTON_DEMOS = COMPONENT_INVENTORY.get("button")?.demos ?? [];

describe("component page anatomy", () => {
  it("renders H1, lede and the two meta links", async () => {
    const html = await fetchText("/components/button");
    expect(html).toMatch(/<h1[^>]*>Button<\/h1>/);
    expect(html).toContain("Triggers an action.");
    expect(html).toContain('href="/components/button.md"');
    expect(html).toContain("View as Markdown");
    expect(html).toContain(
      'href="https://github.com/elmeragroup/fuse/blob/main/packages/fuse/src/components/button/button.tsx"'
    );
    expect(html).toContain("View source");
    // The intro carries neither an import line nor a client or server badge. Usage holds the imports.
    const intro = html.slice(html.indexOf("<h1"), html.indexOf("data-demo-frame"));
    expect(intro).not.toContain("@elmeragroup/fuse/button");
    expect(intro).not.toMatch(/>(?:client|server)</u);
  });

  it("renders one demo frame per scenario, with a themed stage and extracted source", async () => {
    const html = await fetchText("/components/button");
    expect(BUTTON_DEMOS.length).toBeGreaterThan(0);
    expect([...html.matchAll(/<section[^>]*data-demo-frame/g)]).toHaveLength(BUTTON_DEMOS.length);
    // The stage names its own theme coordinate and density.
    const stages = [...html.matchAll(/<div[^>]*data-demo-stage[^>]*>/g)].map(([tag]) => tag);
    expect(stages).toHaveLength(BUTTON_DEMOS.length);
    for (const stage of stages) {
      expect(stage).toMatch(/data-theme-identity="[a-z]+"/u);
      expect(stage).toMatch(/data-theme-brand="[a-z]+"/u);
      expect(stage).toMatch(/data-density="(?:dense|comfortable)"/u);
    }
    expect(html).toContain("data-demo-source");
    // Extracted, highlighted source of the authored demo file.
    expect(html).toContain("sh__token--keyword");
  });

  it("renders the Usage shape: a named default stage, the Usage code, then examples at level 3", async () => {
    const html = await fetchText("/components/button");
    // The default stage has no heading of its own; a hidden label names its frame.
    expect(html).toMatch(/<section[^>]*data-demo-frame[^>]*aria-labelledby="default-demo"/u);
    expect(html).toMatch(/<span[^>]*id="default-demo"[^>]*>Button demo<\/span>/u);
    expect(html).toMatch(/<h2[^>]*id="usage"/u);
    expect(html).toMatch(/<h2[^>]*id="examples"/u);
    expect(html).toMatch(/<h3[^>]*id="outline"[^>]*>Outline<\/h3>/u);
    const order = [
      'id="default-demo"',
      'id="usage"',
      'id="examples"',
      'id="outline"',
      'id="api-reference"',
      'id="tokens-consumed"',
    ];
    const offsets = order.map((marker) => html.indexOf(marker));
    expect(offsets.every((offset) => offset !== -1)).toBe(true);
    expect(offsets).toEqual(offsets.toSorted((left, right) => left - right));
  });

  it("carries Button's usage rules in its reference and its markdown endpoint", async () => {
    // Oracle: the rules the page used to state in prose, which now live on `children`.
    const rules = ['data-icon="inline-start"', "size-auto", "viewBox"];
    const html = await fetchText("/components/button");
    const reference = html.slice(html.indexOf('id="api-button-children"'));
    expect(html).toContain('id="api-button-children"');
    const markdown = await fetchText("/components/button.md");
    const row = markdown.split("\n").find((line) => line.startsWith("| `children` |")) ?? "";
    for (const rule of rules) {
      expect(reference).toContain(rule.replaceAll('"', "&quot;"));
      expect(row).toContain(rule);
    }
  });

  it("renders a markdown link in a prop description as an anchor", async () => {
    // Oracle: `Field.Error`'s `match` description links `ValidityState` to MDN in markdown.
    const html = await fetchText("/components/field");
    expect(html.slice(html.indexOf('id="api-reference"'))).toMatch(
      /<a[^>]*href="https:\/\/developer\.mozilla\.org\/en-US\/docs\/Web\/API\/ValidityState"[^>]*>ValidityState<\/a>/u
    );
  });

  it("renders a hook description's code spans as code", async () => {
    // Oracle: `useCarousel`'s JSDoc names `Carousel.Root` in a code span.
    const html = await fetchText("/components/carousel");
    expect(html).toMatch(/The enclosing <code[^>]*>Carousel\.Root<\/code>/u);
  });

  it("renders the API reference as expandable rows with a per-part RSC indicator", async () => {
    const html = await fetchText("/components/button");
    expect(html).toContain('id="api-reference"');
    expect(html).toContain('id="api-button"');
    // details/summary rows, deep-linkable per prop.
    expect(html).toMatch(/<details[\s\S]*?<summary[^>]*id="api-button-isVisuallyDisabled"/);
    expect(html).toContain('id="api-button-isVisuallyDisabled"');
    expect(html).toContain('href="#api-button-isVisuallyDisabled"');
    expect(html).toContain("predictionZoneSize");
    // Prop · Type · Default header, RSC as a per-part indicator rather than a column.
    expect(html).toContain(">Prop<");
    expect(html).toContain(">Type<");
    expect(html).toContain(">Default<");
    expect(html).toContain('data-rsc="client"');
    // The indicator's own text — HTML-escaped, since the label is a quoted directive.
    expect(html).toContain("&quot;use client&quot;");
    // Oracle: the committed artifact's count of `Button`'s props without rows.
    // SAFETY: generation rewrites any committed artifact that disagrees with its serializer, and
    // the drift check (`api-artifact.test.ts`) fails on that rewrite.
    const artifact = JSON.parse(
      readFileSync(join(docsRoot, "src/app/(docs)/components/button/api.json"), "utf8")
    ) as ComponentApiArtifact;
    const count = artifact.parts.find((part) => part.name === "Button")?.forwardedCount;
    expect(count).toBeGreaterThan(0);
    expect(html).toMatch(
      new RegExp(
        `<code[^>]*>Button</code>(?:'|&#x27;)s TypeScript type includes ${String(count)} props without API rows\\.`,
        "u"
      )
    );
    expect(html).toContain("Base UI primitive props");
    expect(html).toContain('id="api-button-focusableWhenDisabled"');
    expect(html).toContain("Whether the button should be focusable when disabled.");
    expect(html).not.toContain('id="api-button-onClick"');
    expect(html).toContain(
      'aria-label="Button Base UI primitive props: name, type, default. Each row expands."'
    );
    expect(html).not.toContain("Base UI primitive props props:");
  });

  it("collapses long types in closed rows, keeps the full signature in the panel", async () => {
    const html = await fetchText("/components/button");
    // The summary carries the row's id, and the panel follows it inside the same `details`.
    const onIntentStart = html.indexOf('id="api-button-onIntent"');
    expect(onIntentStart).toBeGreaterThan(-1);
    const summaryEnd = html.indexOf("</summary>", onIntentStart);
    const summary = html.slice(onIntentStart, summaryEnd);
    const panel = html.slice(summaryEnd, html.indexOf("</details>", summaryEnd));
    // `onIntent` prints as `(() => void) | undefined`; the closed row says `function`.
    expect(summary).toMatch(/<code[^>]*>function<\/code>/);
    // The panel carries the real signature, highlighted by sugar-high.
    const signature = /<pre[^>]*>([\s\S]*?)<\/pre>/.exec(panel)?.[1] ?? "";
    expect(signature).toContain("sh__token");
    expect(markupText(signature)).toBe("(() => void) | undefined");
    // `onIntent` has no default, so its panel shows the dash, never an empty cell.
    expect(panel).toMatch(/<dt[^>]*>Default<\/dt>\s*<dd[^>]*><span[^>]*>—<\/span>/);
  });

  it("renders the generated tokens-consumed section with swatches", async () => {
    const html = await fetchText("/components/button");
    expect(html).toContain('id="tokens-consumed"');
    expect(html).toContain("data-token-swatch");
    expect(html).toContain("--primary");
    expect(html).toContain("--control-h-md");
  });

  it("renders a namespace compound as one table per part", async () => {
    const html = await fetchText("/components/dialog");
    expect(html).toContain('id="api-dialog-root"');
    expect(html).toContain('id="api-dialog-content"');
    expect(html).toContain('id="api-dialog-footer"');
    expect(html).toContain("showCloseButton");
  });

  it("renders an extra entry's parts under a heading naming its import", async () => {
    // Oracle: the Command page documents `@elmeragroup/fuse/command-virtual`, whose
    // `CommandVirtual.List` declares `estimateSize` and `overscan`.
    const html = await fetchText("/components/command");
    const api = html.slice(html.indexOf('id="api-reference"'));
    expect(api).toMatch(
      /<h3[^>]*id="api-entry-command-virtual"[^>]*>From <code[^>]*>@elmeragroup\/fuse\/command-virtual<\/code>/
    );
    expect(api.indexOf('id="api-entry-command-virtual"')).toBeGreaterThan(
      api.indexOf('id="api-command-root"')
    );
    expect(api).toContain('id="api-commandvirtual-list"');
    expect(api).toContain('id="api-commandvirtual-list-estimateSize"');
    expect(api).toContain('id="api-commandvirtual-list-overscan"');
    expect(html).toContain('href="#api-commandvirtual-list"');
  });

  it("lists the page's generated sections in the on-page TOC", async () => {
    const html = await fetchText("/components/scroll-area");
    expect(html).toContain('href="#api-reference"');
    expect(html).toContain('href="#tokens-consumed"');
    expect(html).toContain('href="#horizontal"');
    expect(html).toContain('href="#usage"');
    expect(html).toContain('id="usage"');
  });
});
