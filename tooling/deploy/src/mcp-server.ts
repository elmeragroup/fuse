/**
 * Plans or deploys the Fuse MCP server's Container App for one stage (`command.ts`).
 *
 * Usage: IMAGE=<image> RESOURCE_GROUP=<group> ENVIRONMENT=<name or id> REGISTRY=<acr name>
 *   MANAGED_IDENTITY_ID=<identity id> AZURE_SUBSCRIPTION_ID=<id> AZURE_BEARER_TOKEN=<token>
 *   node tooling/deploy/src/mcp-server.ts <plan|deploy> --stage test [--adopt]
 */

import { NodeHttpClient, NodeRuntime, NodeServices } from "@effect/platform-node";
import * as Effect from "effect/Effect";

import { run } from "./command.ts";

run(process.argv.slice(2)).pipe(
  Effect.provide([NodeServices.layer, NodeHttpClient.layerUndici]),
  NodeRuntime.runMain({ disableErrorReporting: true })
);
