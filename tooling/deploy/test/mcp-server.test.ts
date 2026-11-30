import { assert, describe, it } from "@effect/vitest";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Fiber from "effect/Fiber";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as TestClock from "effect/testing/TestClock";
import * as TestConsole from "effect/testing/TestConsole";

import { run } from "../src/command.ts";
import { fakeArmLayer, makeFakeArm } from "./fake-arm.ts";
import type { FakeArm, HeldApp } from "./fake-arm.ts";

// Unit under test: the MCP server stack's command line (`src/command.ts`), run in process with its
// real ARM client, against an in-memory ARM (`fake-arm.ts`) on the test clock. Oracles: the requests
// the fake received and when, the state it ends in, and literal expected output. The fake's shapes
// follow the Azure CLI's recorded containerapp responses (see its header).

const SUBSCRIPTION = "2fa9c0b0-247b-4c4f-a617-6afc45de786b";
/** Underscores, as a token may hold, which Markdown escaping would rewrite. */
const TOKEN = `eyJ0eXAi_fake_arm_token_${"Zm9yIHRlc3Rz".repeat(20)}_end`;
const RESOURCE_GROUP = "t-fuse-cae";
const APP = "t-fuse-mcp-ca";
const IDENTITY = `/subscriptions/${SUBSCRIPTION}/resourcegroups/${RESOURCE_GROUP}/providers/Microsoft.ManagedIdentity/userAssignedIdentities/t-fuse-cae-01-uami`;
const ENVIRONMENT_ID = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.App/managedEnvironments/t-fuse-cae-01`;
const IMAGE_A = `tfusecr.azurecr.io/fuse-mcp:${"a".repeat(40)}`;
const IMAGE_B = `tfusecr.azurecr.io/fuse-mcp:${"b".repeat(40)}`;
const SUMMARY_PATH = "/summary.md";
const DEPLOY = ["deploy", "--stage", "test"];
const PLAN = ["plan", "--stage", "test"];
const FOREIGN_REFUSAL =
  "::error::Azure.ContainerApp t-fuse-mcp-ca already exists and this stack does not manage it, because it carries no ownership tags. The deploy changed nothing. Run deploy with --adopt to take it over.";

/** The CI job's environment for a deploy of `image`. */
function jobEnv(image: string) {
  return {
    IMAGE: image,
    RESOURCE_GROUP,
    ENVIRONMENT: "t-fuse-cae-01",
    REGISTRY: "tfusecr",
    MANAGED_IDENTITY_ID: IDENTITY,
    AZURE_SUBSCRIPTION_ID: SUBSCRIPTION,
    AZURE_BEARER_TOKEN: TOKEN,
    GITHUB_STEP_SUMMARY: SUMMARY_PATH,
  };
}

/** A fresh ARM holding the test environment and no app. */
function emptyAzure(): FakeArm {
  return makeFakeArm({
    subscriptionId: SUBSCRIPTION,
    token: TOKEN,
    environments: [{ resourceGroup: RESOURCE_GROUP, name: "t-fuse-cae-01", location: "West Europe" }],
  });
}

/** One finished run of the command line. */
type CliRun = {
  readonly succeeded: boolean;
  readonly stdout: string;
  readonly stderr: string;
  readonly summary: string;
};

/** The command line running against `arm`, not yet finished. */
const startCli = (
  arm: FakeArm,
  args: ReadonlyArray<string>,
  env: Record<string, string>,
  summary: string[]
) =>
  run(args).pipe(
    Effect.provide([
      fakeArmLayer(arm),
      ConfigProvider.layer(ConfigProvider.fromUnknown(env)),
      FileSystem.layerNoop({
        writeFileString: (path, data) =>
          Effect.sync(() => {
            if (path === SUMMARY_PATH) summary.push(data);
          }),
      }),
    ]),
    Effect.exit,
    Effect.forkChild
  );

/** Runs the command line to its end, an hour of test clock at most, and collects what it printed. */
const runCli = Effect.fnUntraced(function* (
  arm: FakeArm,
  args: ReadonlyArray<string>,
  env: Record<string, string>
) {
  const summary: string[] = [];
  const logBefore = (yield* TestConsole.logLines).length;
  const errorBefore = (yield* TestConsole.errorLines).length;
  const fiber = yield* startCli(arm, args, env, summary);
  yield* TestClock.adjust("1 hour");
  const exit = yield* Fiber.join(fiber);
  return {
    succeeded: Exit.isSuccess(exit),
    stdout: (yield* TestConsole.logLines).slice(logBefore).map(String).join("\n"),
    stderr: (yield* TestConsole.errorLines).slice(errorBefore).map(String).join("\n"),
    summary: summary.join(""),
  } satisfies CliRun;
});

/** Printed output without the progress lines the waits and retries log. */
function reportOf(stdout: string): string {
  return stdout
    .split("\n")
    .filter(
      (line) =>
        !line.startsWith("Waiting for ") &&
        !/(?:Retrying\.|Reading the app again|watches the app)/u.test(line)
    )
    .join("\n");
}

function heldApp(arm: FakeArm): HeldApp {
  return Option.getOrThrow(arm.app(RESOURCE_GROUP, APP));
}

function latestRevision(arm: FakeArm): string {
  return heldApp(arm).latestRevisionName ?? "";
}

/** A deploy of `IMAGE_A` that leaves the app created and serving. */
const deployed = Effect.fnUntraced(function* (arm: FakeArm) {
  const first = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
  assert.isTrue(first.succeeded, first.stderr);
});

/** An app no deploy created, without ownership tags, whose first container has `fields`. */
function foreignBody(fields: Record<string, ReadonlyArray<{ name: string; value: string }>> = {}) {
  return {
    location: "westeurope",
    tags: { owner: "someone else" },
    properties: {
      environmentId: ENVIRONMENT_ID,
      template: {
        containers: [{ name: "app", image: "mcr.microsoft.com/k8se/quickstart:latest", ...fields }],
      },
    },
  };
}

describe("mcp-server.ts deploy", () => {
  it.effect("creates the app with one PUT of everything the stack states", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      const result = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
      assert.isTrue(result.succeeded, result.stderr);
      const writes = arm.writes();
      assert.lengthOf(writes, 1);
      const healthz = (type: string, periodSeconds: number, failureThreshold: number) => ({
        type,
        httpGet: { path: "/healthz", port: 8080, scheme: "HTTP" },
        initialDelaySeconds: 5,
        periodSeconds,
        timeoutSeconds: 5,
        failureThreshold,
      });
      assert.deepStrictEqual(writes[0]?.body, {
        location: "West Europe",
        tags: { "infra:stack": "fuse-mcp", "infra:stage": "test", "infra:id": "McpServer" },
        identity: { type: "UserAssigned", userAssignedIdentities: { [IDENTITY]: {} } },
        properties: {
          environmentId: ENVIRONMENT_ID,
          configuration: {
            activeRevisionsMode: "Single",
            ingress: { external: true, targetPort: 8080 },
            registries: [{ server: "tfusecr.azurecr.io", identity: IDENTITY }],
            identitySettings: [{ identity: IDENTITY, lifecycle: "None" }],
          },
          template: {
            containers: [
              {
                name: "mcp",
                image: IMAGE_A,
                env: [{ name: "FUSE_PROTOCOLS", value: "legacy" }],
                resources: { cpu: 0.5, memory: "1Gi" },
                probes: [healthz("Startup", 10, 10), healthz("Readiness", 10, 3), healthz("Liveness", 30, 3)],
              },
            ],
            scale: { minReplicas: 1, maxReplicas: 1 },
          },
        },
      });
      assert.strictEqual(
        reportOf(result.stdout),
        [
          "Plan: Azure.ContainerApp t-fuse-mcp-ca (McpServer): create.",
          "Deployed: created.",
          "  App: t-fuse-mcp-ca",
          "  Provisioning: Succeeded",
          "  Latest revision: t-fuse-mcp-ca--0000001",
          `  Image: ${IMAGE_A}`,
          "  Replicas: 1 to 1",
          "  Probes: mcp: Startup GET :8080/healthz; mcp: Readiness GET :8080/healthz; mcp: Liveness GET :8080/healthz",
          "  Health: Healthy",
          "  Running state: Running",
        ].join("\n"),
        result.stdout
      );
      assert.include(result.summary, "**Result.** Deployed: created.");
    })
  );

  it.effect("updates the image with a PUT and waits for the new revision to serve", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      yield* deployed(arm);
      const result = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_B));
      assert.isTrue(result.succeeded, result.stderr);
      assert.include(
        result.stdout,
        [
          "Plan: Azure.ContainerApp t-fuse-mcp-ca (McpServer): update, 1 change.",
          `  properties.template.containers[0].image: "${IMAGE_A}" -> "${IMAGE_B}"`,
        ].join("\n")
      );
      assert.include(result.stdout, "  Latest revision: t-fuse-mcp-ca--0000003");
      assert.lengthOf(arm.writes(), 2);
      assert.strictEqual(heldApp(arm).latestReadyRevisionName, "t-fuse-mcp-ca--0000003");
    })
  );

  it.effect("writes nothing when the app matches, and still waits until its revision serves", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      yield* deployed(arm);
      const revision = latestRevision(arm);
      const before = arm.revisionReads(RESOURCE_GROUP, APP, revision);
      // The revision reads unhealthy for two more reads, then healthy, with nothing written.
      arm.setRevision(RESOURCE_GROUP, APP, revision, {
        healthState: "None",
        provisioningState: "Provisioning",
        readsUntilReady: 3,
      });
      const result = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
      assert.isTrue(result.succeeded, result.stderr);
      assert.include(result.stdout, "Plan: Azure.ContainerApp t-fuse-mcp-ca (McpServer): no change.");
      assert.include(result.stdout, "Deployed: unchanged, nothing was written.");
      assert.include(result.stdout, "  Health: Healthy");
      assert.isAtLeast(arm.revisionReads(RESOURCE_GROUP, APP, revision) - before, 3);
      assert.lengthOf(arm.writes(), 1);
    })
  );

  it.effect(
    "fails an unchanged app whose revision never serves, naming the field and the states it saw",
    () =>
      Effect.gen(function* () {
        const arm = emptyAzure();
        yield* deployed(arm);
        arm.setRevision(RESOURCE_GROUP, APP, latestRevision(arm), { healthState: "Unhealthy" });
        const result = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
        assert.isFalse(result.succeeded);
        assert.strictEqual(
          result.stderr,
          '::error::Gave up after 10m waiting for container app t-fuse-mcp-ca to serve. On the last poll, healthState was not Healthy (app provisioningState "Succeeded", latestRevisionName "t-fuse-mcp-ca--0000001", latestReadyRevisionName "t-fuse-mcp-ca--0000001"; revision "t-fuse-mcp-ca--0000001" provisioningState "Provisioned", healthState "Unhealthy", runningState "Running", active true).'
        );
        assert.lengthOf(arm.writes(), 1);
      })
  );

  it.effect("keeps a tag the stack does not state: no change for it, and an update's PUT carries it", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      yield* deployed(arm);
      // A tag Azure Policy might add, such as one inherited from the resource group.
      arm.editAppTags(RESOURCE_GROUP, APP, { costCenter: "fuse-4471" });
      const unchanged = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
      assert.isTrue(unchanged.succeeded, unchanged.stderr);
      assert.include(unchanged.stdout, "Plan: Azure.ContainerApp t-fuse-mcp-ca (McpServer): no change.");
      assert.lengthOf(arm.writes(), 1);

      const updated = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_B));
      assert.isTrue(updated.succeeded, updated.stderr);
      assert.include(updated.stdout, "update, 1 change.");
      const tags = Option.map(
        Schema.decodeUnknownOption(Schema.Struct({ tags: Schema.Record(Schema.String, Schema.String) }))(
          arm.writes()[1]?.body
        ),
        (body) => body.tags
      );
      assert.deepStrictEqual(Option.getOrUndefined(tags), {
        costCenter: "fuse-4471",
        "infra:stack": "fuse-mcp",
        "infra:stage": "test",
        "infra:id": "McpServer",
      });
    })
  );

  it.effect("plans without writing, on an empty Azure and against an app that differs", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      const empty = yield* runCli(arm, PLAN, jobEnv(IMAGE_A));
      assert.isTrue(empty.succeeded, empty.stderr);
      assert.strictEqual(
        reportOf(empty.stdout),
        "Plan: Azure.ContainerApp t-fuse-mcp-ca (McpServer): create."
      );
      assert.lengthOf(arm.writes(), 0);
      yield* deployed(arm);
      const differing = yield* runCli(arm, PLAN, jobEnv(IMAGE_B));
      assert.include(differing.stdout, "update, 1 change.");
      assert.lengthOf(arm.writes(), 1);
    })
  );

  it.effect("plans the removal of a probe header the stack does not state, and the PUT removes it", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      yield* deployed(arm);
      const written = heldApp(arm).container.probes;
      assert.isTrue(Array.isArray(written));
      arm.editAppContainer(RESOURCE_GROUP, APP, {
        probes: [
          {
            type: "Startup",
            httpGet: {
              path: "/healthz",
              port: 8080,
              scheme: "HTTP",
              httpHeaders: [{ name: "X-Probe", value: "probe-secret-4410" }],
            },
            initialDelaySeconds: 5,
            periodSeconds: 10,
            timeoutSeconds: 5,
            failureThreshold: 10,
          },
        ],
      });
      // An image-only change, while the live app holds a header and lacks two probes.
      const result = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_B));
      assert.isTrue(result.succeeded, result.stderr);
      assert.include(
        result.stdout,
        `  properties.template.containers[0].image: "${IMAGE_A}" -> "${IMAGE_B}"`
      );
      assert.include(
        result.stdout,
        "  properties.template.containers[0].probes.Startup.httpGet.httpHeaders: set -> absent"
      );
      assert.include(result.stdout, "  properties.template.containers[0].probes.Readiness: absent -> set");
      assert.notInclude(`${result.stdout}${result.stderr}${result.summary}`, "probe-secret-4410");
      assert.deepStrictEqual(heldApp(arm).container.probes, written);
    })
  );

  it.effect(
    "plans a removed environment variable and command, and the PUT clears them, printing no value",
    () =>
      Effect.gen(function* () {
        const arm = emptyAzure();
        yield* deployed(arm);
        arm.editAppContainer(RESOURCE_GROUP, APP, {
          command: ["sh"],
          env: [
            { name: "FUSE_PROTOCOLS", value: "legacy" },
            { name: "EXTRA", value: "extra-value-7731" },
          ],
        });
        const result = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
        assert.isTrue(result.succeeded, result.stderr);
        assert.include(result.stdout, '  properties.template.containers[0].command: ["sh"] -> absent');
        assert.include(
          result.stdout,
          '  properties.template.containers[0].env["EXTRA"]: set (value withheld) -> absent'
        );
        assert.deepStrictEqual(heldApp(arm).container.env, [{ name: "FUSE_PROTOCOLS", value: "legacy" }]);
        assert.isUndefined(heldApp(arm).container.command);
        assert.notInclude(`${result.stdout}${result.stderr}${result.summary}`, "extra-value-7731");
      })
  );

  it.effect("reads the app again between busy 409s before each PUT, and writes once it is free", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      arm.behaviour.writeAnswers.push(
        { status: 409, code: "ContainerAppOperationInProgress", message: "Busy." },
        { status: 409, code: "ContainerAppLockConflict", message: "Locked." }
      );
      const result = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
      assert.isTrue(result.succeeded, result.stderr);
      // Each PUT follows a read of the app, as the ownership check needs.
      const order = arm.received
        .filter((request) => request.method === "PUT" || request.path.endsWith(`/containerApps/${APP}`))
        .map((request) => request.method)
        .slice(0, 6);
      assert.deepStrictEqual(order, ["GET", "GET", "PUT", "GET", "PUT", "GET"]);
      assert.lengthOf(arm.writes(), 3);
    })
  );

  it.effect("does not overwrite a foreign app that appears while a PUT is refused as busy", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      arm.behaviour.writeAnswers.push({
        status: 409,
        code: "ContainerAppOperationInProgress",
        message: "Busy.",
      });
      arm.behaviour.beforeRequest = (request) => {
        if (request.method === "PUT") arm.seedApp(RESOURCE_GROUP, APP, foreignBody());
      };
      const result = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
      assert.strictEqual(result.stderr, FOREIGN_REFUSAL);
      assert.lengthOf(arm.writes(), 1);
    })
  );

  it.effect("reports a create whose PUT landed although its answer was lost, without writing again", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      arm.behaviour.lostAnswers = 1;
      const result = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
      assert.isTrue(result.succeeded, result.stderr);
      assert.include(result.stdout, "Deployed: created.");
      assert.lengthOf(arm.writes(), 1);
    })
  );

  it.effect("does not overwrite a foreign app that appears after a PUT answered 503", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      arm.behaviour.writeAnswers.push({ status: 503, code: "ServiceUnavailable", message: "Try again." });
      arm.behaviour.beforeRequest = (request) => {
        if (request.method === "PUT") arm.seedApp(RESOURCE_GROUP, APP, foreignBody());
      };
      const result = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
      assert.isFalse(result.succeeded);
      assert.strictEqual(result.stderr, FOREIGN_REFUSAL);
      assert.lengthOf(arm.writes(), 1);
      assert.deepStrictEqual(heldApp(arm).tags, { owner: "someone else" });
    })
  );

  it.effect("refuses a foreign app that appears between the plan and the write", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      let appReads = 0;
      arm.behaviour.beforeRequest = (request) => {
        if (request.method !== "GET" || !request.path.endsWith(`/containerApps/${APP}`)) return;
        appReads += 1;
        if (appReads === 2) arm.seedApp(RESOURCE_GROUP, APP, foreignBody());
      };
      const result = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
      assert.isFalse(result.succeeded);
      assert.include(result.stdout, "Plan: Azure.ContainerApp t-fuse-mcp-ca (McpServer): create.");
      assert.strictEqual(result.stderr, FOREIGN_REFUSAL);
      assert.lengthOf(arm.writes(), 0);
    })
  );

  it.effect("refuses a foreign app and replaces it whole with --adopt, printing no environment value", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      arm.seedApp(
        RESOURCE_GROUP,
        APP,
        foreignBody({ env: [{ name: "DATABASE_PASSWORD", value: "hunter2-secret-value" }] })
      );
      const refused = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
      assert.isFalse(refused.succeeded);
      assert.match(
        refused.stdout,
        /^Plan: Azure\.ContainerApp t-fuse-mcp-ca \(McpServer\): foreign, not managed by this stack \(it carries no ownership tags\)\./u
      );
      assert.include(
        refused.stdout,
        '  properties.template.containers[0].env["DATABASE_PASSWORD"]: set (value withheld) -> absent'
      );
      assert.strictEqual(refused.stderr, FOREIGN_REFUSAL);
      assert.lengthOf(arm.writes(), 0);

      const adopted = yield* runCli(arm, [...DEPLOY, "--adopt"], jobEnv(IMAGE_A));
      assert.isTrue(adopted.succeeded, adopted.stderr);
      for (const output of [refused, adopted]) {
        assert.notInclude(`${output.stdout}${output.stderr}${output.summary}`, "hunter2-secret-value");
      }
      // The foreign app's own tag stays; tags beyond the stated ones are not managed.
      assert.deepStrictEqual(heldApp(arm).tags, {
        owner: "someone else",
        "infra:stack": "fuse-mcp",
        "infra:stage": "test",
        "infra:id": "McpServer",
      });
    })
  );

  it.effect("fails a same-image deploy whose new revision fails while the old one stays ready", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      yield* deployed(arm);
      // An edit outside the deploy, which the deploy undoes with a PUT that rolls a revision.
      arm.editAppContainer(RESOURCE_GROUP, APP, { args: ["--verbose"] });
      arm.behaviour.revisionOutcome = "Failed";
      const result = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
      assert.isFalse(result.succeeded);
      assert.notInclude(result.stdout, "Deployed:");
      assert.include(
        result.stderr,
        "::error::Container app t-fuse-mcp-ca: revision t-fuse-mcp-ca--0000003 failed"
      );
      assert.strictEqual(heldApp(arm).latestReadyRevisionName, "t-fuse-mcp-ca--0000001");
    })
  );

  it.effect(
    "fails when provisioning ends Failed, and the next deploy of the same image repairs the app",
    () =>
      Effect.gen(function* () {
        const arm = emptyAzure();
        arm.behaviour.appOutcome = "Failed";
        const failed = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
        assert.isFalse(failed.succeeded);
        assert.strictEqual(
          failed.stderr,
          "::error::The write to container app t-fuse-mcp-ca ended Failed with ContainerAppProvisioningFailed."
        );

        arm.behaviour.appOutcome = "Succeeded";
        const repaired = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
        assert.isTrue(repaired.succeeded, repaired.stderr);
        assert.include(repaired.stdout, '  properties.provisioningState: "Failed" -> "Succeeded"');
        assert.lengthOf(arm.writes(), 2);
        assert.strictEqual(heldApp(arm).provisioningState, "Succeeded");
      })
  );

  it.effect("rolls a new revision of the same image when the latest one failed, until one serves", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      arm.behaviour.revisionOutcome = "Failed";
      const first = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
      assert.isFalse(first.succeeded);
      assert.include(first.stderr, "revision t-fuse-mcp-ca--0000001 failed");

      const second = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
      assert.isFalse(second.succeeded);
      assert.include(
        second.stdout,
        '  properties.latestRevisionName: "t-fuse-mcp-ca--0000001", which failed -> a new revision'
      );
      const repair = latestRevision(arm);
      assert.match(repair, /^t-fuse-mcp-ca--repair-[0-9a-z]+$/u);
      assert.include(second.stderr, `revision ${repair} failed`);

      arm.behaviour.revisionOutcome = "Ready";
      const third = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
      assert.isTrue(third.succeeded, third.stderr);
      assert.notStrictEqual(latestRevision(arm), repair);
      assert.include(third.stdout, `  Latest revision: ${latestRevision(arm)}`);
      assert.lengthOf(arm.writes(), 3);
    })
  );

  it.effect("repairs a ready revision whose running state turns Failed", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      yield* deployed(arm);
      const failed = latestRevision(arm);
      arm.setRevision(RESOURCE_GROUP, APP, failed, { runningState: "Failed", healthState: "Unhealthy" });
      const result = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
      assert.isTrue(result.succeeded, result.stderr);
      assert.include(
        result.stdout,
        `  properties.latestRevisionName: "${failed}", which failed -> a new revision`
      );
      assert.match(latestRevision(arm), /^t-fuse-mcp-ca--repair-[0-9a-z]+$/u);
      assert.include(result.stdout, `  Latest revision: ${latestRevision(arm)}`);
    })
  );

  it.effect("does not fall back to the old ready revision when the app omits latestRevisionName", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      yield* deployed(arm);
      // Only the old, ready revision is named once the field goes missing.
      arm.behaviour.omitLatestRevisionName = true;
      const result = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_B));
      assert.isFalse(result.succeeded);
      assert.include(
        result.stderr,
        'On the last poll, latestRevisionName was missing (app provisioningState "Succeeded", latestRevisionName missing, latestReadyRevisionName "t-fuse-mcp-ca--0000001")'
      );
    })
  );

  it.effect("waits for the new revision when the app still reads as before the write", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      yield* deployed(arm);
      // The operation status is unreadable, and the first reads after the PUT show the old, ready app.
      arm.behaviour.operationRefusal = 403;
      arm.behaviour.staleReadsAfterPut = 3;
      const result = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_B));
      assert.isTrue(result.succeeded, result.stderr);
      assert.include(result.stdout, "  Latest revision: t-fuse-mcp-ca--0000003");
      assert.include(result.stdout, `  Image: ${IMAGE_B}`);
    })
  );

  it.effect("fails at once when an accepted write asks to wait past the bound", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      arm.behaviour.putRetryAfter = "3600";
      const result = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
      assert.isFalse(result.succeeded);
      assert.strictEqual(
        result.stderr,
        "::error::The server asked to wait 1h, past the 10m bound, waiting for the write to container app t-fuse-mcp-ca to finish. On the last poll, no poll had run."
      );
    })
  );

  it.effect(
    "fails at the serving bound while a slow read that would make the revision ready is in flight",
    () =>
      Effect.gen(function* () {
        const arm = emptyAzure();
        // The revision is ready on its 59th read, about 9m40s into the wait; that read first answers
        // 429 with a minute's Retry-After, so it would finish past the 10-minute bound, within its own.
        arm.behaviour.readinessReads = 59;
        arm.behaviour.slowReadyRead = "60";
        const result = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
        assert.isFalse(result.succeeded);
        assert.include(
          result.stderr,
          "::error::Gave up after 10m waiting for container app t-fuse-mcp-ca to serve."
        );
        assert.notStrictEqual(heldApp(arm).latestReadyRevisionName, latestRevision(arm));
      })
  );

  it.effect("waits as long as Retry-After asks on a read and after an accepted write", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      arm.behaviour.throttles.push({ status: 429, retryAfter: "45" });
      arm.behaviour.putRetryAfter = "30";
      const result = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
      assert.isTrue(result.succeeded, result.stderr);
      const [throttled, retried] = arm.received;
      assert.deepStrictEqual([throttled?.at, retried?.at], [0, 45_000]);
      const put = arm.received.find((request) => request.method === "PUT");
      const poll = arm.received.find((request) => request.path.includes("/containerappOperationStatuses/"));
      assert.strictEqual((poll?.at ?? 0) - (put?.at ?? 0), 30_000);
    })
  );

  it.effect("completes through the app when the operation URL answers 403", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      arm.behaviour.operationRefusal = 403;
      const result = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
      assert.isTrue(result.succeeded, result.stderr);
      assert.include(result.stdout, "Deployed: created.");
    })
  );

  it.effect("fails with what the Azure-AsyncOperation reports, and refuses one on another origin", () =>
    Effect.gen(function* () {
      const failing = emptyAzure();
      failing.behaviour.operationStatus = "Failed";
      const failed = yield* runCli(failing, DEPLOY, jobEnv(IMAGE_A));
      assert.strictEqual(
        failed.stderr,
        "::error::The write to container app t-fuse-mcp-ca ended Failed with ContainerAppProvisioningFailed."
      );

      const elsewhere = emptyAzure();
      elsewhere.behaviour.operationOrigin = "https://operations.example.net";
      const refused = yield* runCli(elsewhere, DEPLOY, jobEnv(IMAGE_A));
      assert.strictEqual(
        refused.stderr,
        "::error::PUT containerApps/t-fuse-mcp-ca named an operation URL outside the ARM endpoint's origin, so the deploy did not follow it."
      );
      assert.isFalse(
        elsewhere.received.some((request) => request.origin === "https://operations.example.net")
      );
    })
  );

  it.effect("waits for an operation in flight on an unchanged app, and reports how it ended", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      yield* deployed(arm);
      arm.behaviour.provisioningReads = 4;
      arm.startOperation(RESOURCE_GROUP, APP);
      arm.behaviour.appOutcome = "Failed";
      const result = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
      assert.isFalse(result.succeeded);
      assert.include(result.stdout, "no change.");
      assert.strictEqual(result.stderr, "::error::Container app t-fuse-mcp-ca provisioning ended Failed.");
      assert.lengthOf(arm.writes(), 1);
    })
  );

  it.effect(
    "finishes a deploy whose run was cut off while the app was provisioning, without writing again",
    () =>
      Effect.gen(function* () {
        const arm = emptyAzure();
        arm.behaviour.holdProvisioning = true;
        const cutOff = yield* startCli(arm, DEPLOY, jobEnv(IMAGE_A), []);
        yield* TestClock.adjust("2 minutes");
        yield* Fiber.interrupt(cutOff);
        assert.lengthOf(arm.writes(), 1);
        arm.behaviour.holdProvisioning = false;
        const rerun = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
        assert.isTrue(rerun.succeeded, rerun.stderr);
        assert.include(rerun.stdout, "Deployed: unchanged, nothing was written.");
        assert.lengthOf(arm.writes(), 1);
      })
  );

  it.effect("gives up on a read that keeps answering 503 at its bound", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      arm.behaviour.throttles.push(
        ...Array.from({ length: 100 }, () => ({ status: 503, retryAfter: undefined }))
      );
      const result = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
      assert.strictEqual(
        result.stderr,
        "::error::GET managedEnvironments/t-fuse-cae-01 gave up after 5m; the last attempt answered 503 InternalServerError."
      );
    })
  );

  it.effect(
    "prints ARM's message text only with --arm-messages, and never the token or its escaped form",
    () =>
      Effect.gen(function* () {
        const refusing = () => {
          const arm = emptyAzure();
          arm.behaviour.writeAnswers.push({
            status: 400,
            code: "InvalidParameter",
            message: `Env DATABASE_PASSWORD=hunter2-secret-value is invalid for Bearer ${TOKEN}. ${"More detail. ".repeat(60)}`,
          });
          return arm;
        };
        const quiet = yield* runCli(refusing(), DEPLOY, jobEnv(IMAGE_A));
        assert.strictEqual(
          quiet.stderr,
          "::error::PUT containerApps/t-fuse-mcp-ca answered 400 InvalidParameter."
        );
        assert.include(
          quiet.summary,
          "**Failed.** PUT containerApps/t-fuse-mcp-ca answered 400 InvalidParameter."
        );

        const verbose = yield* runCli(refusing(), [...DEPLOY, "--arm-messages"], jobEnv(IMAGE_A));
        assert.match(
          verbose.stderr,
          /^::error::PUT containerApps\/t-fuse-mcp-ca answered 400 InvalidParameter\. ARM said: Env DATABASE_PASSWORD=hunter2-secret-value is invalid for Bearer \[token\]\./u
        );
        assert.isBelow(verbose.stderr.length, 500);
        assert.include(verbose.summary, "Bearer \\[token\\]");

        const success = yield* runCli(emptyAzure(), DEPLOY, jobEnv(IMAGE_A));
        for (const output of [quiet, verbose, success]) {
          const all = `${output.stdout}${output.stderr}${output.summary}`;
          assert.notInclude(all, TOKEN);
          assert.notInclude(all, TOKEN.replaceAll("_", "\\_"));
        }
        assert.notInclude(`${quiet.stdout}${quiet.stderr}${quiet.summary}`, "hunter2-secret-value");
      })
  );

  it.effect("names a missing variable and reads nothing from Azure", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      const { IMAGE: _image, ...withoutImage } = jobEnv(IMAGE_A);
      const result = yield* runCli(arm, DEPLOY, withoutImage);
      assert.strictEqual(result.stderr, "::error::The IMAGE variable is missing.");
      assert.lengthOf(arm.received, 0);
    })
  );

  it.effect("names an ENVIRONMENT resource id of another type, in any casing", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      const accepted = yield* runCli(arm, PLAN, {
        ...jobEnv(IMAGE_A),
        ENVIRONMENT: `/SUBSCRIPTIONS/${SUBSCRIPTION}/resourcegroups/${RESOURCE_GROUP}/providers/microsoft.app/managedenvironments/t-fuse-cae-01`,
      });
      assert.isTrue(accepted.succeeded, accepted.stderr);
      const refused = yield* runCli(arm, PLAN, {
        ...jobEnv(IMAGE_A),
        ENVIRONMENT: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.App/containerApps/t-fuse-cae-01`,
      });
      assert.strictEqual(
        refused.stderr,
        "::error::The ENVIRONMENT variable is not the resource id of a Microsoft.App/managedEnvironments resource."
      );
    })
  );

  it.effect("refuses an ARM endpoint other than Azure's before any request", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      const result = yield* runCli(arm, DEPLOY, {
        ...jobEnv(IMAGE_A),
        AZURE_API_BASE_URL: "https://arm.example.net",
      });
      assert.strictEqual(
        result.stderr,
        "::error::The AZURE_API_BASE_URL setting must be https://management.azure.com, or http to a loopback host."
      );
      assert.lengthOf(arm.received, 0);
    })
  );

  it.effect("plans the removal of live networking the stack does not state, and the PUT drops it", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      yield* deployed(arm);
      arm.editAppProperties(RESOURCE_GROUP, APP, {
        networking: {
          outboundVnetSubnetId: `/subscriptions/${SUBSCRIPTION}/resourceGroups/net/providers/Microsoft.Network/virtualNetworks/v/subnets/s`,
        },
      });
      const result = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_B));
      assert.isTrue(result.succeeded, result.stderr);
      assert.include(result.stdout, "  properties.networking: set -> absent");
      assert.lengthOf(arm.writes(), 2);
    })
  );

  it.effect("plans the removal of a live traffic split and revision mode", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      yield* deployed(arm);
      // `test_containerapp_revision_label_e2e.yaml` records this split.
      arm.editAppConfiguration(RESOURCE_GROUP, APP, {
        activeRevisionsMode: "Multiple",
        ingress: {
          external: true,
          targetPort: 8080,
          traffic: [
            { weight: 50, latestRevision: true },
            { revisionName: "t-fuse-mcp-ca--old1", weight: 25, label: "blue" },
            { revisionName: "t-fuse-mcp-ca--old2", weight: 25 },
          ],
        },
      });
      const result = yield* runCli(arm, PLAN, jobEnv(IMAGE_A));
      assert.include(result.stdout, '  properties.configuration.activeRevisionsMode: "Multiple" -> absent');
      assert.include(result.stdout, "  properties.configuration.ingress.traffic: set -> absent");
    })
  );

  it.effect("does not report an app-level update as served from a read that predates the write", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      yield* deployed(arm);
      arm.editAppConfiguration(RESOURCE_GROUP, APP, { ingress: { external: true, targetPort: 9090 } });
      arm.behaviour.operationRefusal = 403;
      arm.behaviour.staleReadsAfterPut = 3;
      const result = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
      assert.isTrue(result.succeeded, result.stderr);
      assert.include(result.stdout, "  properties.configuration.ingress.targetPort: 9090 -> 8080");
      const put = arm.received.findLastIndex((request) => request.method === "PUT");
      const appReadsAfter = arm.received
        .slice(put + 1)
        .filter(
          (request) => request.method === "GET" && request.path.endsWith(`/containerApps/${APP}`)
        ).length;
      // Three stale reads, then at least one that shows the write.
      assert.isAtLeast(appReadsAfter, 4);
    })
  );

  it.effect("does not take a revision without runningState for serving, and names the field", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      yield* deployed(arm);
      arm.behaviour.omitRunningState = true;
      const result = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
      assert.isFalse(result.succeeded);
      assert.include(result.stderr, "On the last poll, runningState was missing (");
    })
  );

  it.effect("repairs both a failed app and its failed latest revision, with a new revision", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      arm.behaviour.appOutcome = "Failed";
      arm.behaviour.revisionOutcome = "Failed";
      const failed = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
      assert.isFalse(failed.succeeded);
      arm.behaviour.appOutcome = "Succeeded";
      arm.behaviour.revisionOutcome = "Ready";
      const repaired = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
      assert.isTrue(repaired.succeeded, repaired.stderr);
      assert.include(repaired.stdout, '  properties.provisioningState: "Failed" -> "Succeeded"');
      assert.include(
        repaired.stdout,
        '  properties.latestRevisionName: "t-fuse-mcp-ca--0000001", which failed -> a new revision'
      );
      assert.match(latestRevision(arm), /^t-fuse-mcp-ca--repair-[0-9a-z]+$/u);
    })
  );

  it.effect("waits as long as a refused PUT's Retry-After asks before reading the app again", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      arm.behaviour.writeAnswers.push({
        status: 429,
        code: "TooManyRequests",
        message: "Slow down.",
        retryAfter: "45",
      });
      const result = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
      assert.isTrue(result.succeeded, result.stderr);
      const put = arm.received.findIndex((request) => request.method === "PUT");
      const next = arm.received[put + 1];
      assert.strictEqual((next?.at ?? 0) - (arm.received[put]?.at ?? 0), 45_000);
      assert.strictEqual(next?.method, "GET");
    })
  );

  it.effect("fails at once when a refused PUT asks to wait past the write bound", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      arm.behaviour.writeAnswers.push({
        status: 429,
        code: "TooManyRequests",
        message: "Slow down.",
        retryAfter: "3600",
      });
      const result = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
      assert.isFalse(result.succeeded);
      assert.include(result.stderr, "Azure asked to wait 1h, past the 5m bound");
      assert.lengthOf(arm.writes(), 1);
    })
  );

  it.effect("waits as long as an accepted PUT without an operation URL asks before the first read", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      arm.behaviour.omitOperationHeader = true;
      arm.behaviour.putRetryAfter = "45";
      const result = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
      assert.isTrue(result.succeeded, result.stderr);
      const put = arm.received.findIndex((request) => request.method === "PUT");
      assert.strictEqual((arm.received[put + 1]?.at ?? 0) - (arm.received[put]?.at ?? 0), 45_000);
    })
  );

  it.effect("does not serve while latestReadyRevisionName stays on the previous revision", () =>
    Effect.gen(function* () {
      const arm = emptyAzure();
      yield* deployed(arm);
      arm.behaviour.holdReadyName = true;
      const result = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_B));
      assert.isFalse(result.succeeded);
      assert.include(
        result.stderr,
        "On the last poll, latestReadyRevisionName did not match latestRevisionName ("
      );
      assert.include(
        result.stderr,
        'revision "t-fuse-mcp-ca--0000003" provisioningState "Provisioned", healthState "Healthy", runningState "Running", active true'
      );
    })
  );

  it.effect("does not serve with an inactive or a stopped revision", () =>
    Effect.gen(function* () {
      for (const [state, why] of [
        [{ active: false }, "the revision was not active"],
        [{ runningState: "Stopped" }, "runningState was Stopped"],
      ] as const) {
        const arm = emptyAzure();
        yield* deployed(arm);
        arm.setRevision(RESOURCE_GROUP, APP, latestRevision(arm), state);
        const result = yield* runCli(arm, DEPLOY, jobEnv(IMAGE_A));
        assert.isFalse(result.succeeded);
        assert.include(result.stderr, `On the last poll, ${why} (`);
      }
    })
  );
});
