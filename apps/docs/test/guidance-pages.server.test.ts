import type { Nodes } from "mdast";
import { fromMarkdown } from "mdast-util-from-markdown";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { MDX_GRAMMAR } from "../scripts/lib/markdown-grammar.ts";
import { GUIDANCE_OUTLINES } from "../src/generated/guidance-outlines";
import { DO_AND_DONT_ELEMENT, readLead } from "../src/lib/do-and-dont.ts";
import { fetchOk, fetchText } from "./docs-server";
import { markupText } from "./html";

const docsRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

/** A card in the page's HTML: its Do or Don't header, then its caption. */
const CARD =
  /<figure\b[^>]*><div\b[^>]*>(?:<svg\b.*?<\/svg>)?(Do|Don&#x27;t)<\/div>.*?<figcaption\b[^>]*>(.*?)<\/figcaption>/gsu;

/** The text a node shows, its children's text joined. */
function textOf(node: Nodes): string {
  if ("value" in node && (node.type === "text" || node.type === "inlineCode")) return node.value;
  return "children" in node ? node.children.map((child) => textOf(child)).join("") : "";
}

/** How many links a node holds. */
function linksIn(node: Nodes): number {
  const own = node.type === "link" ? 1 : 0;
  return own + ("children" in node ? node.children.reduce((sum, child) => sum + linksIn(child), 0) : 0);
}

/** Each item of the page's paired lists, in page order: its text and how many links it holds. */
function pairedItems(source: string): readonly { readonly text: string; readonly links: number }[] {
  const items: { readonly text: string; readonly links: number }[] = [];
  const visit = (node: Nodes): void => {
    if (node.type === "mdxJsxFlowElement" && node.name === DO_AND_DONT_ELEMENT) {
      for (const child of node.children) {
        if (child.type !== "list") continue;
        for (const item of child.children) {
          items.push({ text: textOf(item).replaceAll(/\s+/gu, " ").trim(), links: linksIn(item) });
        }
      }
      return;
    }
    if ("children" in node) for (const child of node.children) visit(child);
  };
  // The frontmatter block is YAML, which holds no pair.
  visit(fromMarkdown(source.replace(/^---\n[\s\S]*?\n---\n/u, ""), MDX_GRAMMAR));
  return items;
}

// Unit under test: the production build's serving of guidance pages. Oracles: the Button variants
// demo's opening lines, written out by hand, the page's own MDX for the cards' captions, and the
// markdown shape of every docs page, a title and its sections. Which routes are guidance pages is
// pinned by hand in apps/mcp's read_doc test.
describe("guidance pages on the production build", () => {
  it("loads a Guidelines demo's source, highlighted, from the address its page names", async () => {
    const sourceHref = "/demo-source/components/button/guidelines/button-variants.tsx";
    const html = await fetchText("/components/button/guidelines");
    // The Code view's client fetches this address, which the page hands it in its payload.
    expect(html).toContain(sourceHref);

    const { response, text } = await fetchOk(sourceHref);
    expect(response.headers.get("content-type")).toMatch(/^text\/html/u);
    expect(text).toContain("sh__token--keyword");
    // The demo file's opening lines and export, as authored.
    const source = markupText(text);
    expect(source.startsWith('"use client";')).toBe(true);
    expect(source).toContain('import { Button } from "@elmeragroup/fuse/button";');
    expect(source).toContain("export function ButtonVariants()");
  });

  // Unit under test: the page's captions, which `<DoAndDont>` reads off the list as React nodes.
  // Oracle: the same list in the page's MDX, each item's text with its lead word removed by
  // `readLead`, which has hand-written cases of its own. The two readings must agree on every card of
  // every guidance page, and a link in an item stays a link in its caption.
  it.each(GUIDANCE_OUTLINES.map(({ href }) => href))(
    "captions each card on %s with the item at its position",
    async (href) => {
      const items = pairedItems(readFileSync(join(docsRoot, "src/app/(docs)", href, "page.mdx"), "utf8"));
      const html = await fetchText(href);
      const cards = [...html.matchAll(CARD)].map(([, , caption = ""]) => caption);
      expect(cards.map((caption) => markupText(caption).replaceAll(/\s+/gu, " ").trim())).toEqual(
        items.map(({ text }) => readLead(text)?.rest ?? text)
      );
      expect(cards.map((caption) => caption.split("<a ").length - 1)).toEqual(
        items.map(({ links }) => links)
      );
    }
  );

  it.each(GUIDANCE_OUTLINES.map(({ href }) => href))(
    "serves %s.md as a markdown twin with sections",
    async (href) => {
      const { response, text } = await fetchOk(`${href}.md`);
      expect(response.headers.get("content-type")).toMatch(/^text\/markdown/u);
      expect(text).toMatch(/^# \S/u);
      expect(text).toMatch(/^## \S/mu);
    }
  );
});
