import * as NodeHttpServer from "@effect/platform-node/NodeHttpServer";
import { assert, describe, it } from "@effect/vitest";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as HttpServer from "effect/http/HttpServer";
import * as Layer from "effect/Layer";
import { createServer } from "node:http";
import { join } from "node:path";

import { ServerLive } from "../src/server.ts";
import { writeFixtures } from "./fixtures.ts";

// Unit under test: the server as `main.ts` launches it. Oracle: the startup contract in main.ts's
// header, that a catalog which does not load stops the server before it listens. The test holds
// the port itself, so a server that listened first would fail on the taken port before it
// reached the catalog.

describe("ServerLive", () => {
  it.effect("fails on a catalog that does not read before it takes the port", () =>
    Effect.gen(function* () {
      const holder = yield* Layer.build(NodeHttpServer.layerServer(createServer, { port: 0 }));
      const { address } = Context.get(holder, HttpServer.HttpServer);
      if (address._tag === "UnixPathAddress") return yield* Effect.die("The holder listens on a TCP port.");
      const { skillsDirectory } = writeFixtures([]);
      const env = {
        PORT: String(address.port),
        FUSE_CATALOG_FILE: join(skillsDirectory, "missing.json"),
        FUSE_SKILLS_DIR: skillsDirectory,
      };
      const error = yield* Layer.build(ServerLive).pipe(
        Effect.provide(ConfigProvider.layer(ConfigProvider.fromEnvRecord(env))),
        Effect.scoped,
        Effect.flip
      );
      assert.strictEqual(error._tag, "CatalogUnreadable");
    }).pipe(Effect.scoped)
  );
});
