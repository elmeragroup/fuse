/**
 * The usage log: one line per tool call, which tells what agents ask the docs for and what they
 * do not find. `tools.ts` writes it through Effect's logger, and `main.ts` prints each log entry
 * to stdout as one JSON object. The log is off unless `FUSE_USAGE_LOG` turns it on, as `config.ts`
 * lists, because a line holds a query that a caller of an open endpoint wrote, and where the lines
 * are kept, for how long and who reads them is decided with the deploy, which turns the log on then.
 *
 * The JSON object is Effect's. `message` holds the line below, `level` is `INFO`, `timestamp` is
 * the end of the call in ISO 8601, and `fiberId` is the number of the fiber that wrote it, such as
 * `#27`. `annotations` and `spans` are always `{}`: the handler clears both before it writes the
 * line, so nothing a middleware annotates a request with reaches it. The line holds these fields:
 *
 * - `event`: always `"tool_call"`, which tells a usage line apart from other log entries.
 * - `tool`: `"search_docs"` or `"read_doc"`.
 * - `commit`: the commit the server was built from, as `FUSE_COMMIT` gives it.
 * - `client`: the `name` and `version` the client claims for itself, each cut to
 *   {@link CLIENT_FIELD_LENGTH} code points, from the `io.modelcontextprotocol/clientInfo` member
 *   of the request's `_meta`, which a 2026-07-28 client sends on every request. The server does
 *   not check either value. The field is left out when the request does not carry it, and the
 *   client's other fields are never logged.
 * - `characters`: the length of the text the call returned, in UTF-16 code units.
 * - `durationMs`: the time the server took to decode the arguments and build the answer, in
 *   milliseconds to one decimal.
 * - `outcome`: `"answered"`, or `"invalid-arguments"` when the arguments did not decode. An invalid
 *   call logs no other field, neither the arguments nor the error message, which repeats them.
 * - For an answered `search_docs`: `query`, the query cut to {@link LOGGED_TEXT_LENGTH} code
 *   points; `hits`, the number of results; `anyPageHoldsAll`, whether some page holds every word
 *   of the query; and `partialHits`, the number of results that carry a `Missing:` line.
 * - For an answered `read_doc`: `hrefs`, one entry per requested href in request order, at most
 *   eight, as the tool takes no more. An entry holds only names the server holds, never text from
 *   the href, and `outcome`: `"resolved"` (docs text, or its size when it did not fit),
 *   `"no-markdown"` (a page with no markdown on this server, answered with its URL) or
 *   `"not-found"`. The other fields are:
 *   - a page the catalog holds: `path`, its docs path, such as `/components/button`, and `section`,
 *     the id of the section the href asked for, left out when it asked for none. `/llms.txt` is
 *     logged as that path, never with a section.
 *   - a page the catalog holds, with a section it does not: `path`, and `reason`
 *     `"unknown-section"`, with `outcome` `"not-found"`, or `"no-markdown"` for a page with no
 *     markdown on this server.
 *   - any other href: `reason` alone, `"unknown-path"` (no page has that path),
 *     `"unsupported-scheme"` (a scheme other than http and https, such as `blob:` or `data:`),
 *     `"other-origin"` or `"malformed"` (not a URL), with `outcome` `"not-found"`.
 *
 * A cut keeps whole code points and ends on `…` when it shortens the text, the `…` counted in the
 * cap. A lone surrogate in a query or a client field is logged as U+FFFD, so each line is valid
 * UTF-8 JSON.
 *
 * The server writes one line for each call that reaches the tool's handler and returns. A call the
 * rate limit refuses, a body over the size limit, a call to an unknown tool, a handler that fails
 * with a defect and a client that disconnects before the answer is built write none. A defect
 * writes an entry at level `ERROR` with an empty `message` and the error and its stack in `cause`,
 * and a disconnect shows as an HTTP entry with status 499.
 *
 * The line holds nothing else about the caller: no IP address, no header, no session or thread id
 * from `_meta`. A query is text an agent wrote, which may hold something from its user's project,
 * so it is cut short.
 *
 * Every HTTP request that reaches Effect's HTTP server also writes one entry, whether the usage log
 * is on or off. A request that Node's HTTP parser rejects is answered by Node, with 400 or 431, and
 * writes none. The entry's `message` is `"Sent HTTP response"`, or empty when the router failed the
 * request, as for a 404. Its `annotations` hold `http.method`, `http.url`, the request target
 * without the query string or the fragment, and `http.status`. `spans` holds `http.span`, the
 * milliseconds the request took. A request the router failed also has `cause`, which repeats the
 * method and the target, such as `HttpServerError: RouteNotFound (GET /miss)`. The target of a 404
 * is text the caller chose: a path, or the scheme and host too when the caller sent an absolute
 * target. A 413 for a body over the size limit and a 429 from the rate limit log their status and
 * no `cause`. A server that cannot
 * start, or stops on an error, writes one JSON entry at level `ERROR` whose `message` says so and
 * whose `cause` holds the error, as `main.ts` documents.
 */

import type * as McpSchema from "effect/ai/McpSchema";

import type * as ReadDoc from "./read-doc.ts";
import type * as Search from "./search.ts";

/**
 * The most code points of a query the log keeps. Most queries name a component and a task in a few
 * words, so 100 keeps them whole, and half the 200 the tool accepts.
 */
export const LOGGED_TEXT_LENGTH = 100;

/** The most code points of the client's name and of its version the log keeps. */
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
      /** Each requested href, as what it names, with what it resolved to. */
      readonly hrefs: readonly { readonly name: ReadDoc.HrefName; readonly outcome: ReadDoc.HrefOutcome }[];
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

/** One href of a read, as the line logs it. */
export type LoggedHref =
  | { readonly path: string; readonly section?: string; readonly outcome: ReadDoc.HrefOutcome }
  | { readonly path: string; readonly reason: "unknown-section"; readonly outcome: ReadDoc.HrefOutcome }
  | { readonly reason: ReadDoc.NoPageReason; readonly outcome: "not-found" };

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
        readonly hrefs: readonly LoggedHref[];
      }
    | { readonly outcome: "invalid-arguments" }
  );

/**
 * Cuts text to `length` code points, the last one an ellipsis when it was longer, after it replaces
 * each lone surrogate with U+FFFD.
 */
function cut(text: string, length: number): string {
  const points = Array.from(text.toWellFormed());
  return points.length <= length ? points.join("") : `${points.slice(0, length - 1).join("")}…`;
}

/** An href of a read as the line logs it: the page and section it names, or why it names none. */
function loggedHref(name: ReadDoc.HrefName, outcome: ReadDoc.HrefOutcome): LoggedHref {
  switch (name._tag) {
    case "Page":
      return name.section === undefined
        ? { path: name.path, outcome }
        : { path: name.path, section: name.section, outcome };
    case "UnknownSection":
      return { path: name.path, reason: "unknown-section", outcome };
    case "NoPage":
      return { reason: name.reason, outcome: "not-found" };
  }
}

/**
 * Builds the usage line of one tool call.
 *
 * @param call - The call: the tool, the server's commit, the client, what the tool found, the
 *   result and the duration.
 * @returns The line, with the query cut to {@link LOGGED_TEXT_LENGTH} code points and the client to
 *   its name and version.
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
        hrefs: outcome.hrefs.map(({ name, outcome: resolved }) => loggedHref(name, resolved)),
      };
    case "InvalidArguments":
      return { ...common, outcome: "invalid-arguments" };
  }
}
