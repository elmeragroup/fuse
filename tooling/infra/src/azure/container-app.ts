/**
 * An Azure Container App (`Microsoft.App/containerApps`) as a resource.
 *
 * The provider owns the whole app. A write, create or update alike, is one PUT of everything the
 * props state, so the app ends as exactly that: a setting the props leave out is removed, and the
 * plan lists it as a removal. Adopting a foreign app replaces it in the same way. Tags are the one
 * exception: the tool manages the tags the props state and its three ownership tags, and keeps every
 * other tag as the live app has it, because Azure Policy commonly writes tags onto resources. A tag
 * removed from the props therefore stays on the app.
 *
 * A reconcile reads the app and its latest revision, checks ownership, and writes only when the PUT
 * would change something. ARM gives no precondition on the PUT, so the tool assumes a single writer
 * per app: a gap remains between the ownership read and the write, which callers close by running
 * one deploy at a time (a CI concurrency group does). A write that Container Apps refuses as busy, or
 * whose answer leaves its effect unknown, is never replayed blind: the reconcile reads the app again,
 * checks ownership again, and only then decides whether to write.
 *
 * One serving rule decides when the app serves, after a write, on a run that writes nothing, and
 * whether a failed revision needs a repair. The app serves when ARM reports it provisioned, it names
 * a latest revision that is also its latest ready one, and that revision reads active and healthy
 * and not stopped. After a write that rolls a revision, the serving revision must be a new one. A
 * latest revision that failed, while the template is unchanged, is repaired by a PUT with a one-off
 * revision suffix; otherwise Azure names every revision.
 *
 * The provider tags what it writes with its owner's stack, stage and logical id. An app with the
 * desired name but without those tags is foreign.
 */

import * as Clock from "effect/Clock";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Schedule from "effect/Schedule";
import * as Schema from "effect/Schema";

import { foreignResource } from "../core/resource.ts";
import type {
  Applied,
  Change,
  Converged,
  Diff,
  Fact,
  ForeignPolicy,
  ForeignResource,
  Owner,
  Provider,
  Resource,
} from "../core/resource.ts";
import { done, pending, waitUntil } from "../core/wait.ts";
import type { WaitBound, WaitTimedOut } from "../core/wait.ts";
import { ArmClient, makeArmPath } from "./arm-client.ts";
import type { ArmError, ArmPath, InvalidArmPath, WriteAccepted } from "./arm-client.ts";
import {
  createBody,
  FAILED_APP_STATES,
  ObservedApp,
  ObservedRevision,
  ownershipOf,
  planWrite,
  revisionFailed,
} from "./container-app-fields.ts";
import type { AppResource, ContainerAppProps, RevisionResource } from "./container-app-fields.ts";
import { AzureCredentials } from "./credentials.ts";

export type {
  ContainerAppConfiguration,
  ContainerAppContainer,
  ContainerAppEnvironmentVar,
  ContainerAppProbe,
  ContainerAppProps,
  ContainerAppsIdentity,
  ContainerAppTemplate,
} from "./container-app-fields.ts";

/** The Container Apps API version every call uses. */
const API_VERSION = "2026-07-01";

/** The resource kind, for reports and errors. */
const KIND = "Azure.ContainerApp";

/** How long a write's operation may take. */
const OPERATION_BOUND: WaitBound = { interval: Duration.seconds(10), timeout: Duration.minutes(10) };

/** How long the app may take to serve after the operation. */
const SERVING_BOUND: WaitBound = { interval: Duration.seconds(10), timeout: Duration.minutes(10) };

/** How long a write may keep meeting a busy app or an unknown outcome before the deploy gives up. */
const WRITE_TIMEOUT = Duration.minutes(5);

/** How long the reconcile waits before it reads the app again after a busy or unknown write. */
const WRITE_INTERVAL = Duration.seconds(10);

/** The 409 codes Container Apps answers while another operation provisions the app or holds its lock. */
const BUSY_CODES = new Set(["ContainerAppOperationInProgress", "ContainerAppLockConflict"]);

/** Revision running states of a revision that does not serve: `Deprovisioning` and `Stopped` are recorded in `test_containerapp_revision_label_e2e.yaml`, `Degraded` is in the SDK's enum. */
const STOPPED_STATES = new Set(["Stopped", "Degraded", "Deprovisioning", "Deprovisioned"]);

/** The app and its latest revision, as read. */
export type ObservedContainerApp = {
  readonly app: AppResource;
  readonly revision: Option.Option<RevisionResource>;
};

/** The app and the revision that the serving rule passed. */
export type ServingContainerApp = {
  readonly name: string;
  readonly app: AppResource;
  readonly revision: RevisionResource;
};

/** An operation on the app ended without its result. */
export class ProvisioningFailed extends Schema.TaggedError<ProvisioningFailed>()("ProvisioningFailed", {
  message: Schema.String,
  app: Schema.String,
  /** ARM's message text for the failure, unbounded and unscrubbed, or empty. */
  armMessage: Schema.String,
}) {}

/** The app's latest revision failed. */
export class RevisionFailed extends Schema.TaggedError<RevisionFailed>()("RevisionFailed", {
  message: Schema.String,
  revision: Schema.String,
  /** ARM's `provisioningError` for the revision, unbounded and unscrubbed, or empty. */
  armMessage: Schema.String,
}) {}

/** The app did not serve within the bound. */
export class RevisionNotServing extends Schema.TaggedError<RevisionNotServing>()("RevisionNotServing", {
  message: Schema.String,
  lastState: Schema.String,
}) {}

/** The app stayed busy, or its writes kept getting answers of unknown effect, past the bound. */
export class ContainerAppBusy extends Schema.TaggedError<ContainerAppBusy>()("ContainerAppBusy", {
  message: Schema.String,
  app: Schema.String,
}) {}

/** Every failure of the provider. */
export type ContainerAppError =
  | ArmError
  | InvalidArmPath
  | ProvisioningFailed
  | RevisionFailed
  | RevisionNotServing
  | ContainerAppBusy
  | WaitTimedOut;

/** Where the serving rule found the app. */
type ServingState =
  | { readonly _tag: "Serving" }
  /** Not serving yet; `why` names the field that held it back. */
  | { readonly _tag: "Starting"; readonly why: string };

/** The fields the serving rule read, for a message that diagnoses a live run on its own. */
function snapshot(app: AppResource, revision: Option.Option<RevisionResource>): string {
  const p = app.properties;
  const named = (value: string | null | undefined) =>
    value === undefined || value === null ? "missing" : JSON.stringify(value);
  const appPart = `app provisioningState ${named(p?.provisioningState)}, latestRevisionName ${named(p?.latestRevisionName)}, latestReadyRevisionName ${named(p?.latestReadyRevisionName)}`;
  return Option.match(revision, {
    onNone: () => appPart,
    onSome: (found) => {
      const r = found.properties;
      return `${appPart}; revision ${JSON.stringify(found.name)} provisioningState ${named(r?.provisioningState)}, healthState ${named(r?.healthState)}, runningState ${named(r?.runningState)}, active ${String(r?.active ?? "missing")}`;
    },
  });
}

/**
 * The serving rule. The app serves when ARM reports it provisioned, it reads back as the write left
 * it, it names a latest revision that is also its latest ready one, and that revision reads active,
 * healthy and running. A missing field means the app does not serve yet; nothing falls back to
 * another field. Recorded responses show an app `Succeeded` whose `latestReadyRevisionName` still
 * names the previous revision for a while after an update (`test_containerapp_revision_label_e2e.yaml`),
 * which is why the two names must match.
 */
function servingState(
  app: AppResource,
  revision: Option.Option<RevisionResource>,
  bodyChanges: ReadonlyArray<Change>
): ServingState {
  const p = app.properties;
  const state = (why: string): ServingState => ({
    _tag: "Starting",
    why: `${why} (${snapshot(app, revision)})`,
  });
  if (p?.provisioningState !== "Succeeded") return state("provisioningState was not Succeeded");
  const [differs] = bodyChanges;
  if (differs !== undefined)
    return state(`the app read back still differed from the write at ${differs.path}`);
  const latest = p.latestRevisionName;
  if (latest === undefined || latest === null) return state("latestRevisionName was missing");
  if (Option.isNone(revision) || revision.value.name !== latest)
    return state(`revision ${latest} was not found`);
  const r = revision.value.properties;
  if (p.latestReadyRevisionName !== latest)
    return state("latestReadyRevisionName did not match latestRevisionName");
  if (r?.active !== true) return state("the revision was not active");
  if (r.healthState !== "Healthy") return state("healthState was not Healthy");
  if (r.runningState === undefined || r.runningState === null) return state("runningState was missing");
  if (STOPPED_STATES.has(r.runningState)) return state(`runningState was ${r.runningState}`);
  return { _tag: "Serving" };
}

/** What the plan lists: the write plan's changes. */
function diffApp(props: ContainerAppProps, owner: Owner, observed: ObservedContainerApp): Diff {
  const [first, ...rest] = planWrite(props, owner, observed.app, observed.revision, "repair").changes;
  return first === undefined ? { _tag: "NoChange" } : { _tag: "Changes", changes: [first, ...rest] };
}

/** The path of the app `props` names. */
const appPath = Effect.fnUntraced(function* (props: ContainerAppProps) {
  const { subscriptionId } = yield* AzureCredentials;
  return yield* Effect.fromResult(
    makeArmPath([
      "subscriptions",
      subscriptionId,
      "resourceGroups",
      props.resourceGroup,
      "providers",
      "Microsoft.App",
      "containerApps",
      props.name,
    ])
  );
});

/** Reads the app and the latest revision it names. */
const readApp = Effect.fnUntraced(function* (path: ArmPath) {
  const arm = yield* ArmClient;
  const app = yield* arm.get(path, API_VERSION, ObservedApp);
  if (app === undefined) return undefined;
  const latest = app.properties?.latestRevisionName;
  if (latest === undefined || latest === null)
    return { app, revision: Option.none() } satisfies ObservedContainerApp;
  const revisionPath = yield* Effect.fromResult(makeArmPath([...path.segments, "revisions", latest]));
  const revision = yield* arm.get(revisionPath, API_VERSION, ObservedRevision);
  return { app, revision: Option.fromNullishOr(revision) } satisfies ObservedContainerApp;
});

/**
 * A write the reconcile reads the app again before repeating: a busy refusal, or an answer of unknown
 * effect, with the delay the answer asked for.
 */
type WriteAgain = {
  readonly _tag: "WriteAgain";
  readonly reason: string;
  readonly wait: Option.Option<Duration.Duration>;
};

/** What a write step did, the operation it started, and the revision it must replace. */
type Written = {
  readonly applied: Applied;
  readonly accepted: Option.Option<WriteAccepted>;
  /** The latest revision before a write that rolls one, which the serving revision must not be. */
  readonly replaces: Option.Option<string>;
};

function waitOf(retryAfterMillis: number | undefined): Option.Option<Duration.Duration> {
  return Option.map(Option.fromNullishOr(retryAfterMillis), Duration.millis);
}

/** Reads the app, checks ownership, and PUTs the write plan's body when it would change something. */
const writeStep = Effect.fnUntraced(function* (
  props: ContainerAppProps,
  owner: Owner,
  foreign: ForeignPolicy,
  path: ArmPath,
  sent: Ref.Ref<Option.Option<Omit<Written, "accepted">>>
) {
  const arm = yield* ArmClient;
  const current = yield* readApp(path);
  /**
   * Sends one PUT. A PUT that was accepted, or whose answer left its effect unknown, is recorded as
   * sent, since it may have landed; a busy refusal applied nothing.
   */
  const send = (body: Schema.JsonObject, write: Omit<Written, "accepted">) =>
    arm.put(path, API_VERSION, body).pipe(
      Effect.tap(() => Ref.set(sent, Option.some(write))),
      Effect.catchTags({
        ArmRequestFailed: (error): Effect.Effect<never, ArmError | WriteAgain> =>
          error.status === 409 && BUSY_CODES.has(error.code)
            ? Effect.fail({
                _tag: "WriteAgain",
                reason: `the app was busy (${error.code})`,
                wait: waitOf(error.retryAfterMillis),
              })
            : Effect.fail(error),
        ArmWriteUncertain: (error) =>
          Ref.update(sent, (earlier) => Option.orElse(earlier, () => Option.some(write))).pipe(
            Effect.andThen(
              Effect.fail<WriteAgain>({
                _tag: "WriteAgain",
                reason: error.message,
                wait: waitOf(error.retryAfterMillis),
              })
            )
          ),
      })
    );
  if (current === undefined) {
    const created = { applied: "Created", replaces: Option.none() } as const;
    const accepted = yield* send(createBody(props, owner), created);
    return { ...created, accepted: Option.some(accepted) } satisfies Written;
  }
  const ownership = ownershipOf(owner, current.app.tags);
  if (ownership._tag === "Foreign" && foreign === "refuse")
    return yield* foreignResource(KIND, props.name, ownership.reason);
  const now = yield* Clock.currentTimeMillis;
  const plan = planWrite(props, owner, current.app, current.revision, `repair-${now.toString(36)}`);
  if (plan.changes.length === 0) {
    // A PUT an earlier attempt sent may have landed although its answer was lost: then this run wrote.
    const earlier = yield* Ref.get(sent);
    return Option.match(earlier, {
      onNone: (): Written => ({ applied: "Unchanged", accepted: Option.none(), replaces: Option.none() }),
      onSome: (write): Written => ({ ...write, accepted: Option.none() }),
    });
  }
  const latest = Option.fromNullishOr(current.app.properties?.latestRevisionName);
  const updated = { applied: "Updated", replaces: plan.rolls ? latest : Option.none() } as const;
  const accepted = yield* send(plan.body, updated);
  return { ...updated, accepted: Option.some(accepted) } satisfies Written;
});

/**
 * Writes when needed. A busy or uncertain write repeats the whole step, read and ownership check
 * first, after the delay its answer asked for or `WRITE_INTERVAL`, within `WRITE_TIMEOUT`.
 */
const write = Effect.fnUntraced(function* (
  props: ContainerAppProps,
  owner: Owner,
  foreign: ForeignPolicy,
  path: ArmPath
) {
  const deadline = (yield* Clock.currentTimeMillis) + Duration.toMillis(WRITE_TIMEOUT);
  const last = yield* Ref.make("");
  const sent = yield* Ref.make(Option.none<Omit<Written, "accepted">>());
  const busy = (message: string) => new ContainerAppBusy({ message, app: props.name });
  const schedule = Schedule.spaced(WRITE_INTERVAL).pipe(
    Schedule.setInputType<WriteAgain | ArmError | InvalidArmPath | ForeignResource | ContainerAppBusy>(),
    Schedule.modifyDelay(({ input, duration }) =>
      Effect.succeed(input._tag === "WriteAgain" ? Option.getOrElse(input.wait, () => duration) : duration)
    )
  );
  return yield* writeStep(props, owner, foreign, path, sent).pipe(
    Effect.catchTag("WriteAgain", (again) =>
      Effect.gen(function* () {
        yield* Ref.set(last, again.reason);
        const delay = Option.getOrElse(again.wait, () => WRITE_INTERVAL);
        if ((yield* Clock.currentTimeMillis) + Duration.toMillis(delay) > deadline) {
          return yield* busy(
            `The write to container app ${props.name} did not land: ${again.reason}, and Azure asked to wait ${Duration.format(delay)}, past the ${Duration.format(WRITE_TIMEOUT)} bound. A write may have been sent; the next run reads the app and converges from what it finds.`
          );
        }
        yield* Effect.logWarning(
          `The write to container app ${props.name} did not land: ${again.reason}. Reading the app again in ${Duration.format(delay)}.`
        );
        return yield* Effect.fail(again);
      })
    ),
    Effect.retry({ schedule, while: (error) => error._tag === "WriteAgain" }),
    Effect.timeoutOrElse({
      duration: WRITE_TIMEOUT,
      orElse: () =>
        Effect.flatMap(Ref.get(last), (reason) =>
          Effect.fail(
            busy(
              `The write to container app ${props.name} did not land within ${Duration.format(WRITE_TIMEOUT)}; the last attempt: ${reason === "" ? "no answer yet" : reason}. A write may have been sent; the next run reads the app and converges from what it finds.`
            )
          )
        ),
    }),
    Effect.catchTag("WriteAgain", (error) => Effect.fail(busy(error.reason)))
  );
});

/** Follows a write's operation to its end. An operation the caller may not read is left to the serving wait. */
const operationEnded = Effect.fnUntraced(function* (
  props: ContainerAppProps,
  path: ArmPath,
  accepted: WriteAccepted
) {
  if (Option.isNone(accepted.monitor)) return;
  const monitor = accepted.monitor.value;
  const arm = yield* ArmClient;
  const poll = Effect.gen(function* () {
    const state = yield* arm.operation(path, monitor);
    switch (state._tag) {
      case "Succeeded":
      case "Unreadable":
        return done(state._tag);
      case "Failed":
        return yield* new ProvisioningFailed({
          message: `The write to container app ${props.name} ended ${state.status}${state.code === "" ? "" : ` with ${state.code}`}.`,
          app: props.name,
          armMessage: state.armMessage,
        });
      case "Running":
        return pending("the operation was still running", state.retryAfter);
    }
  });
  const ended = yield* waitUntil(
    `the write to container app ${props.name} to finish`,
    poll,
    OPERATION_BOUND,
    accepted.retryAfter
  );
  if (ended === "Unreadable") {
    yield* Effect.logWarning(
      "The operation's status could not be read (401 or 403), so the deploy watches the app instead."
    );
  }
});

/**
 * Waits until the serving rule passes, with a revision other than `replaces` when one was rolled,
 * after the delay `first` the write's answer asked for when no operation carried it.
 */
const serving = Effect.fnUntraced(function* (
  props: ContainerAppProps,
  owner: Owner,
  path: ArmPath,
  replaces: Option.Option<string>,
  first: Option.Option<Duration.Duration>
) {
  const poll = Effect.gen(function* () {
    const observed = yield* readApp(path);
    if (observed === undefined) return pending("the app was not found yet");
    const { app, revision } = observed;
    const appState = app.properties?.provisioningState ?? "missing";
    if (FAILED_APP_STATES.has(appState)) {
      return yield* new ProvisioningFailed({
        message: `Container app ${props.name} provisioning ended ${appState}.`,
        app: props.name,
        armMessage: "",
      });
    }
    const latest = app.properties?.latestRevisionName ?? undefined;
    if (latest !== undefined && Option.contains(replaces, latest)) {
      return pending(
        `latestRevisionName still named the revision the write replaces (${snapshot(app, revision)})`
      );
    }
    if (revisionFailed(revision) && Option.isSome(revision)) {
      return yield* new RevisionFailed({
        message: `Container app ${props.name}: revision ${revision.value.name} failed (${snapshot(app, revision)}).`,
        revision: revision.value.name,
        armMessage: revision.value.properties?.provisioningError ?? "",
      });
    }
    const state = servingState(app, revision, planWrite(props, owner, app, revision, "repair").bodyChanges);
    if (state._tag === "Starting" || Option.isNone(revision))
      return pending(state._tag === "Starting" ? state.why : "no revision");
    return done({ name: props.name, app, revision: revision.value } satisfies ServingContainerApp);
  });
  return yield* waitUntil(`container app ${props.name} to serve`, poll, SERVING_BOUND, first).pipe(
    Effect.catchTag("WaitTimedOut", (timedOut) =>
      Effect.fail(new RevisionNotServing({ message: timedOut.message, lastState: timedOut.lastState }))
    )
  );
});

const reconcile = Effect.fn("ContainerApp.reconcile")(function* (
  props: ContainerAppProps,
  owner: Owner,
  foreign: ForeignPolicy
) {
  yield* Effect.annotateCurrentSpan({ app: props.name });
  const path = yield* appPath(props);
  const written = yield* write(props, owner, foreign, path);
  const accepted = Option.getOrUndefined(written.accepted);
  if (accepted !== undefined) yield* operationEnded(props, path, accepted);
  // Without an operation to follow, the delay the write's answer asked for comes before the first read.
  const first =
    accepted !== undefined && Option.isNone(accepted.monitor) ? accepted.retryAfter : Option.none();
  const served = yield* serving(props, owner, path, written.replaces, first);
  return { applied: written.applied, serving: served } satisfies Converged<ServingContainerApp>;
});

function describeServing(served: ServingContainerApp): ReadonlyArray<Fact> {
  const { app, revision } = served;
  const template = app.properties?.template ?? {};
  const containers = Schema.decodeUnknownOption(
    Schema.Array(
      Schema.Struct({
        name: Schema.String,
        image: Schema.String,
        probes: Schema.optionalKey(
          Schema.NullOr(
            Schema.Array(
              Schema.Struct({
                type: Schema.String,
                httpGet: Schema.optionalKey(
                  Schema.NullOr(Schema.Struct({ path: Schema.String, port: Schema.Int }))
                ),
              })
            )
          )
        ),
      })
    )
  )(template.containers);
  const scale = Schema.decodeUnknownOption(
    Schema.Struct({ minReplicas: Schema.Int, maxReplicas: Schema.Int })
  )(template.scale);
  const list = Option.getOrElse(containers, () => []);
  const probes = list.flatMap((container) =>
    (container.probes ?? []).map((probe) =>
      probe.httpGet === undefined || probe.httpGet === null
        ? `${container.name}: ${probe.type}`
        : `${container.name}: ${probe.type} GET :${String(probe.httpGet.port)}${probe.httpGet.path}`
    )
  );
  return [
    { label: "App", value: served.name },
    { label: "Provisioning", value: app.properties?.provisioningState ?? "not reported" },
    { label: "Latest revision", value: revision.name },
    {
      label: "Image",
      value: list.length === 0 ? "not reported" : list.map((container) => container.image).join(", "),
    },
    {
      label: "Replicas",
      value: Option.match(scale, {
        onNone: () => "not reported",
        onSome: ({ minReplicas, maxReplicas }) => `${String(minReplicas)} to ${String(maxReplicas)}`,
      }),
    },
    { label: "Probes", value: probes.length === 0 ? "none" : probes.join("; ") },
    { label: "Health", value: revision.properties?.healthState ?? "not reported" },
    { label: "Running state", value: revision.properties?.runningState ?? "not reported" },
  ];
}

/** Reads, compares and converges Container Apps. */
const ContainerAppProvider: Provider<
  ContainerAppProps,
  ObservedContainerApp,
  ServingContainerApp,
  ContainerAppError,
  ArmClient | AzureCredentials
> = {
  kind: KIND,
  read: Effect.fnUntraced(function* (props: ContainerAppProps, owner: Owner) {
    const observed = yield* readApp(yield* appPath(props));
    if (observed === undefined) return undefined;
    return { observed, ownership: ownershipOf(owner, observed.app.tags) };
  }),
  diff: diffApp,
  reconcile,
  describe: describeServing,
};

/**
 * A Container App resource. A deploy replaces the app with exactly what `props` state.
 *
 * @param owner - The stack, stage and logical id that own the app.
 * @param props - The desired app.
 * @returns The resource, for `plan` and `deploy`.
 */
export function containerApp(
  owner: Owner,
  props: ContainerAppProps
): Resource<
  ContainerAppProps,
  ObservedContainerApp,
  ServingContainerApp,
  ContainerAppError,
  ArmClient | AzureCredentials
> {
  return { owner, name: props.name, props, provider: ContainerAppProvider };
}
