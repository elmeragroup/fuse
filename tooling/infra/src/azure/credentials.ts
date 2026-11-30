/**
 * The credentials Azure Resource Manager (ARM) calls run with: a bearer token, the subscription the
 * calls address and the ARM endpoint.
 *
 * The token stays `Redacted` from the moment it is read. Only the ARM client unwraps it, into the
 * `Authorization` header of a request to the endpoint's own origin, and nothing logs request headers.
 * The endpoint is Azure's public cloud, `https://management.azure.com`, or plain http to a loopback
 * host for a local stand-in, so the token goes to no other machine. Another cloud's endpoint can be
 * added to `ARM_ORIGINS` when one is needed.
 */

import * as Config from "effect/Config";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";

/** An Azure subscription id: a GUID. */
export const SubscriptionId = Schema.String.pipe(
  Schema.check(Schema.isPattern(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu)),
  Schema.brand("SubscriptionId")
);

/** A parsed subscription id. */
export type SubscriptionId = typeof SubscriptionId.Type;

/** The ARM endpoint of Azure's public cloud. */
const PUBLIC_ARM_URL = "https://management.azure.com";

/** The ARM origins the token may be sent to over https. */
const ARM_ORIGINS = new Set([PUBLIC_ARM_URL]);

/** The hosts a local stand-in listens on, which alone may be reached over plain http. */
const LOOPBACK_HOSTS = new Set(["127.0.0.1", "[::1]", "localhost"]);

/** A setting that is present but cannot be used. Its message names the setting, never its value. */
export class AzureSettingInvalid extends Schema.TaggedError<AzureSettingInvalid>()("AzureSettingInvalid", {
  message: Schema.String,
  setting: Schema.String,
}) {}

/** The token, subscription and endpoint every ARM call uses. */
export class AzureCredentials extends Context.Service<
  AzureCredentials,
  {
    /** The bearer token, such as `az account get-access-token` prints. */
    readonly token: Redacted.Redacted<string>;
    readonly subscriptionId: SubscriptionId;
    /** The ARM endpoint, with no path, query or credentials. */
    readonly armUrl: URL;
  }
>()("infra/azure/AzureCredentials") {}

/**
 * Parses an ARM endpoint setting: an ARM origin over https, or http to a loopback host, with no
 * credentials, path, query or fragment.
 *
 * @param setting - The setting's name, for the error.
 * @param value - The setting's value.
 * @returns The endpoint, or `AzureSettingInvalid`.
 */
export function parseArmUrl(setting: string, value: string): Effect.Effect<URL, AzureSettingInvalid> {
  const invalid = (reason: string) =>
    new AzureSettingInvalid({ message: `The ${setting} setting ${reason}.`, setting });
  if (!URL.canParse(value)) return Effect.fail(invalid("is not a URL"));
  const url = new URL(value);
  const arm = url.protocol === "https:" && ARM_ORIGINS.has(url.origin);
  const loopback = url.protocol === "http:" && LOOPBACK_HOSTS.has(url.hostname);
  if (!arm && !loopback) {
    return Effect.fail(invalid(`must be ${[...ARM_ORIGINS].join(" or ")}, or http to a loopback host`));
  }
  if (url.username !== "" || url.password !== "") return Effect.fail(invalid("must not hold credentials"));
  if (url.pathname !== "/" || url.search !== "" || url.hash !== "") {
    return Effect.fail(invalid("must name a host and nothing after it"));
  }
  return Effect.succeed(url);
}

/**
 * Reads the credentials from the environment: `AZURE_BEARER_TOKEN`, `AZURE_SUBSCRIPTION_ID`, and
 * `AZURE_API_BASE_URL` when ARM is not Azure's public cloud. An empty setting counts as missing,
 * since that is how GitHub Actions passes an unset one. A failure names the setting, never its value.
 */
export const layerFromEnv = Layer.effect(
  AzureCredentials,
  Effect.gen(function* () {
    const missing = (setting: string) =>
      new AzureSettingInvalid({ message: `The ${setting} setting is missing.`, setting });
    const token = yield* Config.option(Config.Redacted("AZURE_BEARER_TOKEN"));
    if (Option.isNone(token) || Redacted.value(token.value) === "")
      return yield* missing("AZURE_BEARER_TOKEN");
    const subscription = yield* Config.option(Config.String("AZURE_SUBSCRIPTION_ID"));
    if (Option.isNone(subscription) || subscription.value === "")
      return yield* missing("AZURE_SUBSCRIPTION_ID");
    const subscriptionId = yield* Schema.decodeEffect(SubscriptionId)(subscription.value).pipe(
      Effect.mapError(
        () =>
          new AzureSettingInvalid({
            message: "The AZURE_SUBSCRIPTION_ID setting is not a subscription id.",
            setting: "AZURE_SUBSCRIPTION_ID",
          })
      )
    );
    const base = yield* Config.String("AZURE_API_BASE_URL").pipe(Config.withDefault(PUBLIC_ARM_URL));
    const armUrl = yield* parseArmUrl("AZURE_API_BASE_URL", base);
    return AzureCredentials.of({ token: token.value, subscriptionId, armUrl });
  })
);
