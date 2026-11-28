import * as McpSchema from "effect/ai/McpSchema";
import { describe, expect, it } from "vitest";

import type { Hit } from "../src/search.ts";
import { line } from "../src/usage-log.ts";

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

  it("logs each href of a read as written, with what it resolved to, cut to 100 characters", () => {
    const long = `/components/${"z".repeat(120)}`;
    expect(
      line({
        tool: "read_doc",
        commit: "abc123",
        client: claudeCode,
        outcome: {
          _tag: "Read",
          hrefs: [
            { href: "https://fuse.elmeragroup.no/components/button.md#usage", outcome: "resolved" },
            { href: "/quick-start", outcome: "no-markdown" },
            { href: long, outcome: "not-found" },
          ],
        },
        result: resultOf(500, 90, 40),
        durationMs: 1.25,
      })
    ).toEqual({
      event: "tool_call",
      tool: "read_doc",
      commit: "abc123",
      client: { name: "claude-code", version: "2.1.332" },
      characters: 630,
      durationMs: 1.3,
      outcome: "answered",
      hrefs: [
        { href: "https://fuse.elmeragroup.no/components/button.md#usage", outcome: "resolved" },
        { href: "/quick-start", outcome: "no-markdown" },
        { href: `${long.slice(0, 99)}…`, outcome: "not-found" },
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
});
