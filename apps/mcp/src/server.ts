/**
 * The composed server, which serves the MCP endpoint at `/mcp` with the transport limits in
 * `transport.ts`, and `GET /healthz`. The protocol setting (`config.ts`) picks what the endpoint
 * speaks when the server starts.
 *
 * - `current`, the default, speaks 2026-07-28 alone. It holds no session, so any replica answers
 *   any request. A client on an older protocol gets an answer that names the legacy app.
 * - `legacy` also speaks 2025-11-25 and 2025-06-18, for the clients that stop there. Those keep a
 *   session in the process, so the legacy app runs as one replica. Effect's own session map holds
 *   them and bounds itself through the `sessions` option of `McpServer.layerHttp`, which the
 *   repository's patch of `effect` adds (`pnpm-workspace.yaml` says why, and how to redo it on an
 *   `effect` bump). A session idle past the limit is dropped, and so is the least recently used
 *   one when a new session meets the maximum. Either ends the session as a DELETE does: Effect
 *   interrupts its requests in flight, its client's next request gets 404, and the client then
 *   initializes again. Effect 4.2's own `maxSessions` spares a session with a request in flight
 *   and has no idle limit, so the patch stays until the stateful HTTP runtime takes both upstream.
 *
 * Under `legacy` the endpoint still speaks 2026-07-28, and such a request opens no session. Codex
 * drops a server that answers it with an error and tells its user nothing, so refusing 2026-07-28
 * there would break every Codex user on the legacy URL the day Codex changes its default. The
 * older protocols read the skills as ordinary resources, so the legacy app serves them too, and
 * the instructions name their `skill://` URIs for clients that do not load skills.
 *
 * The server turns off 2026-07-28's `subscriptions/listen`, because the tools and skills never
 * change while the process runs. Effect still advertises the older protocols' `listChanged` flags,
 * and no list ever changes. `allowedOrigins` stays unset, so a request with an `Origin` header,
 * which a browser page sends, gets 403.
 */

import * as NodeHttpServer from "@effect/platform-node/NodeHttpServer";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as McpProtocol from "effect/ai/McpProtocol";
import * as McpServer from "effect/ai/McpServer";
import * as Effect from "effect/Effect";
import * as HttpMiddleware from "effect/http/HttpMiddleware";
import * as HttpRouter from "effect/http/HttpRouter";
import * as HttpServer from "effect/http/HttpServer";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import * as Layer from "effect/Layer";
import { createServer } from "node:http";

import { Catalog } from "./catalog.ts";
import { Protocols, ServerConfig } from "./config.ts";
import { instructions } from "./instructions.ts";
import { loadSkills, skillsLayer } from "./skills.ts";
import { ToolsLive } from "./tools.ts";
import { currentTransport, legacyTransport } from "./transport.ts";

/** The path of the MCP endpoint. */
const MCP_PATH: HttpRouter.PathInput = "/mcp";

/** `GET /healthz` answers the commit the server was built from, once the catalog has decoded and the skills have registered. */
const HealthLive = Layer.unwrap(
  Effect.gen(function* () {
    const { commit } = yield* ServerConfig;
    return HttpRouter.add("GET", "/healthz", HttpServerResponse.text(commit));
  })
);

/**
 * The MCP endpoint, with the tools over the catalog and the skills from the skills directory, and
 * the transport limits of its protocol setting.
 */
const McpLive = Layer.unwrap(
  Effect.gen(function* () {
    const { commit, docsOrigin } = yield* ServerConfig;
    const protocols = yield* Protocols;
    const skills = yield* loadSkills;
    const common = {
      name: "fuse",
      version: commit,
      instructions: instructions(
        skills.map((skill) => skill.uri),
        docsOrigin
      ),
      websiteUrl: docsOrigin.origin,
      path: MCP_PATH,
      allowSubscriptions: false,
      registrations: Layer.mergeAll(ToolsLive, skillsLayer(skills)),
    };
    if (protocols._tag === "Current") {
      return McpServer.layerHttp({ ...common, protocols: [McpProtocol.v2026_07_28] }).pipe(
        Layer.provide(currentTransport(protocols.legacyEndpoint).layer)
      );
    }
    return McpServer.layerHttp({
      ...common,
      // 2025-11-25 comes before 2025-06-18, because Effect answers an `initialize` that offers
      // neither with the first protocol that keeps a session.
      protocols: [McpProtocol.v2026_07_28, McpProtocol.v2025_11_25, McpProtocol.v2025_06_18],
      allowSessionTermination: true,
      // The option the repository's patch of `effect` adds. Type-checking fails without the patch.
      sessions: { idleTimeToLive: protocols.sessions.idle, capacity: protocols.sessions.max },
    }).pipe(Layer.provide(legacyTransport(protocols.handshakes).layer));
  })
);

/**
 * Every route of the server. It needs an `HttpRouter`, which `HttpRouter.toHttpEffect` or
 * `HttpRouter.toWebHandler` provides, the settings, and a file system to read the catalog and
 * the skills from.
 */
export const RoutesLive = Layer.mergeAll(McpLive, HealthLive).pipe(Layer.provide(Catalog.layer));

/**
 * The server on Node, listening on `PORT`, with its settings from the environment.
 *
 * It builds the routes before the server layer, because `NodeHttpServer.layer` listens as it is
 * built and attaches its `request` listener only when something serves on it. Under
 * `HttpRouter.serve(RoutesLive)` the routes, which decode the catalog and load the skills, built
 * in between, and a request accepted then found no listener and never got an answer (#1186).
 * With the routes first, a catalog or skill that does not load also stops startup before the port
 * opens.
 */
export const ServerLive = Layer.unwrap(
  Effect.gen(function* () {
    const { port } = yield* ServerConfig;
    const app = yield* HttpRouter.toHttpEffect(RoutesLive);
    return HttpServer.serve(app, HttpMiddleware.logger).pipe(
      HttpServer.withLogAddress,
      Layer.provide(NodeHttpServer.layer(createServer, { port }))
    );
  })
).pipe(Layer.provide([ServerConfig.layer, Protocols.layer, NodeServices.layer]));
