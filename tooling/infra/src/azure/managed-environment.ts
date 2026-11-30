/**
 * Looks up an existing Container Apps managed environment. An app is placed in an environment by
 * its resource id and must share its location, so a stack that names the environment reads both
 * here. The lookup reads and never writes.
 */

import * as Effect from "effect/Effect";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";

import { ArmClient, describeArmPath, InvalidArmPath, makeArmPath, parseResourceId } from "./arm-client.ts";
import { AzureCredentials } from "./credentials.ts";

/** The Container Apps API version the reads use. */
const API_VERSION = "2026-07-01";

/** Where a managed environment is: its name in a resource group, or its resource id. */
export type ManagedEnvironmentRef =
  | { readonly _tag: "Named"; readonly resourceGroup: string; readonly name: string }
  | { readonly _tag: "ResourceId"; readonly id: string };

/** A managed environment's resource id and location. */
export type ManagedEnvironment = {
  readonly id: string;
  readonly location: string;
};

const ManagedEnvironmentResource = Schema.Struct({
  id: Schema.String,
  location: Schema.String,
});

/** The managed environment does not exist, or the caller may not read it. */
export class ManagedEnvironmentNotFound extends Schema.TaggedError<ManagedEnvironmentNotFound>()(
  "ManagedEnvironmentNotFound",
  { message: Schema.String }
) {}

/**
 * Reads a managed environment's resource id and location.
 *
 * @param ref - The environment's name and resource group, or its resource id.
 * @returns The environment; fails with `ManagedEnvironmentNotFound`, `InvalidArmPath` or an `ArmError`.
 */
export const lookupManagedEnvironment = Effect.fn("ManagedEnvironment.lookup")(function* (
  ref: ManagedEnvironmentRef
) {
  const { subscriptionId } = yield* AzureCredentials;
  const path = yield* Effect.fromResult(
    ref._tag === "ResourceId"
      ? Result.mapError(
          parseResourceId(ref.id, "Microsoft.App", "managedEnvironments"),
          (error) => new InvalidArmPath({ message: `The environment id ${error.message}.` })
        )
      : makeArmPath([
          "subscriptions",
          subscriptionId,
          "resourceGroups",
          ref.resourceGroup,
          "providers",
          "Microsoft.App",
          "managedEnvironments",
          ref.name,
        ])
  );
  const found = yield* (yield* ArmClient).get(path, API_VERSION, ManagedEnvironmentResource);
  if (found === undefined) {
    return yield* new ManagedEnvironmentNotFound({
      message: `The Container Apps environment ${describeArmPath(path)} does not exist.`,
    });
  }
  return found;
});
