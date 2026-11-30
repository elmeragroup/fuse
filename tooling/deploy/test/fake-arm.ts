/**
 * An in-memory Azure Resource Manager for the routes the MCP server stack uses: a state machine
 * that takes a request and returns a status, headers and a JSON body. Tests serve it through an
 * `HttpClient` layer (`fakeArmLayer`), so the real request code, decoding and polling run against it,
 * on the test clock.
 *
 * Routes and the `api-version` come from the SDK's Container Apps module (`2026-07-01`). The shapes
 * follow the Azure CLI's recorded responses in `azure-cli-extensions`,
 * `src/containerapp/azext_containerapp/tests/latest/recordings/`:
 *
 * - `test_containerapp_update_containers.yaml`: a PUT answers 201 with `Azure-AsyncOperation`; the
 *   operation answers `{"status":"InProgress"}` until `{"status":"Succeeded"}`; an app echoes what
 *   was set, with `null` for the rest, `maxInactiveRevisions` 100 and `identitySettings` `[]`.
 * - `test_containerapp_revision_label_e2e.yaml`: after an update the app reads `Succeeded` while
 *   `latestReadyRevisionName` still names the previous revision, until the new one is ready; a
 *   revision carries `active`, `trafficWeight`, `healthState`, `provisioningState` (`Provisioned`)
 *   and `runningState` (`Running`, `Deprovisioning`, then `Stopped` for the old one).
 *
 * App provisioning and revision readiness advance separately, by request count, never by time.
 */

import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientResponse from "effect/http/HttpClientResponse";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

/** The API version the resource routes answer. */
const API_VERSION = "2026-07-01";

/** A JSON object. */
type JsonRecord = { readonly [key: string]: Schema.Json };

const JsonRecordSchema = Schema.Record(Schema.String, Schema.Json);
const isJsonRecord = Schema.is(JsonRecordSchema);
const isJsonRecordArray = Schema.is(Schema.Array(JsonRecordSchema));

/** A request as the fake reads it. */
export type FakeRequest = {
  readonly method: string;
  readonly origin: string;
  /** The URL's path, decoded. */
  readonly path: string;
  readonly apiVersion: string | undefined;
  readonly authorization: string | undefined;
  readonly body: Schema.Json | undefined;
  /** When it arrived, on the clock the client runs on, in milliseconds. */
  readonly at: number;
};

/** An answer. */
export type FakeResponse = {
  readonly status: number;
  readonly body: Schema.Json | undefined;
  readonly headers: Readonly<Record<string, string>>;
};

/** A request the fake received: never its headers, but whether it carried the token. */
export type ReceivedRequest = Omit<FakeRequest, "authorization" | "apiVersion"> & {
  readonly authorized: boolean;
};

/** A revision the fake holds. */
type StoredRevision = {
  readonly name: string;
  provisioningState: "Provisioning" | "Provisioned" | "Failed";
  healthState: "None" | "Healthy" | "Unhealthy";
  runningState: "Processing" | "Running" | "Deprovisioning" | "Stopped" | "Failed";
  active: boolean;
  /** Reads of this revision, once the app is provisioned, before it is ready. */
  readsUntilReady: number;
  reads: number;
};

/** An app the fake holds. */
type StoredApp = {
  readonly resourceGroup: string;
  readonly name: string;
  /** The last PUT's body, as sent. */
  body: JsonRecord;
  provisioningState: string;
  /** App or operation reads before the operation in progress ends. */
  readsUntilSettled: number;
  latestRevisionName: string | undefined;
  latestReadyRevisionName: string | undefined;
  readonly revisions: Map<string, StoredRevision>;
};

/** How the fake behaves beyond the defaults. Tests change it between and during runs. */
export type FakeBehaviour = {
  /** App or operation reads after a PUT before the operation ends. */
  provisioningReads: number;
  /** While true, an operation in progress never ends. */
  holdProvisioning: boolean;
  /** How the next operations end on the app. */
  appOutcome: "Succeeded" | "Failed";
  /** Revision reads after the app is provisioned before a new revision is ready. */
  readinessReads: number;
  /** How the next new revisions end. */
  revisionOutcome: "Ready" | "Failed";
  /** A `Retry-After` the next PUT answers with. */
  putRetryAfter: string | undefined;
  /** The origin the operation URLs name, when not the request's own. */
  operationOrigin: string | undefined;
  /** A status the next operations report however the app ends, such as `Failed`. */
  operationStatus: string | undefined;
  /** A status the operation URL answers instead, such as 403. */
  operationRefusal: number | undefined;
  /** The next PUTs apply, then answer 503 as if the answer were lost. */
  lostAnswers: number;
  /** App reads after a PUT that still answer the app as it was before the PUT. */
  staleReadsAfterPut: number;
  /** Leave `latestRevisionName` out of the app's answers. */
  omitLatestRevisionName: boolean;
  /** Answer revisions' `runningState` as `null`. */
  omitRunningState: boolean;
  /** Answer a PUT without an operation URL. */
  omitOperationHeader: boolean;
  /** Keep `latestReadyRevisionName` on the previous revision when a new one becomes ready. */
  holdReadyName: boolean;
  /** Canned answers for the next PUTs, sent instead of applying them. */
  writeAnswers: Array<{
    readonly status: number;
    readonly code: string;
    readonly message: string;
    readonly retryAfter?: string;
  }>;
  /** Canned answers for the next requests of any kind, sent before handling them. */
  throttles: Array<{ readonly status: number; readonly retryAfter: string | undefined }>;
  /** Answers 429 with this `Retry-After` once, on the read that would make a revision ready. */
  slowReadyRead: string | undefined;
  /** Runs before each request is handled, with the request and its index from 0. */
  beforeRequest: ((request: ReceivedRequest, index: number) => void) | undefined;
};

/** A managed environment the fake holds. */
export type FakeEnvironment = {
  readonly resourceGroup: string;
  readonly name: string;
  readonly location: string;
};

/** The fake's settings. */
export type FakeArmSettings = {
  readonly subscriptionId: string;
  /** The only bearer token the fake accepts. */
  readonly token: string;
  readonly environments: ReadonlyArray<FakeEnvironment>;
};

/** What a test reads back from an app. */
export type HeldApp = {
  readonly provisioningState: string;
  readonly latestRevisionName: string | undefined;
  readonly latestReadyRevisionName: string | undefined;
  readonly tags: JsonRecord;
  /** The first container as the last write left it. */
  readonly container: JsonRecord;
};

function armError(status: number, code: string, message: string): FakeResponse {
  return { status, body: { error: { code, message } }, headers: {} };
}

function ok(status: number, body: Schema.Json, headers: Readonly<Record<string, string>> = {}): FakeResponse {
  return { status, body, headers };
}

function recordAt(value: JsonRecord, key: string): JsonRecord {
  const found = value[key];
  return isJsonRecord(found) ? found : {};
}

function stringAt(value: JsonRecord, key: string): string | undefined {
  const found = value[key];
  return Predicate.isString(found) ? found : undefined;
}

function templateOf(body: JsonRecord): JsonRecord {
  return recordAt(recordAt(body, "properties"), "template");
}

function containersOf(body: JsonRecord): ReadonlyArray<JsonRecord> {
  const containers = templateOf(body).containers;
  return isJsonRecordArray(containers) ? containers : [];
}

function firstContainer(body: JsonRecord): JsonRecord {
  return containersOf(body)[0] ?? {};
}

/** A template without its revision suffix, to tell whether its revisioned content changed. */
function revisionedContent(template: JsonRecord): string {
  const { revisionSuffix: _suffix, ...content } = template;
  return JSON.stringify(content);
}

/**
 * An in-memory ARM.
 *
 * @param settings - The subscription, the accepted token and the environments that exist.
 * @returns The handler, the requests it received, its behaviour, and accessors for its state.
 */
export function makeFakeArm(settings: FakeArmSettings) {
  const apps = new Map<string, StoredApp>();
  const operations = new Map<string, { readonly key: string; readonly forced: string | undefined }>();
  const received: ReceivedRequest[] = [];
  const behaviour: FakeBehaviour = {
    provisioningReads: 2,
    holdProvisioning: false,
    appOutcome: "Succeeded",
    readinessReads: 1,
    revisionOutcome: "Ready",
    putRetryAfter: undefined,
    operationOrigin: undefined,
    operationStatus: undefined,
    operationRefusal: undefined,
    omitLatestRevisionName: false,
    omitRunningState: false,
    omitOperationHeader: false,
    holdReadyName: false,
    staleReadsAfterPut: 0,
    lostAnswers: 0,
    writeAnswers: [],
    throttles: [],
    slowReadyRead: undefined,
    beforeRequest: undefined,
  };
  let sequence = 0;
  /** The app as it was before the last PUT, while `staleReadsAfterPut` reads remain. */
  let stale: { readonly answer: Schema.Json; reads: number } | undefined;
  const prefix = `/subscriptions/${settings.subscriptionId}/`.toLowerCase();
  const key = (resourceGroup: string, name: string) => `${resourceGroup}/${name}`.toLowerCase();
  const appId = (app: StoredApp) =>
    `/subscriptions/${settings.subscriptionId}/resourceGroups/${app.resourceGroup}/providers/Microsoft.App/containerApps/${app.name}`;

  /** One read of the app or its operation: the operation in progress moves a read closer to its end. */
  const advance = (app: StoredApp) => {
    if (app.provisioningState !== "InProgress" || behaviour.holdProvisioning) return;
    app.readsUntilSettled -= 1;
    if (app.readsUntilSettled > 0) return;
    app.provisioningState = behaviour.appOutcome;
    // A failed operation can leave its new revision failed too, judged apart from the app.
    const latest =
      app.latestRevisionName === undefined ? undefined : app.revisions.get(app.latestRevisionName);
    if (
      behaviour.appOutcome === "Failed" &&
      behaviour.revisionOutcome === "Failed" &&
      latest?.provisioningState === "Provisioning"
    ) {
      Object.assign(latest, {
        provisioningState: "Failed",
        healthState: "Unhealthy",
        runningState: "Failed",
      });
    }
  };

  /** Makes a revision ready, as the label recording shows: the previous one starts deprovisioning. */
  const becomeReady = (app: StoredApp, revision: StoredRevision) => {
    const previous =
      app.latestReadyRevisionName === undefined ? undefined : app.revisions.get(app.latestReadyRevisionName);
    if (previous !== undefined && previous !== revision) previous.runningState = "Deprovisioning";
    Object.assign(revision, {
      provisioningState: "Provisioned",
      healthState: "Healthy",
      runningState: "Running",
      active: true,
    });
    if (!behaviour.holdReadyName) app.latestReadyRevisionName = revision.name;
  };

  const renderApp = (app: StoredApp) => {
    const properties = recordAt(app.body, "properties");
    const configuration = recordAt(properties, "configuration");
    const latest = behaviour.omitLatestRevisionName
      ? {}
      : { latestRevisionName: app.latestRevisionName ?? null };
    return {
      id: appId(app),
      name: app.name,
      type: "Microsoft.App/containerApps",
      location: (stringAt(app.body, "location") ?? "").toLowerCase().replaceAll(" ", ""),
      tags: app.body.tags ?? null,
      identity: app.body.identity ?? { type: "None" },
      kind: app.body.kind ?? null,
      managedBy: app.body.managedBy ?? null,
      properties: {
        provisioningState: app.provisioningState,
        runningStatus: "Running",
        workloadProfileName: "Consumption",
        managedEnvironmentId: properties.environmentId ?? null,
        environmentId: properties.environmentId ?? null,
        networking: properties.networking ?? null,
        ...latest,
        latestReadyRevisionName: app.latestReadyRevisionName ?? null,
        configuration: {
          secrets: null,
          dapr: null,
          runtime: null,
          service: null,
          ...configuration,
          // `test_containerapp_registry_identity_user.yaml`: an identity registry echoes empty credentials.
          registries: isJsonRecordArray(configuration.registries)
            ? configuration.registries.map((registry) => ({
                ...registry,
                username: "",
                passwordSecretRef: "",
              }))
            : null,
          // The label recording's ingress, with the defaults Azure fills in around what was set.
          ingress: isJsonRecord(configuration.ingress)
            ? {
                fqdn: `${app.name}.example.azurecontainerapps.io`,
                exposedPort: 0,
                transport: "Auto",
                traffic: [{ weight: 100, latestRevision: true }],
                allowInsecure: false,
                clientCertificateMode: null,
                ...recordAt(configuration, "ingress"),
              }
            : null,
          maxInactiveRevisions: 100,
          identitySettings: configuration.identitySettings ?? [],
        },
        template: {
          revisionSuffix: null,
          terminationGracePeriodSeconds: null,
          initContainers: null,
          volumes: null,
          serviceBinds: null,
          ...templateOf(app.body),
          // `test_containerapp_scale_update.yaml`: Azure fills in the scale's KEDA timings.
          scale: isJsonRecord(templateOf(app.body).scale)
            ? {
                cooldownPeriod: 300,
                pollingInterval: 30,
                rules: null,
                ...recordAt(templateOf(app.body), "scale"),
              }
            : null,
          // The recordings show `imageType` on each container, and the ephemeral storage Azure
          // derives from the CPU, which no request sets.
          containers: containersOf(app.body).map((container) => {
            const echoed = { ...container, imageType: "ContainerImage" };
            return isJsonRecord(container.resources)
              ? { ...echoed, resources: { ...recordAt(container, "resources"), ephemeralStorage: "2Gi" } }
              : echoed;
          }),
        },
      },
    };
  };

  const renderRevision = (app: StoredApp, revision: StoredRevision) => ({
    id: `${appId(app)}/revisions/${revision.name}`,
    name: revision.name,
    type: "Microsoft.App/containerApps/revisions",
    properties: {
      active: revision.active,
      trafficWeight: revision.name === app.latestReadyRevisionName ? 100 : 0,
      healthState: revision.healthState,
      provisioningState: revision.provisioningState,
      runningState: behaviour.omitRunningState ? null : revision.runningState,
      replicas: revision.active ? 1 : 0,
      provisioningError:
        revision.provisioningState === "Failed" ? "The container exited during startup." : null,
    },
  });

  const getRevision = (app: StoredApp, name: string): FakeResponse => {
    const revision = app.revisions.get(name);
    if (revision === undefined)
      return armError(404, "ContainerAppRevisionNotFound", `Revision '${name}' was not found.`);
    if (app.provisioningState === "Succeeded" && revision.provisioningState === "Provisioning") {
      if (revision.readsUntilReady <= 1 && behaviour.slowReadyRead !== undefined) {
        const retryAfter = behaviour.slowReadyRead;
        behaviour.slowReadyRead = undefined;
        return {
          ...armError(429, "TooManyRequests", "Try again later."),
          headers: { "retry-after": retryAfter },
        };
      }
      revision.readsUntilReady -= 1;
      if (revision.readsUntilReady <= 0) {
        if (behaviour.revisionOutcome === "Ready") becomeReady(app, revision);
        else
          Object.assign(revision, {
            provisioningState: "Failed",
            healthState: "Unhealthy",
            runningState: "Failed",
          });
      }
    }
    revision.reads += 1;
    return ok(200, renderRevision(app, revision));
  };

  const putApp = (request: FakeRequest, resourceGroup: string, name: string): FakeResponse => {
    const body = request.body;
    if (body === undefined || !isJsonRecord(body) || stringAt(body, "location") === undefined) {
      return armError(
        400,
        "InvalidRequestContent",
        "The request content is not a container app with a location."
      );
    }
    const canned = behaviour.writeAnswers.shift();
    if (canned !== undefined) {
      const refused = armError(canned.status, canned.code, canned.message);
      return canned.retryAfter === undefined
        ? refused
        : { ...refused, headers: { "retry-after": canned.retryAfter } };
    }
    const existing = apps.get(key(resourceGroup, name));
    if (existing !== undefined && behaviour.staleReadsAfterPut > 0) {
      stale = { answer: renderApp(existing), reads: behaviour.staleReadsAfterPut };
    }
    if (existing?.provisioningState === "InProgress") {
      return armError(
        409,
        "ContainerAppOperationInProgress",
        `Operation in progress on container app '${name}'.`
      );
    }
    const app: StoredApp = existing ?? {
      resourceGroup,
      name,
      body,
      provisioningState: "InProgress",
      readsUntilSettled: 0,
      latestRevisionName: undefined,
      latestReadyRevisionName: undefined,
      revisions: new Map(),
    };
    const template = templateOf(body);
    const suffix = stringAt(template, "revisionSuffix") ?? "";
    const changed =
      existing === undefined || revisionedContent(templateOf(existing.body)) !== revisionedContent(template);
    app.body = body;
    app.provisioningState = "InProgress";
    app.readsUntilSettled = behaviour.provisioningReads;
    if (changed || (suffix !== "" && !app.revisions.has(`${name}--${suffix}`))) {
      sequence += 1;
      const revision = `${name}--${suffix === "" ? String(sequence).padStart(7, "0") : suffix}`;
      app.revisions.set(revision, {
        name: revision,
        provisioningState: "Provisioning",
        healthState: "None",
        runningState: "Processing",
        active: false,
        readsUntilReady: behaviour.readinessReads,
        reads: 0,
      });
      app.latestRevisionName = revision;
    }
    apps.set(key(resourceGroup, name), app);
    sequence += 1;
    const operation = String(sequence);
    operations.set(operation, { key: key(resourceGroup, name), forced: behaviour.operationStatus });
    const origin = behaviour.operationOrigin ?? request.origin;
    const operationUrl = `${origin}/subscriptions/${settings.subscriptionId}/providers/Microsoft.App/locations/westeurope/containerappOperationStatuses/${operation}?api-version=${API_VERSION}`;
    const retryAfter = behaviour.putRetryAfter;
    behaviour.putRetryAfter = undefined;
    const operationHeader = behaviour.omitOperationHeader ? {} : { "azure-asyncoperation": operationUrl };
    const headers =
      retryAfter === undefined ? operationHeader : { ...operationHeader, "retry-after": retryAfter };
    if (behaviour.lostAnswers > 0) {
      behaviour.lostAnswers -= 1;
      return armError(503, "ServiceUnavailable", "The answer was lost.");
    }
    return ok(existing === undefined ? 201 : 200, renderApp(app), headers);
  };

  const getOperation = (id: string): FakeResponse => {
    if (behaviour.operationRefusal !== undefined)
      return armError(behaviour.operationRefusal, "AuthorizationFailed", "No access.");
    const operation = operations.get(id);
    const app = operation === undefined ? undefined : apps.get(operation.key);
    if (operation === undefined || app === undefined)
      return armError(404, "OperationNotFound", "No such operation.");
    advance(app);
    const status =
      app.provisioningState === "InProgress" ? "InProgress" : (operation.forced ?? app.provisioningState);
    return ok(200, {
      id,
      name: id,
      status,
      error:
        status === "Failed"
          ? { code: "ContainerAppProvisioningFailed", message: "The operation failed." }
          : null,
    });
  };

  /** Answers one request. */
  const handle = (request: FakeRequest): FakeResponse => {
    const entry: ReceivedRequest = {
      method: request.method,
      origin: request.origin,
      path: request.path,
      body: request.body,
      at: request.at,
      authorized: request.authorization === `Bearer ${settings.token}`,
    };
    behaviour.beforeRequest?.(entry, received.length);
    received.push(entry);
    if (!entry.authorized) return armError(401, "InvalidAuthenticationToken", "The access token is invalid.");
    const throttle = behaviour.throttles.shift();
    if (throttle !== undefined) {
      const answer = armError(
        throttle.status,
        throttle.status === 429 ? "TooManyRequests" : "InternalServerError",
        "Try again later."
      );
      return throttle.retryAfter === undefined
        ? answer
        : { ...answer, headers: { "retry-after": throttle.retryAfter } };
    }
    if (request.apiVersion !== API_VERSION)
      return armError(400, "InvalidApiVersionParameter", "The api-version is invalid.");
    if (!request.path.toLowerCase().startsWith(prefix))
      return armError(404, "SubscriptionNotFound", "No such subscription.");
    const segments = request.path.slice(prefix.length).split("/");
    const lower = segments.map((segment) => segment.toLowerCase());
    if (lower[3] === "locations" || lower[2] === "locations") return getOperation(segments.at(-1) ?? "");
    const [, resourceGroup = "", , , type = "", name = "", , revision] = segments;
    const app = apps.get(key(resourceGroup, name));
    const route = `${request.method} ${lower[4] ?? ""}${segments.length === 8 ? "/revisions" : ""}`;
    switch (route) {
      case "GET managedenvironments": {
        const environment = settings.environments.find(
          (candidate) => key(candidate.resourceGroup, candidate.name) === key(resourceGroup, name)
        );
        return environment === undefined
          ? armError(404, "ResourceNotFound", `The Resource '${type}/${name}' was not found.`)
          : ok(200, {
              id: `/subscriptions/${settings.subscriptionId}/resourceGroups/${environment.resourceGroup}/providers/Microsoft.App/managedEnvironments/${environment.name}`,
              name: environment.name,
              location: environment.location,
            });
      }
      case "GET containerapps":
        if (stale !== undefined && stale.reads > 0) {
          stale.reads -= 1;
          return ok(200, stale.answer);
        }
        if (app === undefined)
          return armError(
            404,
            "ResourceNotFound",
            `The Resource 'Microsoft.App/containerApps/${name}' was not found.`
          );
        advance(app);
        return ok(200, renderApp(app));
      case "PUT containerapps":
        return putApp(request, resourceGroup, name);
      case "GET containerapps/revisions":
        return app === undefined
          ? armError(404, "ResourceNotFound", "No such app.")
          : getRevision(app, revision ?? "");
      default:
        return armError(404, "NoRouteFound", `No route for ${request.method} ${request.path}.`);
    }
  };

  return {
    handle,
    behaviour,
    /** Every request received, in order. */
    received,
    /** The PUTs received, in order. */
    writes: () => received.filter((request) => request.method === "PUT"),
    /** An app as the fake holds it, without advancing it. */
    app: (resourceGroup: string, name: string): Option.Option<HeldApp> =>
      Option.map(Option.fromNullishOr(apps.get(key(resourceGroup, name))), (app) => ({
        provisioningState: app.provisioningState,
        latestRevisionName: app.latestRevisionName,
        latestReadyRevisionName: app.latestReadyRevisionName,
        tags: recordAt(app.body, "tags"),
        container: firstContainer(app.body),
      })),
    /** How often a revision was read. */
    revisionReads: (resourceGroup: string, name: string, revision: string) =>
      apps.get(key(resourceGroup, name))?.revisions.get(revision)?.reads ?? 0,
    /** Starts an operation on the app, as another run's write in flight would, with no new revision. */
    startOperation: (resourceGroup: string, name: string) => {
      const app = apps.get(key(resourceGroup, name));
      if (app === undefined) return;
      app.provisioningState = "InProgress";
      app.readsUntilSettled = behaviour.provisioningReads;
    },
    /** Merges `fields` into the app's properties, as an edit outside the deploy would; `null` removes one. */
    editAppProperties: (resourceGroup: string, name: string, fields: JsonRecord) => {
      const app = apps.get(key(resourceGroup, name));
      if (app !== undefined)
        app.body = { ...app.body, properties: { ...recordAt(app.body, "properties"), ...fields } };
    },
    /** Merges `fields` into the app's configuration. */
    editAppConfiguration: (resourceGroup: string, name: string, fields: JsonRecord) => {
      const app = apps.get(key(resourceGroup, name));
      if (app === undefined) return;
      const properties = recordAt(app.body, "properties");
      app.body = {
        ...app.body,
        properties: { ...properties, configuration: { ...recordAt(properties, "configuration"), ...fields } },
      };
    },
    /** Adds tags to the app, as Azure Policy would. */
    editAppTags: (resourceGroup: string, name: string, tags: JsonRecord) => {
      const app = apps.get(key(resourceGroup, name));
      if (app !== undefined) app.body = { ...app.body, tags: { ...recordAt(app.body, "tags"), ...tags } };
    },
    /** Sets fields of the app's first container, as an edit outside the deploy would. */
    editAppContainer: (resourceGroup: string, name: string, fields: JsonRecord) => {
      const app = apps.get(key(resourceGroup, name));
      if (app === undefined) return;
      const properties = recordAt(app.body, "properties");
      const template = templateOf(app.body);
      app.body = {
        ...app.body,
        properties: {
          ...properties,
          template: { ...template, containers: [{ ...firstContainer(app.body), ...fields }] },
        },
      };
    },
    /** Sets a revision's states, such as a ready revision that fails at runtime. */
    setRevision: (
      resourceGroup: string,
      name: string,
      revision: string,
      state: Partial<Omit<StoredRevision, "name" | "reads">>
    ) => {
      const found = apps.get(key(resourceGroup, name))?.revisions.get(revision);
      if (found !== undefined) Object.assign(found, state);
    },
    /** Places an app no deploy of this run created, settled, with one ready revision. */
    seedApp: (resourceGroup: string, name: string, body: JsonRecord & { readonly location: string }) => {
      sequence += 1;
      const revision: StoredRevision = {
        name: `${name}--${String(sequence).padStart(7, "0")}`,
        provisioningState: "Provisioned",
        healthState: "Healthy",
        runningState: "Running",
        active: true,
        readsUntilReady: 0,
        reads: 0,
      };
      apps.set(key(resourceGroup, name), {
        resourceGroup,
        name,
        body,
        provisioningState: "Succeeded",
        readsUntilSettled: 0,
        latestRevisionName: revision.name,
        latestReadyRevisionName: revision.name,
        revisions: new Map([[revision.name, revision]]),
      });
    },
  };
}

/** An in-memory ARM. */
export type FakeArm = ReturnType<typeof makeFakeArm>;

const decodeJsonText = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Json));

/**
 * Answers a request whose body is JSON text, as a web `Response`.
 *
 * @param arm - The fake.
 * @param request - The request, with its body as text, empty for none.
 * @returns The answer.
 */
export function answerRequest(
  arm: FakeArm,
  request: Omit<FakeRequest, "body"> & { readonly body: string }
): Response {
  const answer = arm.handle({
    ...request,
    body: request.body === "" ? undefined : Option.getOrUndefined(decodeJsonText(request.body)),
  });
  return new Response(
    answer.body === undefined || answer.body === null ? null : JSON.stringify(answer.body),
    {
      status: answer.status,
      headers: { "content-type": "application/json", ...answer.headers },
    }
  );
}

/**
 * Serves a fake ARM as the `HttpClient` every request goes through.
 *
 * @param arm - The fake.
 * @returns The layer.
 */
export function fakeArmLayer(arm: FakeArm): Layer.Layer<HttpClient.HttpClient> {
  return Layer.succeed(
    HttpClient.HttpClient,
    HttpClient.make((request, url) =>
      Effect.map(Clock.currentTimeMillis, (at) =>
        HttpClientResponse.fromWeb(
          request,
          answerRequest(arm, {
            method: request.method,
            origin: url.origin,
            path: decodeURIComponent(url.pathname),
            apiVersion: url.searchParams.get("api-version") ?? undefined,
            authorization: request.headers.authorization,
            body: request.body._tag === "Uint8Array" ? new TextDecoder().decode(request.body.body) : "",
            at,
          })
        )
      )
    )
  );
}
