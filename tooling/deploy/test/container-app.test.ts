import { assert, describe, it } from "@effect/vitest";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";

import { ArmClient } from "@elmeragroup/infra/azure/arm-client";
import { containerApp } from "@elmeragroup/infra/azure/container-app";
import { layerFromEnv } from "@elmeragroup/infra/azure/credentials";
import { plan } from "@elmeragroup/infra/core/converge";
import { LogicalId, StackName, Stage } from "@elmeragroup/infra/core/resource";

import { fakeArmLayer, makeFakeArm } from "./fake-arm.ts";

// Unit under test: `plan` of the infra library's Container App, through its public API, against the
// in-memory ARM. The MCP stack cannot state these values, so the library's own boundary carries them.
// Oracle: the literal changes Azure's rules call for (tag keys compare ignoring case, tag values and
// environment values exactly, and a literal value is not a secret reference).

const SUBSCRIPTION = "2fa9c0b0-247b-4c4f-a617-6afc45de786b";
const TOKEN = "library-test-token";
const ENVIRONMENT_ID = `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg/providers/Microsoft.App/managedEnvironments/env`;

const owner = {
  stack: Schema.decodeSync(StackName)("demo"),
  stage: Schema.decodeSync(Stage)("test"),
  id: Schema.decodeSync(LogicalId)("App"),
};

describe("Container App plan", () => {
  it.effect(
    "keeps a literal value apart from a secret reference, and tag value case, but not tag key case",
    () =>
      Effect.gen(function* () {
        const arm = makeFakeArm({ subscriptionId: SUBSCRIPTION, token: TOKEN, environments: [] });
        arm.seedApp("rg", "app", {
          location: "westeurope",
          tags: {
            "infra:stack": "demo",
            "infra:stage": "test",
            "infra:id": "App",
            team: "/subscriptions/abc/resourcegroups/rg",
            COSTCENTER: "1",
          },
          properties: {
            environmentId: ENVIRONMENT_ID,
            configuration: { activeRevisionsMode: "Single" },
            template: {
              containers: [{ name: "app", image: "img", env: [{ name: "MODE", secretRef: "demo" }] }],
              scale: { minReplicas: 1, maxReplicas: 1 },
            },
          },
        });
        const resource = containerApp(owner, {
          resourceGroup: "rg",
          name: "app",
          location: "westeurope",
          environmentId: ENVIRONMENT_ID,
          configuration: {},
          template: {
            containers: [{ name: "app", image: "img", env: [{ name: "MODE", value: "secretRef:demo" }] }],
            scale: { minReplicas: 1, maxReplicas: 1 },
          },
          tags: { team: "/subscriptions/abc/resourceGroups/RG", costCenter: "1" },
        });
        const planned = yield* plan(resource).pipe(
          Effect.provide(
            ArmClient.layer.pipe(
              Layer.provideMerge(layerFromEnv),
              Layer.provide([
                fakeArmLayer(arm),
                ConfigProvider.layer(
                  ConfigProvider.fromUnknown({
                    AZURE_BEARER_TOKEN: TOKEN,
                    AZURE_SUBSCRIPTION_ID: SUBSCRIPTION,
                  })
                ),
              ])
            )
          )
        );
        assert.deepStrictEqual(planned.plan, {
          _tag: "Update",
          changes: [
            {
              path: "tags.team",
              observed: '"/subscriptions/abc/resourcegroups/rg"',
              desired: '"/subscriptions/abc/resourceGroups/RG"',
            },
            {
              path: 'properties.template.containers[0].env["MODE"]',
              observed: "one value (withheld)",
              desired: "another value (withheld)",
            },
          ],
        });
      })
  );
});
