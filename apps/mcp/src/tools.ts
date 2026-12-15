/**
 * The two tools, `search_docs` and `read_doc`. Each tool defines its input as one schema. The
 * server generates the advertised input schema from it, and the handler decodes the call's
 * arguments with it, so a client cannot pass what the advertised schema rules out. Both tools
 * answer in plain text, with no `structuredContent`, so the agent reads markdown rather than
 * escaped JSON. Each call writes one usage line, which `usage-log.ts` documents, when the settings
 * turn the log on.
 */

import * as McpSchema from "effect/ai/McpSchema";
import * as McpServer from "effect/ai/McpServer";
import * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as References from "effect/References";
import * as Schema from "effect/Schema";

import { Catalog } from "./catalog.ts";
import { ServerConfig } from "./config.ts";
import * as ReadDoc from "./read-doc.ts";
import * as Search from "./search.ts";
import * as UsageLog from "./usage-log.ts";

/** The `search_docs` arguments. */
const SearchDocsInput = Schema.Struct({
  query: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(200)).annotate({
    description: "A component, a prop, a task or a description of the UI, in 1 to 200 characters.",
  }),
  limit: Schema.optionalKey(
    Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 20 })).annotate({
      description: "The most results to return, 1 to 20. Defaults to 8.",
    })
  ),
  kind: Schema.optionalKey(
    Schema.Literals(["reference", "guidance"]).annotate({
      description:
        "The kind of page to search. Pass reference for the component pages, the Foundations pages such as theming and density, and the handbook. Pass guidance for design guidelines and patterns. Searches both when left out.",
    })
  ),
});

/** The `read_doc` arguments. */
const ReadDocInput = Schema.Struct({
  // The longest real href, with the origin, .md and the longest fragment, is under 110 characters.
  hrefs: Schema.Array(Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(200)))
    .check(Schema.isMinLength(1), Schema.isMaxLength(ReadDoc.HREFS_PER_CALL))
    .annotate({
      description: `1 to ${String(ReadDoc.HREFS_PER_CALL)} docs hrefs of at most 200 characters each, such as /components/button or /components/button#api-reference, with or without the docs origin and .md. /llms.txt returns the index of every page.`,
    }),
});

/** The input schema a tool advertises, generated from the schema its handler decodes with. */
function inputSchemaOf(schema: Schema.Top): McpSchema.ToolJson {
  const document = Schema.toJsonSchemaDocument(schema);
  return { ...document.schema, type: "object" };
}

/** Both tools read the catalog and change nothing, so a client may call them freely and repeat them. */
const READ_ONLY: McpSchema.ToolAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

/** A result that holds text blocks and nothing else. */
function textResult(blocks: readonly string[]): McpSchema.CallToolResult {
  return new McpSchema.CallToolResult({ content: blocks.map((text) => ({ type: "text", text })) });
}

/** The text blocks a tool answers with, and what it found, for the usage log. */
type Answer = { readonly blocks: readonly string[]; readonly outcome: UsageLog.Outcome };

/** What every handler needs to write its usage line: the server's commit, and whether to write it. */
type UsageSettings = { readonly commit: string; readonly usageLog: boolean };

/**
 * Decodes a call's arguments, then answers with `answer`. When the schema rejects the arguments,
 * the handler answers with a tool result that sets `isError`, which the agent reads and corrects,
 * rather than a protocol error. Either way it writes the call's usage line, when `usage` asks for
 * it.
 */
function handler<S extends Schema.Top & { readonly DecodingServices: never }>(
  name: UsageLog.Tool,
  schema: S,
  usage: UsageSettings,
  answer: (input: S["Type"]) => Answer
) {
  const decode = Schema.decodeUnknownEffect(schema);
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- this is the parse step: addTool hands over the call's arguments unchecked, and the schema decodes them here
  return (payload: unknown) =>
    Effect.gen(function* () {
      const [elapsed, { result, outcome }] = yield* decode(payload).pipe(
        Effect.map((input) => {
          const { blocks, outcome } = answer(input);
          return { result: textResult(blocks), outcome };
        }),
        Effect.catchTag("SchemaError", (error) =>
          Effect.succeed({
            result: new McpSchema.CallToolResult({
              isError: true,
              content: [{ type: "text", text: `Invalid ${name} arguments: ${error.message}` }],
            }),
            outcome: { _tag: "InvalidArguments" } as const,
          })
        ),
        Effect.timed
      );
      if (usage.usageLog) {
        const { clientInfo } = yield* McpSchema.McpRequestContext;
        // Cleared so that the line holds what usage-log.ts documents and nothing a middleware
        // annotated the request with.
        yield* Effect.logInfo(
          UsageLog.line({
            tool: name,
            commit: usage.commit,
            client: clientInfo,
            outcome,
            result,
            durationMs: Duration.toMillis(elapsed),
          })
        ).pipe(
          Effect.provideService(References.CurrentLogAnnotations, {}),
          Effect.provideService(References.CurrentLogSpans, [])
        );
      }
      return result;
    }).pipe(Effect.withSpan(`tool.${name}`));
}

/** The line under a hit's href that names the query words it lacks, or nothing for a full match. */
function missingLine(hit: Search.Hit): string {
  if (hit.missing.length === 0) return "";
  return `\n   Missing: ${hit.missing.map((word) => JSON.stringify(word)).join(", ")}`;
}

/** The lines `search_docs` answers with. */
function searchText(query: string, results: Search.Results): string {
  const { hits, anyPageHoldsAll } = results;
  if (hits.length === 0) {
    return `Nothing matches "${query}". Try other words, or read /llms.txt for the list of every page.`;
  }
  const list = hits
    .map(
      (hit, rank) => `${String(rank + 1)}. ${hit.title}\n   ${hit.href}${missingLine(hit)}\n   ${hit.excerpt}`
    )
    .join("\n\n");
  return anyPageHoldsAll
    ? list
    : `No page holds every word of the query, and other words may find what it asks for.\n\n${list}`;
}

/** The `search_docs` answer, with the results it came from. */
function searchAnswer(
  index: Search.SearchIndex,
  query: string,
  limit: number,
  options: Search.SearchOptions
): Answer {
  const results = Search.search(index, query, limit, options);
  return { blocks: [searchText(query, results)], outcome: { _tag: "Search", query, results } };
}

/** The `read_doc` answer, with what each href resolved to. */
function readAnswer(library: ReadDoc.Library, hrefs: readonly string[]): Answer {
  const blocks = ReadDoc.readDocs(library, hrefs);
  return {
    blocks: blocks.map((block) => block.text),
    outcome: {
      _tag: "Read",
      hrefs: blocks.map(({ name, outcome }) => ({ name, outcome })),
    },
  };
}

/** Registers `search_docs` and `read_doc` on the server, over the decoded catalog. */
export const ToolsLive = Layer.effectDiscard(
  Effect.gen(function* () {
    const server = yield* McpServer.McpServer;
    const { library, search } = yield* Catalog;
    const usage = yield* ServerConfig;
    yield* server.addTool({
      tool: new McpSchema.Tool({
        name: "search_docs",
        title: "Search the Fuse docs",
        description:
          "Searches the Fuse docs, which hold a page per component with its API reference and examples, the Foundations pages and the handbook, and guidance: design guidelines for components and patterns that combine them. Each result is a page title, an href to the best-matching section, and an excerpt. A result matches on the page's title, keywords and description and on the section's text and example code. A Missing line names the query words a result lacks. Pass the href to read_doc.",
        inputSchema: inputSchemaOf(SearchDocsInput),
        annotations: READ_ONLY,
      }),
      annotations: Context.empty(),
      handle: handler("search_docs", SearchDocsInput, usage, ({ query, limit, kind }) =>
        searchAnswer(search, query, limit ?? 8, kind === undefined ? {} : { kind })
      ),
    });
    yield* server.addTool({
      tool: new McpSchema.Tool({
        name: "read_doc",
        title: "Read Fuse docs pages",
        description: `Reads Fuse docs pages or sections as markdown, one text block per href in request order. An href with a fragment returns that section and every section under it, ending on a Sections: line that lists the page's second-level sections. #overview is the title and lede, #api-reference the whole API reference, and #api-<part> one part. One call returns at most ${String(ReadDoc.CALL_BUDGET)} characters. A page or section that does not fit comes back as its size and the hrefs of the sections under it, to read in later calls.`,
        inputSchema: inputSchemaOf(ReadDocInput),
        annotations: READ_ONLY,
        // Claude Code saves a text result over 50,000 characters to a file unless the tool declares a larger size.
        _meta: { "anthropic/maxResultSizeChars": ReadDoc.CALL_BUDGET },
      }),
      annotations: Context.empty(),
      handle: handler("read_doc", ReadDocInput, usage, ({ hrefs }) => readAnswer(library, hrefs)),
    });
  })
);
