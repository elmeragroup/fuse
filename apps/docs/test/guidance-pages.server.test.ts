import { describe, expect, it } from "vitest";

import { GUIDANCE_OUTLINES } from "../src/generated/guidance-outlines";
import { fetchOk, fetchText } from "./docs-server";
import { markupText } from "./html";

// Unit under test: the production build's serving of guidance pages. Oracles: the Button variants
// demo's opening lines, written out by hand, and the markdown shape of every docs page, a title and
// its sections. Which routes are guidance pages is pinned by hand in apps/mcp's read_doc test.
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
