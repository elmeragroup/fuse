import * as NodeHttpServer from "@effect/platform-node/NodeHttpServer";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as HttpRouter from "effect/http/HttpRouter";
import * as HttpServer from "effect/http/HttpServer";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { connect } from "node:net";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import { Protocols, ServerConfig } from "../src/config.ts";
import { JsonLogger } from "../src/json-logger.ts";
import { RoutesLive } from "../src/server.ts";
import { writeFixtures } from "./fixtures.ts";
import type { FixtureFiles } from "./fixtures.ts";

// Unit under test: the composed HTTP routes, through raw JSON-RPC on the web handler. Oracles: the
// fixture skill folders and their bytes, #1189's retirement of every skill for the shipped skills
// folder, the MCP Skills extension (a manifest digest is the SHA-256 of the bytes `resources/read`
// serves), the transport limits of the server plan (a POST over 64 KiB is rejected, and tool
// calls past the burst get 429), and RFC 9110 §10.1.1 (a server that answers a request with a
// final status need not send 100 Continue, and the client then sends no body), and the usage line's
// fields as usage-log.ts's module header lists them.

/** Settings for a server over the fixture files, with its own token bucket, under the current setting. */
function configFor(files: FixtureFiles, burst: number, usageLog = false) {
  const settings = Layer.succeed(
    ServerConfig,
    ServerConfig.of({
      port: 0,
      catalogFile: files.catalogFile,
      skillsDirectory: files.skillsDirectory,
      commit: "abc123",
      docsOrigin: new URL("https://fuse.elmeragroup.no"),
      usageLog,
      // Refills one token in about 30 years, so a run never sees one return.
      toolCalls: { refillPerSecond: 1e-9, burst },
    })
  );
  return Layer.merge(settings, Layer.succeed(Protocols, { _tag: "Current", legacyEndpoint: undefined }));
}

/**
 * A web handler over the routes, with its own settings and so its own token bucket. With a
 * `printed` list, the usage log is on, the server logs through the JSON logger `main.ts` runs
 * with, and each line that logger prints lands in the list. Every request then runs inside a log
 * annotation and a log span, as a middleware that annotates requests would add.
 */
function serve(files: FixtureFiles, burst: number, printed?: unknown[]) {
  const routes = RoutesLive.pipe(
    Layer.provide(configFor(files, burst, printed !== undefined)),
    Layer.provide(NodeServices.layer)
  );
  const app =
    printed === undefined
      ? HttpRouter.toWebHandler(routes, { disableLogger: true })
      : HttpRouter.toWebHandler(
          routes.pipe(
            Layer.provide(JsonLogger),
            Layer.provide(
              Layer.succeed(Console.Console, {
                ...globalThis.console,
                log: (...lines: readonly unknown[]) => printed.push(...lines),
              })
            )
          ),
          {
            disableLogger: true,
            middleware: (request) =>
              request.pipe(
                Effect.annotateLogs("caller.header", "synthetic"),
                Effect.withLogSpan("caller.span")
              ),
          }
        );
  afterAll(app.dispose);
  return app.handler;
}

/** The headers every 2026-07-28 POST carries. */
function postHeaders(method: string) {
  return {
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
    "mcp-protocol-version": "2026-07-28",
    "mcp-method": method,
  };
}

let nextId = 1;

/** A 2026-07-28 request, with its routing headers and its client metadata. */
function rpc(method: string, params: Schema.JsonObject = {}, name?: string): Request {
  const meta = {
    "io.modelcontextprotocol/protocolVersion": "2026-07-28",
    "io.modelcontextprotocol/clientCapabilities": {},
    "io.modelcontextprotocol/clientInfo": { name: "test", version: "1" },
  };
  const headers = new Headers(postHeaders(method));
  if (name !== undefined) headers.set("mcp-name", name);
  return new Request("http://localhost/mcp", {
    method: "POST",
    headers,
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: nextId++,
      method,
      params: Object.fromEntries([...Object.entries(params), ["_meta", meta]]),
    }),
  });
}

/**
 * The JSON-RPC result of a response, decoded with `schema`. A non-200 status, a JSON-RPC error or
 * a result of another shape fails the test.
 */
async function resultOf<A, I>(response: Response, schema: Schema.Codec<A, I>): Promise<A> {
  expect(response.status).toBe(200);
  return Schema.decodeUnknownSync(Schema.Struct({ result: schema }))(await response.json()).result;
}

const Instructions = Schema.Struct({ instructions: Schema.String });

describe("with skills", () => {
  const files = writeFixtures(["fuse-setup", "fuse-theming"]);
  const handler = serve(files, 2);

  it("lists one skill per folder, by folder name", async () => {
    const Listed = Schema.Struct({ uri: Schema.String, frontmatter: Schema.Struct({ name: Schema.String }) });
    const { skills } = await resultOf(
      await handler(rpc("skills/list")),
      Schema.Struct({ skills: Schema.Array(Listed) })
    );
    expect(skills.map(({ uri, frontmatter }) => ({ name: frontmatter.name, uri }))).toEqual([
      { name: "fuse-setup", uri: "skill://fuse-setup/SKILL.md" },
      { name: "fuse-theming", uri: "skill://fuse-theming/SKILL.md" },
    ]);
  });

  it("serves each skill file with the bytes its manifest digest covers", async () => {
    const Manifest = Schema.Struct({
      resources: Schema.Array(Schema.Struct({ uri: Schema.String, digest: Schema.String, size: Schema.Int })),
    });
    const { skill } = await resultOf(
      await handler(rpc("skills/get", { uri: "skill://fuse-setup/SKILL.md" })),
      Schema.Struct({ skill: Manifest })
    );
    expect(skill.resources.map(({ uri }) => uri).sort()).toEqual([
      "skill://fuse-setup/SKILL.md",
      "skill://fuse-setup/references/notes.md",
    ]);
    for (const { uri, digest, size } of skill.resources) {
      const onDisk = readFileSync(join(files.skillsDirectory, uri.slice("skill://".length)));
      const { contents } = await resultOf(
        await handler(rpc("resources/read", { uri }, uri)),
        Schema.Struct({ contents: Schema.Tuple([Schema.Struct({ text: Schema.String })]) })
      );
      const served = Buffer.from(contents[0].text, "utf8");
      expect(served.equals(onDisk)).toBe(true);
      expect(size).toBe(onDisk.length);
      expect(digest).toBe(`sha256:${createHash("sha256").update(served).digest("hex")}`);
    }
  });

  it("names the skill URIs in the instructions", async () => {
    const { instructions } = await resultOf(await handler(rpc("server/discover")), Instructions);
    expect(instructions).toContain("- skill://fuse-setup/SKILL.md\n- skill://fuse-theming/SKILL.md");
  });

  it("rejects a POST over 64 KiB, with or without its length", async () => {
    const body = JSON.stringify({
      jsonrpc: "2.0",
      id: 0,
      method: "tools/list",
      params: { pad: "x".repeat(65_536) },
    });
    const sized = await handler(
      new Request("http://localhost/mcp", {
        method: "POST",
        headers: { ...postHeaders("tools/list"), "content-length": String(Buffer.byteLength(body)) },
        body,
      })
    );
    const streamed = await handler(
      new Request("http://localhost/mcp", {
        method: "POST",
        headers: postHeaders("tools/list"),
        body: new Blob([body]).stream(),
        duplex: "half",
      } satisfies RequestInit & { readonly duplex: "half" })
    );
    expect([sized.status, streamed.status]).toEqual([413, 413]);
  });

  it("answers tool calls past the burst with 429, and other requests still", async () => {
    const search = () =>
      rpc("tools/call", { name: "search_docs", arguments: { query: "button" } }, "search_docs");
    const statuses = [];
    for (let call = 0; call < 3; call++) statuses.push((await handler(search())).status);
    expect(statuses).toEqual([200, 200, 429]);
    expect((await handler(rpc("tools/list"))).status).toBe(200);
  });

  it("answers /healthz with the commit", async () => {
    const response = await handler(new Request("http://localhost/healthz"));
    expect([response.status, await response.text()]).toEqual([200, "abc123"]);
  });
});

describe("with the shipped skills folder", () => {
  // Oracle: #1189, which retired every shipped skill and admits a new one only by the skill evals.
  // A folder added to skills/ ships to every client as a skill, and the git placeholder must not.
  const fixtures = writeFixtures([]);
  const handler = serve({ ...fixtures, skillsDirectory: join(import.meta.dirname, "..", "skills") }, 2);

  it("ships no skill: no Skills extension, no skill resource, and no skill in the instructions", async () => {
    const discovered = await resultOf(
      await handler(rpc("server/discover")),
      Schema.Struct({
        instructions: Schema.String,
        capabilities: Schema.Struct({
          extensions: Schema.optional(Schema.Record(Schema.String, Schema.Unknown)),
        }),
      })
    );
    expect(Object.keys(discovered.capabilities.extensions ?? {})).not.toContain(
      "io.modelcontextprotocol/skills"
    );
    expect(discovered.instructions).not.toContain("skill://");
    const { resources } = await resultOf(
      await handler(rpc("resources/list")),
      Schema.Struct({ resources: Schema.Array(Schema.Struct({ uri: Schema.String })) })
    );
    expect(resources).toEqual([]);
  });
});

describe("without skills", () => {
  const handler = serve(writeFixtures([]), 2);

  it("starts, lists its tools, and names no skill in its instructions", async () => {
    const { tools } = await resultOf(
      await handler(rpc("tools/list")),
      Schema.Struct({ tools: Schema.Array(Schema.Struct({ name: Schema.String })) })
    );
    expect(tools.map(({ name }) => name)).toEqual(["search_docs", "read_doc"]);
    const { instructions } = await resultOf(await handler(rpc("server/discover")), Instructions);
    expect(instructions).not.toContain("skill://");
  });
});

describe("with the usage log on", () => {
  const printed: unknown[] = [];
  const handler = serve(writeFixtures([]), 2, printed);

  it("prints one JSON line for a tool call, with the documented fields alone", async () => {
    const hrefs = [
      "https://demo:synthetic-password@fuse.elmeragroup.no/components/button?access_token=t#usage",
      "/quick-start",
      "https://project.example.test/private",
    ];
    const { content } = await resultOf(
      await handler(rpc("tools/call", { name: "read_doc", arguments: { hrefs } }, "read_doc")),
      Schema.Struct({ content: Schema.Array(Schema.Struct({ text: Schema.String })) })
    );
    expect(printed).toHaveLength(1);
    const [printedLine] = Schema.decodeUnknownSync(Schema.Tuple([Schema.String]))(printed);
    // The timestamp, the fiber and the duration vary from run to run, so the test reads them back
    // with their documented types and compares the rest.
    const entry = Schema.decodeSync(
      Schema.fromJsonString(
        Schema.Struct({
          timestamp: Schema.String,
          fiberId: Schema.String,
          message: Schema.Struct({ durationMs: Schema.Finite }),
        })
      )
    )(printedLine);
    expect(JSON.parse(printedLine)).toEqual({
      message: {
        event: "tool_call",
        tool: "read_doc",
        commit: "abc123",
        client: { name: "test", version: "1" },
        characters: content.reduce((sum, { text }) => sum + text.length, 0),
        durationMs: entry.message.durationMs,
        outcome: "answered",
        hrefs: [
          { path: "/components/button", section: "usage", outcome: "resolved" },
          { path: "/quick-start", outcome: "no-markdown" },
          { reason: "other-origin", outcome: "not-found" },
        ],
      },
      level: "INFO",
      timestamp: entry.timestamp,
      annotations: {},
      spans: {},
      fiberId: entry.fiberId,
    });
  });
});

describe("on the Node listener", () => {
  /** Sends raw request bytes and returns the first header block the server answers with. */
  function firstResponse(port: number, request: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const socket = connect(port, "127.0.0.1", () => socket.write(request));
      let received = "";
      socket.on("data", (chunk) => {
        received += chunk.toString("latin1");
        const end = received.indexOf("\r\n\r\n");
        if (end === -1) return;
        socket.destroy();
        resolve(received.slice(0, end));
      });
      socket.on("error", reject);
    });
  }

  it("refuses a declared length over 64 KiB with 413 and never asks for the body", async () => {
    const received = await Effect.runPromise(
      Effect.gen(function* () {
        const { address } = yield* HttpServer.HttpServer;
        if (address._tag === "UnixPathAddress") return yield* Effect.die("The server listens on a TCP port.");
        const headers = Object.entries({ ...postHeaders("tools/list"), "content-length": String(65_537) })
          .map(([name, value]) => `${name}: ${value}\r\n`)
          .join("");
        return yield* Effect.promise(() =>
          firstResponse(
            address.port,
            `POST /mcp HTTP/1.1\r\nhost: localhost\r\nexpect: 100-continue\r\n${headers}\r\n`
          )
        );
      }).pipe(
        Effect.provide(
          HttpRouter.serve(RoutesLive, { disableLogger: true }).pipe(
            Layer.provideMerge(NodeHttpServer.layer(createServer, { port: 0 })),
            Layer.provide(configFor(writeFixtures([]), 2))
          )
        )
      )
    );
    // A 100 Continue would come first, and the client would then send the body.
    expect(received.split("\r\n", 1)[0]).toBe("HTTP/1.1 413 Payload Too Large");
  });
});
