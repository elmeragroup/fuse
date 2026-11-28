/**
 * Starts the Fuse MCP server. It reads its settings from the environment (`config.ts`), and a
 * catalog or skill that does not load stops it with a nonzero exit before it listens. Every log
 * entry, the usage lines of `usage-log.ts` among them, goes to stdout as one JSON object per line.
 *
 * Usage: node dist/main.mjs, beside catalog.json and skills/, or set FUSE_CATALOG_FILE and
 * FUSE_SKILLS_DIR.
 */

import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Logger from "effect/Logger";

import { ServerLive } from "./server.ts";

NodeRuntime.runMain(Layer.launch(ServerLive).pipe(Effect.provide(Logger.layer([Logger.consoleJson]))));
