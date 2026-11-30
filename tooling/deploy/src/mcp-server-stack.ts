/**
 * The Fuse MCP server's stack. It holds one Container App per stage, which runs the server image
 * from `apps/mcp` (#1172).
 *
 * The server runs with `FUSE_PROTOCOLS=legacy`, which serves the 2026-07-28 protocol and the two
 * older ones. The older protocols keep each session in the process, so the app runs as exactly one
 * replica (`apps/mcp/src/server.ts`). The image listens on 8080 and answers `GET /healthz` once its
 * catalog has loaded, and every probe asks that route, so a revision Azure reports healthy is one
 * whose server answered. Nothing depends on the platform's default probes.
 *
 * Each stage names its own app. Only `test` exists so far; production still deploys through
 * `.github/scripts/docs-container-app.sh`.
 */

import * as Schema from "effect/Schema";

import { containerApp } from "@elmeragroup/infra/azure/container-app";
import type { ContainerAppProbe } from "@elmeragroup/infra/azure/container-app";
import type { ManagedEnvironment } from "@elmeragroup/infra/azure/managed-environment";
import { LogicalId, StackName, Stage } from "@elmeragroup/infra/core/resource";

import type { McpServerInputs } from "./inputs.ts";

/** The stack's name, which the app's ownership tags carry. */
export const STACK = Schema.decodeSync(StackName)("fuse-mcp");

/** The app's logical id in the stack. */
const SERVER_ID = Schema.decodeSync(LogicalId)("McpServer");

/** The port the server listens on (the root `Dockerfile`'s `mcp` target). */
const PORT = 8080;

/** What differs between stages. */
type StageSettings = {
  /** The Container App's name. */
  readonly appName: string;
};

/** The stages the stack deploys to. */
const STAGES = {
  test: { appName: "t-fuse-mcp-ca" },
} as const satisfies Record<string, StageSettings>;

/** A stage the stack deploys to. */
export type McpServerStage = keyof typeof STAGES;

/** The stages, for the CLI's usage text. */
export const MCP_SERVER_STAGES: ReadonlyArray<McpServerStage> = Object.keys(STAGES).filter(
  (stage): stage is McpServerStage => Object.hasOwn(STAGES, stage)
);

/**
 * A stage as the reports and ownership tags carry it.
 *
 * @param stage - The stage.
 * @returns The parsed stage.
 */
export function stageOf(stage: McpServerStage): Stage {
  return Schema.decodeSync(Stage)(stage);
}

/** A probe that asks `GET /healthz` on the server's port. */
function healthz(
  type: ContainerAppProbe["type"],
  timing: Omit<ContainerAppProbe, "type" | "httpGet">
): ContainerAppProbe {
  return { type, httpGet: { path: "/healthz", port: PORT, scheme: "HTTP" }, ...timing };
}

/**
 * The server's Container App for a stage.
 *
 * @param stage - The stage.
 * @param inputs - The image and the stage's Azure resources.
 * @param environment - The Container Apps environment the app runs in.
 * @returns The resource, for `plan` and `deploy`.
 */
export function mcpServer(stage: McpServerStage, inputs: McpServerInputs, environment: ManagedEnvironment) {
  return containerApp(
    { stack: STACK, stage: stageOf(stage), id: SERVER_ID },
    {
      resourceGroup: inputs.resourceGroup,
      name: STAGES[stage].appName,
      location: environment.location,
      environmentId: environment.id,
      identity: { type: "UserAssigned", userAssignedIdentities: [inputs.managedIdentityId] },
      configuration: {
        ingress: { external: true, targetPort: PORT },
        registries: [{ server: `${inputs.registry}.azurecr.io`, identity: inputs.managedIdentityId }],
        // The identity only pulls the image, so the running server cannot request its tokens.
        identitySettings: [{ identity: inputs.managedIdentityId, lifecycle: "None" }],
      },
      template: {
        containers: [
          {
            name: "mcp",
            image: inputs.image,
            env: [{ name: "FUSE_PROTOCOLS", value: "legacy" }],
            // 0.5 vCPU and 1 GiB, the size the Azure CLI's recorded apps carry; Consumption starts at
            // 0.25 vCPU and 0.5 GiB. Stated so the deploy owns it rather than meeting a default.
            resources: { cpu: 0.5, memory: "1Gi" },
            probes: [
              // The catalog loads before /healthz answers. Allow it 5 + 10 x 10 seconds.
              healthz("Startup", {
                initialDelaySeconds: 5,
                periodSeconds: 10,
                timeoutSeconds: 5,
                failureThreshold: 10,
              }),
              healthz("Readiness", {
                initialDelaySeconds: 5,
                periodSeconds: 10,
                timeoutSeconds: 5,
                failureThreshold: 3,
              }),
              healthz("Liveness", {
                initialDelaySeconds: 5,
                periodSeconds: 30,
                timeoutSeconds: 5,
                failureThreshold: 3,
              }),
            ],
          },
        ],
        scale: { minReplicas: 1, maxReplicas: 1 },
      },
    }
  );
}
