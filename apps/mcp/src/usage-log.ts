/**
 * The usage log: one line per tool call, which tells what agents ask the docs for and what they
 * do not find. `tools.ts` writes it through Effect's logger, and `main.ts` prints each log entry
 * to stdout as one JSON object. `FUSE_USAGE_LOG=false` turns the log off, as do `no`, `off`, `0`
 * and `n`. Any value outside those and `true`, `yes`, `on`, `1` and `y` fails startup.
 *
 * The JSON object is Effect's: `message` holds the line below, `level` is `INFO` and `timestamp` is
 * the end of the call in ISO 8601. `spans` holds `http.span`, the milliseconds since the server
 * took the request, and `annotations` and `fiberId` are Effect's own and carry nothing about the
 * caller. The line holds these fields:
 *
 * - `event`: always `"tool_call"`, which tells a usage line apart from other log entries.
 * - `tool`: `"search_docs"` or `"read_doc"`.
 * - `commit`: the commit the server was built from, as `FUSE_COMMIT` gives it.
 * - `client`: the `name` and `version` of the client, each cut to {@link CLIENT_FIELD_LENGTH}
 *   characters, from the `io.modelcontextprotocol/clientInfo` member of the request's `_meta`,
 *   which a 2026-07-28 client sends on every request. The field is left out when the request does
 *   not carry it. The client's other fields are not logged.
 * - `characters`: the characters of text the call returned.
 * - `durationMs`: the time the server took to decode the arguments and build the answer, in
 *   milliseconds to one decimal.
 * - `outcome`: `"answered"`, or `"invalid-arguments"` when the arguments did not decode. An invalid
 *   call logs no other field, neither the arguments nor the error message, which repeats them.
 * - For an answered `search_docs`: `query`, the query cut to {@link LOGGED_TEXT_LENGTH} characters;
 *   `hits`, the number of results; `anyPageHoldsAll`, whether some page holds every word of the
 *   query; and `partialHits`, the number of results that carry a `Missing:` line.
 * - For an answered `read_doc`: `hrefs`, one `{ href, outcome }` per requested href in request
 *   order, with the href as the agent wrote it, cut to {@link LOGGED_TEXT_LENGTH} characters, and an
 *   outcome of `"resolved"` (docs text, or its size when it did not fit), `"no-markdown"` (a page
 *   with no markdown on this server, answered with its URL) or `"not-found"` (no such page or
 *   section, or not a docs href).
 *
 * The line holds nothing else about the caller: no IP address, no header, no session or thread id
 * from `_meta`. A query and an href are text an agent wrote, which may hold something from its
 * user's project, so both are cut short.
 */

import type * as McpSchema from "effect/ai/McpSchema";

import type * as ReadDoc from "./read-doc.ts";
import type * as Search from "./search.ts";

/**
 * The most characters of a query or an href the log keeps. Most queries name a component and a
 * task in a few words, so 100 keeps them whole, and half the 200 the tool accepts.
 */
export const LOGGED_TEXT_LENGTH = 100;

/** The most characters of the client's name and of its version the log keeps. */
export const CLIENT_FIELD_LENGTH = 64;

/** The two tools. */
export type Tool = "search_docs" | "read_doc";

/** What a call's arguments decoded to, and what the tool found for them. */
export type Outcome =
  | {
      readonly _tag: "Search";
      /** The query as the agent wrote it. */
      readonly query: string;
      /** The results `search_docs` answered with. */
      readonly results: Search.Results;
    }
  | {
      readonly _tag: "Read";
      /** Each requested href, as the agent wrote it, with what it resolved to. */
      readonly hrefs: readonly { readonly href: string; readonly outcome: ReadDoc.HrefOutcome }[];
    }
  | { readonly _tag: "InvalidArguments" };

/** One tool call, as the handler saw it. */
export type ToolCall = {
  /** The tool called. */
  readonly tool: Tool;
  /** The commit the server was built from. */
  readonly commit: string;
  /** What the client sent about itself on this request, when it sent anything. */
  readonly client: McpSchema.Implementation | undefined;
  /** What the arguments decoded to and what the tool found. */
  readonly outcome: Outcome;
  /** The result the call answered with. */
  readonly result: McpSchema.CallToolResult;
  /** The time the call took, in milliseconds. */
  readonly durationMs: number;
};

/** The fields every line holds. */
type Common = {
  readonly event: "tool_call";
  readonly tool: Tool;
  readonly commit: string;
  readonly client?: { readonly name: string; readonly version: string };
  readonly characters: number;
  readonly durationMs: number;
};

/** One usage line, as the module header documents it. */
export type UsageLine = Common &
  (
    | {
        readonly outcome: "answered";
        readonly query: string;
        readonly hits: number;
        readonly anyPageHoldsAll: boolean;
        readonly partialHits: number;
      }
    | {
        readonly outcome: "answered";
        readonly hrefs: readonly { readonly href: string; readonly outcome: ReadDoc.HrefOutcome }[];
      }
    | { readonly outcome: "invalid-arguments" }
  );

/** Cuts text to `length` characters, the last one an ellipsis when it was longer. */
function cut(text: string, length: number): string {
  return text.length <= length ? text : `${text.slice(0, length - 1)}…`;
}

/**
 * Builds the usage line of one tool call.
 *
 * @param call - The call: the tool, the server's commit, the client, what the tool found, the
 *   result and the duration.
 * @returns The line, with the query and hrefs cut to {@link LOGGED_TEXT_LENGTH} characters and the
 *   client to its name and version.
 */
export function line(call: ToolCall): UsageLine {
  const { client, outcome } = call;
  const measured: Common = {
    event: "tool_call",
    tool: call.tool,
    commit: call.commit,
    characters: call.result.content.reduce(
      (sum, block) => sum + (block.type === "text" ? block.text.length : 0),
      0
    ),
    durationMs: Math.round(call.durationMs * 10) / 10,
  };
  const common: Common =
    client === undefined
      ? measured
      : {
          ...measured,
          client: {
            name: cut(client.name, CLIENT_FIELD_LENGTH),
            version: cut(client.version, CLIENT_FIELD_LENGTH),
          },
        };
  switch (outcome._tag) {
    case "Search": {
      const { hits, anyPageHoldsAll } = outcome.results;
      return {
        ...common,
        outcome: "answered",
        query: cut(outcome.query, LOGGED_TEXT_LENGTH),
        hits: hits.length,
        anyPageHoldsAll,
        partialHits: hits.filter((hit) => hit.missing.length > 0).length,
      };
    }
    case "Read":
      return {
        ...common,
        outcome: "answered",
        hrefs: outcome.hrefs.map(({ href, outcome: resolved }) => ({
          href: cut(href, LOGGED_TEXT_LENGTH),
          outcome: resolved,
        })),
      };
    case "InvalidArguments":
      return { ...common, outcome: "invalid-arguments" };
  }
}
