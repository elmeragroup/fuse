/**
 * The Container App's fields: the props a caller states, the PUT body built from them, the shapes
 * ARM answers, and the comparison of the two. Private to the Container App provider.
 *
 * The provider owns the whole app, so a write is one PUT of the body the props state, and the PUT
 * removes every setting the body leaves out, except tags the props do not state (see `desiredBody`).
 * The comparison therefore runs both ways over the PUT's
 * scope: location, tags, identity, environment, workload profile, configuration and template. The
 * request's other settable fields (`networking`, `kind`, `extendedLocation`, `managedBy`) are not
 * compared, so a live value of one of them is not listed before the PUT drops it. Both sides are read
 * into one canonical form: a `null`, an empty string, an empty list and an empty object are unset, a
 * value Azure fills in by default counts as unset, read-only fields and the revision suffix are left
 * out, and resource ids and locations compare ignoring case and spaces. A setting only the live app
 * holds is a removal, listed by name. Environment values are compared and never printed.
 */

import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

import type { Change, Owner, Ownership } from "../core/resource.ts";

/** A container environment variable. Its value is never reported. */
export type ContainerAppEnvironmentVar = {
  readonly name: string;
  readonly value: string;
};

/** An HTTP probe. Omitted timings take Azure's defaults: every 10 seconds, 1 second, 3 failures, 1 success. */
export type ContainerAppProbe = {
  readonly type: "Startup" | "Readiness" | "Liveness";
  readonly httpGet: { readonly path: string; readonly port: number; readonly scheme?: "HTTP" | "HTTPS" };
  readonly initialDelaySeconds?: number;
  readonly periodSeconds?: number;
  readonly timeoutSeconds?: number;
  readonly failureThreshold?: number;
  readonly successThreshold?: number;
};

/** A container. */
export type ContainerAppContainer = {
  readonly name: string;
  readonly image: string;
  readonly command?: ReadonlyArray<string>;
  readonly args?: ReadonlyArray<string>;
  readonly env?: ReadonlyArray<ContainerAppEnvironmentVar>;
  /** CPU cores and memory, such as `0.5` and `"1Gi"`. */
  readonly resources?: { readonly cpu: number; readonly memory: string };
  readonly probes?: ReadonlyArray<ContainerAppProbe>;
};

/** The versioned template: containers and the replica range. */
export type ContainerAppTemplate = {
  readonly containers: readonly [ContainerAppContainer, ...ContainerAppContainer[]];
  readonly scale: { readonly minReplicas: number; readonly maxReplicas: number };
};

/** App-level configuration. The app always runs in single revision mode. */
export type ContainerAppConfiguration = {
  readonly ingress?: { readonly external: boolean; readonly targetPort: number };
  readonly registries?: ReadonlyArray<{ readonly server: string; readonly identity: string }>;
  /** When each attached identity is available. `None` keeps an identity used only to pull images away from the containers. */
  readonly identitySettings?: ReadonlyArray<{
    readonly identity: string;
    readonly lifecycle: "None" | "Main" | "Init" | "All";
  }>;
};

/** The app's managed identity. Omitted, it is `None`. */
export type ContainerAppsIdentity = {
  readonly type: "None" | "SystemAssigned" | "UserAssigned" | "SystemAssigned,UserAssigned";
  /** The resource ids of the user-assigned identities to attach. */
  readonly userAssignedIdentities?: ReadonlyArray<string>;
};

/** The desired Container App: the whole of it, since a write replaces the app with exactly this. */
export type ContainerAppProps = {
  /** The resource group the app lives in. */
  readonly resourceGroup: string;
  /** The app's name. */
  readonly name: string;
  /** The app's location, which must be its environment's. */
  readonly location: string;
  /** The resource id of the managed environment the app runs in. */
  readonly environmentId: string;
  readonly configuration: ContainerAppConfiguration;
  readonly template: ContainerAppTemplate;
  readonly identity?: ContainerAppsIdentity;
  /** The caller's tags. The ownership tags are added to them. */
  readonly tags?: Readonly<Record<string, string>>;
};

/** The tags that mark an app's owner. */
const OWNER_TAGS = { stack: "infra:stack", stage: "infra:stage", id: "infra:id" } as const;

/** An optional field ARM may also answer as `null`. */
function nullable<S extends Schema.Top>(schema: S) {
  return Schema.optionalKey(Schema.NullOr(schema));
}

const JsonRecord = Schema.Record(Schema.String, Schema.Json);

/**
 * The app as ARM answers it. The writable fields of the PUT (`ContainerAppsCreateOrUpdateRequest` and
 * `ContainerAppPropertiesInput` in the SDK) are kept as raw JSON for the comparison; the status
 * fields are typed. Field names and values follow the Azure CLI's recorded responses
 * (`test_containerapp_update_containers.yaml`, `test_containerapp_revision_label_e2e.yaml`).
 */
export const ObservedApp = Schema.Struct({
  location: Schema.String,
  tags: nullable(Schema.Record(Schema.String, Schema.String)),
  identity: nullable(JsonRecord),
  kind: nullable(Schema.String),
  extendedLocation: nullable(Schema.Json),
  managedBy: nullable(Schema.String),
  properties: nullable(
    Schema.Struct({
      provisioningState: nullable(Schema.String),
      environmentId: nullable(Schema.String),
      managedEnvironmentId: nullable(Schema.String),
      latestRevisionName: nullable(Schema.String),
      latestReadyRevisionName: nullable(Schema.String),
      workloadProfileName: nullable(Schema.String),
      networking: nullable(Schema.Json),
      configuration: nullable(JsonRecord),
      template: nullable(JsonRecord),
    })
  ),
});

/**
 * A revision as ARM answers it. `test_containerapp_revision_label_e2e.yaml` records `active`,
 * `healthState`, `provisioningState` and `runningState`; `provisioningError` is the revision API's
 * documented field for a failure (`RevisionProperties` in the SDK).
 */
export const ObservedRevision = Schema.Struct({
  name: Schema.String,
  properties: nullable(
    Schema.Struct({
      active: nullable(Schema.Boolean),
      healthState: nullable(Schema.String),
      runningState: nullable(Schema.String),
      provisioningState: nullable(Schema.String),
      provisioningError: nullable(Schema.String),
    })
  ),
});

/** A decoded app. */
export type AppResource = typeof ObservedApp.Type;

/** A decoded revision. */
export type RevisionResource = typeof ObservedRevision.Type;

/** App provisioning states that end an operation without its result. */
export const FAILED_APP_STATES = new Set(["Failed", "Canceled"]);

/**
 * Whether a revision reached a failed state: its provisioning failed, or it failed while running.
 *
 * @param revision - The revision, or none.
 * @returns Whether it failed.
 */
export function revisionFailed(revision: Option.Option<RevisionResource>): boolean {
  return Option.exists(
    revision,
    (found) => found.properties?.provisioningState === "Failed" || found.properties?.runningState === "Failed"
  );
}

/** Tags with every key in `keys` left out, compared ignoring case as Azure compares tag keys. */
function withoutKeys(
  tags: Readonly<Record<string, string>>,
  keys: ReadonlyArray<string>
): Record<string, string> {
  const taken = new Set(keys.map((key) => key.toLowerCase()));
  return Object.fromEntries(Object.entries(tags).filter(([key]) => !taken.has(key.toLowerCase())));
}

/**
 * The PUT body: everything the props state, the ownership tags, single revision mode, and the
 * revision suffix only when a repair rolls a new revision of an unchanged template. Tags are the one
 * exception to whole-app ownership: the body keeps the live app's other tags, since Azure Policy
 * commonly writes tags onto resources, and replacing them would plan a removal and a PUT on every
 * run. A tag removed from the props is therefore left on the app.
 */
function desiredBody(
  props: ContainerAppProps,
  owner: Owner,
  revisionSuffix: Option.Option<string>,
  liveTags: Readonly<Record<string, string>>
): Schema.JsonObject {
  const { configuration, template } = props;
  const ids = props.identity?.userAssignedIdentities ?? [];
  const containers = template.containers.map((container): Schema.JsonObject => {
    const fields: ReadonlyArray<readonly [string, Schema.Json | undefined]> = [
      ["name", container.name],
      ["image", container.image],
      ["command", container.command],
      ["args", container.args],
      ["env", container.env?.map((variable) => ({ name: variable.name, value: variable.value }))],
      ["resources", container.resources],
      ["probes", container.probes?.map((probe) => ({ ...probe }))],
    ];
    return Object.fromEntries(
      fields.filter((entry): entry is readonly [string, Schema.Json] => entry[1] !== undefined)
    );
  });
  const managed = {
    ...props.tags,
    [OWNER_TAGS.stack]: owner.stack,
    [OWNER_TAGS.stage]: owner.stage,
    [OWNER_TAGS.id]: owner.id,
  };
  return {
    location: props.location,
    tags: { ...withoutKeys(liveTags, Object.keys(managed)), ...managed },
    identity: {
      type: props.identity?.type ?? "None",
      userAssignedIdentities: Object.fromEntries(ids.map((id) => [id, {}])),
    },
    properties: {
      environmentId: props.environmentId,
      configuration: {
        activeRevisionsMode: "Single",
        ingress: configuration.ingress ?? null,
        registries: configuration.registries ?? [],
        identitySettings: configuration.identitySettings ?? [],
      },
      template: Option.match(revisionSuffix, {
        onNone: () => ({ containers, scale: template.scale }),
        onSome: (suffix) => ({ revisionSuffix: suffix, containers, scale: template.scale }),
      }),
    },
  };
}

/** The live app's writable fields, in the PUT body's form. */
function observedBody(app: AppResource): Schema.JsonObject {
  const properties = app.properties;
  return {
    location: app.location,
    tags: app.tags ?? null,
    identity: app.identity ?? null,
    kind: app.kind ?? null,
    extendedLocation: app.extendedLocation ?? null,
    managedBy: app.managedBy ?? null,
    properties: {
      // `managedEnvironmentId` is the deprecated name ARM still answers beside `environmentId`.
      environmentId: properties?.environmentId ?? properties?.managedEnvironmentId ?? null,
      workloadProfileName: properties?.workloadProfileName ?? null,
      networking: properties?.networking ?? null,
      configuration: properties?.configuration ?? null,
      template: properties?.template ?? null,
    },
  };
}

/** Fields ARM answers that a PUT does not set: read-only ones, a derived one, and the tool's own revision suffix. */
const IGNORED = new Set([
  "identity.principalId",
  "identity.tenantId",
  "properties.configuration.ingress.fqdn",
  "properties.template.revisionSuffix",
  "properties.template.containers[].imageType",
  // Azure derives a container's ephemeral storage from its CPU, and the props do not state it.
  "properties.template.containers[].resources.ephemeralStorage",
]);

/** Fields that carry ARM resource ids, which compare ignoring case. Every other string is exact. */
const ARM_ID_FIELDS = new Set([
  "managedBy",
  "extendedLocation.name",
  "properties.environmentId",
  "properties.configuration.registries[].identity",
  "properties.configuration.identitySettings[].identity",
]);

/**
 * Values Azure fills in when a PUT leaves a field out, which therefore count as unset. Sources: the
 * Azure CLI recordings above and `test_containerapp_registry_identity_user.yaml`,
 * `test_containerapp_scale_update.yaml` (`maxInactiveRevisions` 100, `transport` "Auto",
 * `allowInsecure` false, `exposedPort` 0, `activeRevisionsMode` "Single", identity type "None",
 * `workloadProfileName` "Consumption", scale `cooldownPeriod` 300 and `pollingInterval` 30), and the
 * SDK's documented probe defaults; no recording shows a probe. These enum values compare ignoring case.
 */
const DEFAULTS = new Map<string, Schema.Json>([
  ["identity.type", "None"],
  ["properties.workloadProfileName", "Consumption"],
  ["properties.configuration.activeRevisionsMode", "Single"],
  ["properties.configuration.maxInactiveRevisions", 100],
  ["properties.configuration.ingress.transport", "Auto"],
  ["properties.configuration.ingress.allowInsecure", false],
  ["properties.configuration.ingress.exposedPort", 0],
  ["properties.configuration.ingress.clientCertificateMode", "Ignore"],
  ["properties.configuration.ingress.stickySessions.affinity", "none"],
  ["properties.template.scale.cooldownPeriod", 300],
  ["properties.template.scale.pollingInterval", 30],
  ["properties.template.containers[].probes[].httpGet.scheme", "HTTP"],
  ["properties.template.containers[].probes[].periodSeconds", 10],
  ["properties.template.containers[].probes[].timeoutSeconds", 1],
  ["properties.template.containers[].probes[].failureThreshold", 3],
  ["properties.template.containers[].probes[].successThreshold", 1],
]);

/** The traffic entry Azure generates for a single-revision app (recorded in the label recording), which counts as unset. */
const GENERATED_TRAFFIC = JSON.stringify([{ weight: 100, latestRevision: true }]);

const isJsonRecord = Schema.is(JsonRecord);

function isJsonArray(value: Schema.JsonArray | Schema.JsonObject): value is Schema.JsonArray {
  return Array.isArray(value);
}

function sameDefault(fallback: Schema.Json, value: Schema.Json): boolean {
  if (fallback === value) return true;
  return (
    Predicate.isString(fallback) &&
    Predicate.isString(value) &&
    fallback.toLowerCase() === value.toLowerCase()
  );
}

/**
 * One value in canonical form, or `undefined` when it counts as unset. `at` is the value's path
 * with list positions as `[]`, which the tables above key on.
 */
function canonical(value: Schema.Json | undefined, at: string): Schema.Json | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const fallback = DEFAULTS.get(at);
  if (fallback !== undefined && sameDefault(fallback, value)) return undefined;
  if (Predicate.isString(value)) {
    if (at === "location") return value.toLowerCase().replaceAll(" ", "");
    return ARM_ID_FIELDS.has(at) ? value.toLowerCase() : value;
  }
  if (Predicate.isNumber(value) || Predicate.isBoolean(value)) return value;
  if (isJsonArray(value)) {
    if (at.endsWith(".env")) {
      // A map by name. A literal value and a secret reference stay distinct; values are never shown.
      const entries = value.flatMap((item) => {
        if (!isJsonRecord(item) || !Predicate.isString(item.name)) return [];
        const ref = item.secretRef;
        const source =
          Predicate.isString(ref) && ref !== "" ? { secretRef: ref } : { value: item.value ?? "" };
        return [[item.name, source] as const];
      });
      return entries.length === 0 ? undefined : Object.fromEntries(entries);
    }
    if (at.endsWith(".probes")) {
      // A container has at most one probe of each type, so probes compare by type, in any order.
      const entries = value.flatMap((item) => {
        const probe = canonical(item, `${at}[]`);
        return probe !== undefined && probe !== null && isJsonRecord(probe) && Predicate.isString(probe.type)
          ? [[probe.type, probe] as const]
          : [];
      });
      return entries.length === 0 ? undefined : Object.fromEntries(entries);
    }
    const items = value.map((item) => canonical(item, `${at}[]`) ?? null);
    if (items.length === 0) return undefined;
    return at === "properties.configuration.ingress.traffic" && JSON.stringify(items) === GENERATED_TRAFFIC
      ? undefined
      : items;
  }
  if (at === "identity.userAssignedIdentities") {
    const ids = Object.keys(value)
      .map((id) => id.toLowerCase())
      .sort();
    return ids.length === 0 ? undefined : ids;
  }
  const entries = Object.entries(value).flatMap(([key, child]) => {
    const childAt = at === "" ? key : `${at}.${key}`;
    if (IGNORED.has(childAt)) return [];
    const normal = canonical(child, childAt);
    // Azure compares tag keys ignoring case, and tag values exactly.
    return normal === undefined ? [] : [[at === "tags" ? key.toLowerCase() : key, normal] as const];
  });
  return entries.length === 0 ? undefined : Object.fromEntries(entries);
}

function childPath(path: string, key: string): string {
  if (/^[A-Za-z_$][\w$]*$/u.test(key)) return path === "" ? key : `${path}.${key}`;
  return `${path}[${JSON.stringify(key)}]`;
}

function isScalar(value: Schema.Json): value is string | number | boolean | null {
  return (
    value === null || Predicate.isString(value) || Predicate.isNumber(value) || Predicate.isBoolean(value)
  );
}

/**
 * A value for a plan line: a scalar or a list of scalars as JSON, anything larger as `set`, since
 * an object such as a probe's headers can hold a secret and is listed by name only.
 */
function shown(value: Schema.Json): string {
  if (isScalar(value)) return JSON.stringify(value);
  if (isJsonArray(value) && value.every(isScalar)) return JSON.stringify(value);
  return "set";
}

/** Environment changes by name and kind; values are never shown. */
function environmentChanges(
  path: string,
  desired: Schema.Json | undefined,
  observed: Schema.Json | undefined
): Change[] {
  const want = desired !== undefined && desired !== null && isJsonRecord(desired) ? desired : {};
  const have = observed !== undefined && observed !== null && isJsonRecord(observed) ? observed : {};
  const names = [...new Set([...Object.keys(want), ...Object.keys(have)])].sort();
  return names.flatMap((name): Change[] => {
    const at = `${path}[${JSON.stringify(name)}]`;
    if (!Object.hasOwn(have, name))
      return [{ path: at, observed: "absent", desired: "set (value withheld)" }];
    if (!Object.hasOwn(want, name))
      return [{ path: at, observed: "set (value withheld)", desired: "absent" }];
    return JSON.stringify(want[name]) === JSON.stringify(have[name])
      ? []
      : [{ path: at, observed: "one value (withheld)", desired: "another value (withheld)" }];
  });
}

/** Every difference between two canonical values, both ways. */
function differences(
  path: string,
  desired: Schema.Json | undefined,
  observed: Schema.Json | undefined
): Change[] {
  if (desired === undefined && observed === undefined) return [];
  if (path.endsWith(".env")) return environmentChanges(path, desired, observed);
  if (desired === undefined)
    return [{ path, observed: observed === undefined ? "absent" : shown(observed), desired: "absent" }];
  if (observed === undefined) return [{ path, observed: "absent", desired: shown(desired) }];
  if (isScalar(desired) || isScalar(observed)) {
    return JSON.stringify(desired) === JSON.stringify(observed)
      ? []
      : [{ path, observed: shown(observed), desired: shown(desired) }];
  }
  if (!isJsonArray(desired) && !isJsonArray(observed)) {
    const keys = [...new Set([...Object.keys(desired), ...Object.keys(observed)])];
    return keys.flatMap((key) => differences(childPath(path, key), desired[key], observed[key]));
  }
  if (isJsonArray(desired) && isJsonArray(observed) && ![...desired, ...observed].every(isScalar)) {
    const length = Math.max(desired.length, observed.length);
    return Array.from({ length }, (_, index) =>
      differences(`${path}[${String(index)}]`, desired[index], observed[index])
    ).flat();
  }
  return JSON.stringify(desired) === JSON.stringify(observed)
    ? []
    : [{ path, observed: shown(observed), desired: shown(desired) }];
}

/** The template subtree of a canonical body. */
function templatePart(body: Schema.Json | undefined): string {
  const properties = body !== undefined && body !== null && isJsonRecord(body) ? body.properties : undefined;
  const template =
    properties !== undefined && properties !== null && isJsonRecord(properties)
      ? properties.template
      : undefined;
  return JSON.stringify(template ?? null);
}

/** What a write to the live app would do, from one comparison. */
export type WritePlan = {
  /** What the PUT would set or remove, environment values withheld. Empty when the app matches the body. */
  readonly bodyChanges: ReadonlyArray<Change>;
  /** Those changes, then a failed app's and a failed latest revision's repair. Empty means no write. */
  readonly changes: ReadonlyArray<Change>;
  /** The PUT body, with a repair suffix when a failed revision of an unchanged template needs a new one. */
  readonly body: Schema.JsonObject;
  /** Whether the PUT rolls a new revision. */
  readonly rolls: boolean;
};

/**
 * Plans the write to a live app: the comparison of the PUT body with the app, and the repairs a
 * failed app and a failed latest revision need, each judged on its own.
 *
 * @param props - The desired app.
 * @param owner - The app's owner.
 * @param app - The live app.
 * @param latest - The app's latest revision, or none.
 * @param repairSuffix - The suffix a repair revision takes, when one is needed.
 * @returns The plan.
 */
export function planWrite(
  props: ContainerAppProps,
  owner: Owner,
  app: AppResource,
  latest: Option.Option<RevisionResource>,
  repairSuffix: string
): WritePlan {
  const liveTags = app.tags ?? {};
  const desired = canonical(desiredBody(props, owner, Option.none(), liveTags), "");
  const observed = canonical(observedBody(app), "");
  const bodyChanges = differences("", desired, observed);
  const templateChanged = templatePart(desired) !== templatePart(observed);
  const changes = [...bodyChanges];
  const state = app.properties?.provisioningState ?? "missing";
  if (FAILED_APP_STATES.has(state)) {
    changes.push({
      path: "properties.provisioningState",
      observed: JSON.stringify(state),
      desired: JSON.stringify("Succeeded"),
    });
  }
  const failed = revisionFailed(latest);
  if (failed && Option.isSome(latest)) {
    changes.push({
      path: "properties.latestRevisionName",
      observed: `${JSON.stringify(latest.value.name)}, which failed`,
      desired: "a new revision",
    });
  }
  const repair = failed && !templateChanged ? Option.some(repairSuffix) : Option.none<string>();
  return {
    bodyChanges,
    changes,
    body: desiredBody(props, owner, repair, liveTags),
    rolls: templateChanged || failed,
  };
}

/**
 * The PUT body that creates the app.
 *
 * @param props - The desired app.
 * @param owner - The app's owner.
 * @returns The body.
 */
export function createBody(props: ContainerAppProps, owner: Owner): Schema.JsonObject {
  return desiredBody(props, owner, Option.none(), {});
}

/**
 * Whether an app's tags mark it as `owner`'s, or why not.
 *
 * @param owner - The owner.
 * @param tags - The app's tags.
 * @returns The ownership.
 */
export function ownershipOf(
  owner: Owner,
  tags: Readonly<Record<string, string>> | null | undefined
): Ownership {
  const found = tags ?? {};
  const stack = found[OWNER_TAGS.stack];
  const stage = found[OWNER_TAGS.stage];
  const id = found[OWNER_TAGS.id];
  if (stack === owner.stack && stage === owner.stage && id === owner.id) return { _tag: "Owned" };
  if (stack === undefined && stage === undefined && id === undefined) {
    return { _tag: "Foreign", reason: "it carries no ownership tags" };
  }
  return {
    _tag: "Foreign",
    reason: `its tags name stack ${stack ?? "none"}, stage ${stage ?? "none"}, id ${id ?? "none"}`,
  };
}
