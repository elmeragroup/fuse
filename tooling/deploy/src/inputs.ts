/**
 * The MCP server stack's inputs, read from the environment the CI job sets: the image to run, and
 * the resource group, Container Apps environment, registry and managed identity of the stage's
 * Azure subscription. Each is parsed here, so a missing or malformed input fails before anything
 * reads Azure, with an error that names the variable. An empty variable counts as missing, since
 * that is how GitHub Actions passes an unset one.
 */

import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";

import { parseResourceId } from "@elmeragroup/infra/azure/arm-client";
import type { ManagedEnvironmentRef } from "@elmeragroup/infra/azure/managed-environment";

/** An input is missing or cannot be used. */
export class InputInvalid extends Schema.TaggedError<InputInvalid>()("InputInvalid", {
  message: Schema.String,
  variable: Schema.String,
}) {}

/** The stack's parsed inputs. */
export type McpServerInputs = {
  /** The image reference, `<registry>.azurecr.io/<repository>:<tag>` or `...@sha256:<digest>`. */
  readonly image: string;
  readonly resourceGroup: string;
  readonly environment: ManagedEnvironmentRef;
  /** The Azure Container Registry's name, without `.azurecr.io`. */
  readonly registry: string;
  /** The resource id of the user-assigned identity the app pulls images with. */
  readonly managedIdentityId: string;
};

/** A resource group name, as Azure allows it. */
const RESOURCE_GROUP = /^[-\w.()]{0,89}[-\w()]$/u;

/** A Container Apps environment's name. */
const ENVIRONMENT_NAME = /^[A-Za-z][A-Za-z0-9-]{0,58}[A-Za-z0-9]$/u;

/** An Azure Container Registry's name. */
const REGISTRY = /^[A-Za-z0-9]{5,50}$/u;

/** A repository path, then a tag or a digest. */
const IMAGE_PATH = /^[a-z0-9]+(?:[._/-][a-z0-9]+)*(?::[\w][\w.-]{0,127}|@sha256:[0-9a-f]{64})$/u;

/** Reads a variable that must be set and parses it, failing with a message that names it. */
const required = Effect.fnUntraced(function* <A>(
  variable: string,
  parse: (value: string) => Result.Result<A, string>
) {
  const value = yield* Config.option(Config.String(variable));
  if (Option.isNone(value) || value.value === "") {
    return yield* new InputInvalid({ message: `The ${variable} variable is missing.`, variable });
  }
  const parsed = parse(value.value);
  if (Result.isFailure(parsed)) {
    return yield* new InputInvalid({ message: `The ${variable} variable ${parsed.failure}.`, variable });
  }
  return parsed.success;
});

/** A parser that accepts what `pattern` matches, and otherwise says it is not `what`. */
function matching(pattern: RegExp, what: string): (value: string) => Result.Result<string, string> {
  return (value) => (pattern.test(value) ? Result.succeed(value) : Result.fail(`is not ${what}`));
}

/** A parser of a resource id of `type` under `namespace`, through the Azure part's one parser. */
function resourceId(namespace: string, type: string): (value: string) => Result.Result<string, string> {
  return (value) =>
    Result.match(parseResourceId(value, namespace, type), {
      onFailure: (error) => Result.fail(error.message),
      onSuccess: () => Result.succeed(value),
    });
}

/** The `ENVIRONMENT` variable: a resource id, or a bare name in the stack's resource group. */
type EnvironmentSetting =
  | { readonly _tag: "ResourceId"; readonly id: string }
  | { readonly _tag: "Name"; readonly name: string };

function parseEnvironment(value: string): Result.Result<EnvironmentSetting, string> {
  if (value.startsWith("/")) {
    return Result.map(resourceId("Microsoft.App", "managedEnvironments")(value), (id) => ({
      _tag: "ResourceId",
      id,
    }));
  }
  return ENVIRONMENT_NAME.test(value)
    ? Result.succeed({ _tag: "Name", name: value })
    : Result.fail("is neither a Container Apps environment name nor its resource id");
}

/**
 * Reads the stack's inputs: `IMAGE`, `RESOURCE_GROUP`, `ENVIRONMENT`, `REGISTRY` and
 * `MANAGED_IDENTITY_ID`.
 */
export const readInputs = Effect.gen(function* () {
  const registry = yield* required("REGISTRY", matching(REGISTRY, "an Azure Container Registry name"));
  const server = `${registry}.azurecr.io/`;
  const image = yield* required("IMAGE", (value) =>
    value.startsWith(server) && IMAGE_PATH.test(value.slice(server.length))
      ? Result.succeed(value)
      : Result.fail(`is not an image with a tag or digest in the ${registry} registry`)
  );
  const resourceGroup = yield* required("RESOURCE_GROUP", matching(RESOURCE_GROUP, "a resource group name"));
  const environment = yield* required("ENVIRONMENT", parseEnvironment);
  const managedIdentityId = yield* required(
    "MANAGED_IDENTITY_ID",
    resourceId("Microsoft.ManagedIdentity", "userAssignedIdentities")
  );
  const inputs: McpServerInputs = {
    image,
    resourceGroup,
    environment:
      environment._tag === "Name" ? { _tag: "Named", resourceGroup, name: environment.name } : environment,
    registry,
    managedIdentityId,
  };
  return inputs;
});
