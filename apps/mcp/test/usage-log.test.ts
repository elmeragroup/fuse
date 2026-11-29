import * as McpSchema from "effect/ai/McpSchema";
import { describe, expect, it } from "vitest";

import { buildLibrary, readDocs } from "../src/read-doc.ts";
import type { Hit } from "../src/search.ts";
import { line } from "../src/usage-log.ts";
import { catalog, ORIGIN } from "./fixtures.ts";

// Unit under test: the usage line built from one tool call. Oracle: the field list in
// usage-log.ts's module header, which the deploy's privacy note is written from. Each expected
// line is written out by hand.

/** A result of text blocks with these lengths. */
function resultOf(...lengths: number[]): McpSchema.CallToolResult {
  return new McpSchema.CallToolResult({
    content: lengths.map((length) => ({ type: "text", text: "x".repeat(length) })),
  });
}

/** A hit that lacks the given query words. */
function hit(href: string, ...missing: string[]): Hit {
  return { title: href, href, excerpt: "", missing };
}

const claudeCode: McpSchema.Implementation = {
  name: "claude-code",
  title: "Claude Code",
  version: "2.1.332",
  description: "Anthropic's agentic coding tool",
  websiteUrl: "https://claude.com/claude-code",
};

/** A search call with no client, for the cases that vary only its query. */
const searchCall = {
  tool: "search_docs",
  commit: "abc123",
  client: undefined,
  outcome: { _tag: "Search", query: "", results: { hits: [], anyPageHoldsAll: false } },
  result: resultOf(1),
  durationMs: 1,
} as const;

describe("line", () => {
  it("counts the hits and the partial ones of a search, with the client's name and version alone", () => {
    expect(
      line({
        tool: "search_docs",
        commit: "abc123",
        client: claudeCode,
        outcome: {
          _tag: "Search",
          query: "button spinner",
          results: {
            hits: [hit("/components/button#pending"), hit("/components/spinner", "button")],
            anyPageHoldsAll: true,
          },
        },
        result: resultOf(300, 12),
        durationMs: 2.345,
      })
    ).toEqual({
      event: "tool_call",
      tool: "search_docs",
      commit: "abc123",
      client: { name: "claude-code", version: "2.1.332" },
      characters: 312,
      durationMs: 2.3,
      outcome: "answered",
      query: "button spinner",
      hits: 2,
      anyPageHoldsAll: true,
      partialHits: 1,
    });
  });

  it("logs a search that found nothing, and leaves the client out when the request names none", () => {
    expect(
      line({
        tool: "search_docs",
        commit: "abc123",
        client: undefined,
        outcome: { _tag: "Search", query: "zebra", results: { hits: [], anyPageHoldsAll: false } },
        result: resultOf(80),
        durationMs: 0.04,
      })
    ).toEqual({
      event: "tool_call",
      tool: "search_docs",
      commit: "abc123",
      characters: 80,
      durationMs: 0,
      outcome: "answered",
      query: "zebra",
      hits: 0,
      anyPageHoldsAll: false,
      partialHits: 0,
    });
  });

  it("cuts a long query to 100 characters and the client's fields to 64", () => {
    const logged = line({
      tool: "search_docs",
      commit: "abc123",
      client: { name: "n".repeat(70), version: "1".repeat(65) },
      outcome: {
        _tag: "Search",
        query: "q".repeat(200),
        results: { hits: [hit("/a", "q")], anyPageHoldsAll: false },
      },
      result: resultOf(10),
      durationMs: 1,
    });
    expect(logged).toMatchObject({
      client: { name: `${"n".repeat(63)}…`, version: `${"1".repeat(63)}…` },
      query: `${"q".repeat(99)}…`,
      hits: 1,
      anyPageHoldsAll: false,
      partialHits: 1,
    });
  });

  it("logs each href of a read as the page and section it names, with what it resolved to", () => {
    expect(
      line({
        tool: "read_doc",
        commit: "abc123",
        client: claudeCode,
        outcome: {
          _tag: "Read",
          hrefs: [
            { name: { _tag: "Page", path: "/components/button", section: "usage" }, outcome: "resolved" },
            { name: { _tag: "Page", path: "/quick-start", section: undefined }, outcome: "no-markdown" },
            { name: { _tag: "UnknownSection", path: "/components/button" }, outcome: "not-found" },
            { name: { _tag: "NoPage", reason: "other-origin" }, outcome: "not-found" },
          ],
        },
        result: resultOf(500, 90, 40, 60),
        durationMs: 1.25,
      })
    ).toEqual({
      event: "tool_call",
      tool: "read_doc",
      commit: "abc123",
      client: { name: "claude-code", version: "2.1.332" },
      characters: 690,
      durationMs: 1.3,
      outcome: "answered",
      hrefs: [
        { path: "/components/button", section: "usage", outcome: "resolved" },
        { path: "/quick-start", outcome: "no-markdown" },
        { path: "/components/button", reason: "unknown-section", outcome: "not-found" },
        { reason: "other-origin", outcome: "not-found" },
      ],
    });
  });

  it("logs a call whose arguments did not decode with no query, href or error text", () => {
    expect(
      line({
        tool: "read_doc",
        commit: "abc123",
        client: claudeCode,
        outcome: { _tag: "InvalidArguments" },
        result: resultOf(87),
        durationMs: 0.2,
      })
    ).toEqual({
      event: "tool_call",
      tool: "read_doc",
      commit: "abc123",
      client: { name: "claude-code", version: "2.1.332" },
      characters: 87,
      durationMs: 0.2,
      outcome: "invalid-arguments",
    });
  });

  it("cuts a query and the client's fields by code point, never inside an emoji", () => {
    // The reviewer's query: 100 code points, 101 code units, which a cut by code unit split
    // inside the emoji, leaving a lone surrogate that jq rejects.
    const reviewed = line({
      ...searchCall,
      client: { name: `${"n".repeat(62)}😀x`, version: `${"v".repeat(63)}😀x` },
      outcome: { ...searchCall.outcome, query: `${"q".repeat(98)}😀x` },
    });
    expect(reviewed).toMatchObject({
      client: { name: `${"n".repeat(62)}😀x`, version: `${"v".repeat(63)}…` },
      query: `${"q".repeat(98)}😀x`,
    });
    const longer = line({
      ...searchCall,
      outcome: { ...searchCall.outcome, query: `${"q".repeat(98)}😀xy` },
    });
    expect(longer).toMatchObject({ query: `${"q".repeat(98)}😀…` });
    const lone = line({ ...searchCall, outcome: { ...searchCall.outcome, query: "lone \ud83d end" } });
    expect(lone).toMatchObject({ query: "lone \ufffd end" });
    for (const logged of [reviewed, longer, lone]) {
      expect("query" in logged && logged.query.isWellFormed()).toBe(true);
    }
  });
});

describe("the hrefs of a read", () => {
  const library = buildLibrary(catalog.documents, catalog.index, new URL(ORIGIN));

  /** The `hrefs` of the line for a read of these hrefs. */
  const logged = (...hrefs: string[]) => {
    const read = line({
      tool: "read_doc",
      commit: "abc123",
      client: undefined,
      outcome: { _tag: "Read", hrefs: readDocs(library, hrefs) },
      result: resultOf(1),
      durationMs: 1,
    });
    return "hrefs" in read ? read.hrefs : undefined;
  };

  it("logs the path and section of a same-origin href, without its userinfo or query", () => {
    expect(
      logged(
        "https://demo:synthetic-password@fuse.elmeragroup.no/components/button.md?access_token=synthetic-token#usage",
        "/components/button?access_token=synthetic-token"
      )
    ).toEqual([
      { path: "/components/button", section: "usage", outcome: "resolved" },
      { path: "/components/button", outcome: "resolved" },
    ]);
  });

  it("logs a path no page has, and a section the page lacks, by a reason alone", () => {
    expect(
      logged(
        "/reset/synthetic-path-token",
        "/components/button#access_token=synthetic-fragment-token",
        "/components/button#access_token%3Dsynthetic-encoded-token",
        "/quick-start#access_token=synthetic-no-markdown-token",
        "/nope/?token=t#x"
      )
    ).toEqual([
      { reason: "unknown-path", outcome: "not-found" },
      { path: "/components/button", reason: "unknown-section", outcome: "not-found" },
      { path: "/components/button", reason: "unknown-section", outcome: "not-found" },
      { path: "/quick-start", reason: "unknown-section", outcome: "no-markdown" },
      { reason: "unknown-path", outcome: "not-found" },
    ]);
  });

  it("logs /llms.txt by its name, without the fragment the href carries", () => {
    expect(logged("/llms.txt#access_token=synthetic-llms-token")).toEqual([
      { path: "/llms.txt", outcome: "resolved" },
    ]);
  });

  it("logs only a reason for an href over another scheme, on another origin or that does not parse", () => {
    expect(
      logged(
        "blob:https://demo:synthetic-blob-password@fuse.elmeragroup.no/components/button#usage",
        "data:text/plain,synthetic-data-text",
        "javascript:void('synthetic-javascript-text')",
        "https://project.example.test/private/project?token=t#draft",
        "https://["
      )
    ).toEqual([
      { reason: "unsupported-scheme", outcome: "not-found" },
      { reason: "unsupported-scheme", outcome: "not-found" },
      { reason: "unsupported-scheme", outcome: "not-found" },
      { reason: "other-origin", outcome: "not-found" },
      { reason: "malformed", outcome: "not-found" },
    ]);
  });

  it("logs no text from an href that the catalog does not hold", () => {
    // The paths and section ids of the fixture catalog, written out, and the index's name.
    const held = new Set([
      "/llms.txt",
      "/components/button",
      "overview",
      "usage",
      "examples",
      "pending",
      "disabled",
      "api-reference",
      "api-button",
      "tokens-consumed",
      "/quick-start",
    ]);
    const hrefs = [
      "/components/button#usage",
      "/components/button#pendng",
      "/components/%62utton#usage",
      "/components/button#:~:text=synthetic-fragment-text",
      "#synthetic-bare-fragment",
      "/components/button/.md",
      "blob:https://fuse.elmeragroup.no/synthetic-blob-id",
      '/"}\n{"message":"synthetic-injected-line"}',
    ];
    const entries = logged(...hrefs) ?? [];
    expect(entries).toHaveLength(hrefs.length);
    entries.forEach((entry, at) => {
      for (const value of Object.values(entry)) {
        if (hrefs[at]?.includes(value) === true)
          expect(held, `${value} from ${hrefs[at] ?? ""}`).toContain(value);
      }
    });
  });
});
