// The `Tour` owner: the headless component that runs a tour session the consumer's Model holds. It
// applies core's transitions to the `session` prop and hands the next session back in `Changed`,
// and runs every effect core's session leaves out: reading and writing storage, waiting for a
// step's element, and starting tours that are due. The readers below it, `TourPopup`, `TourTarget`,
// `TourBeacon` and `TourAutoStart`, read its session and report the tours they name.
import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Command from "effect/ui/Command";
import * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import * as Subscription from "effect/ui/Subscription";
import * as UiSchema from "effect/ui/UiSchema";

import { tourStepKey } from "@elmeragroup/fuse-core/components/tour/tour-definition";
import { parseTourRecords } from "@elmeragroup/fuse-core/components/tour/tour-records";
import type { TourRecords } from "@elmeragroup/fuse-core/components/tour/tour-records";
import {
  completeTourStep,
  dismissTour,
  endTour,
  failTourStorage,
  nextTourStep,
  pickAutoStartTour,
  previousTourStep,
  receiveTourRecords,
  reconcileTours,
  showPendingStep,
  skipPendingStep,
  startTour,
  tourAutoStartRefusal,
  tourCooldownEndsAt,
  tourRunStep,
} from "@elmeragroup/fuse-core/components/tour/tour-session";
import type {
  TourSessionState,
  TourStartOptions,
  TourTransition,
} from "@elmeragroup/fuse-core/components/tour/tour-session";
import { localTourStorage } from "@elmeragroup/fuse-core/dom/tour/tour-storage";
import type { TourStorage } from "@elmeragroup/fuse-core/dom/tour/tour-storage";
import {
  isMostlyInView,
  queryTourStepElement,
  waitForTourTarget,
} from "@elmeragroup/fuse-core/dom/tour/tour-target-dom";

import {
  TourDefinitionSchema,
  TourEndReasonSchema,
  TourErrorSourceSchema,
  TourEvent,
  TourRecordSchema,
  TourRunMode,
  TourSession,
} from "./tour-schema";
import { MarkTourTree, nextTourTree, tourTree } from "./tour-tree";
import { tourWrites } from "./tour-writes";
import type { TourWrite } from "./tour-writes";

/**
 * Where a `Tour` keeps its records: `localTourStorage()` unless the app provides another, such as
 * `Layer.succeed(TourStore, memoryTourStorage())` through `Component.provide`. The tour reads it
 * once, when it mounts.
 */
export const TourStore = Context.Reference<TourStorage>("@elmeragroup/fuse-effect/TourStore", {
  defaultValue: () => localTourStorage(),
});

/**
 * What a reader below a `Tour`, or a press on a `trigger`, asks of it: React Fuse's `useTour`
 * controls. Each names the tour it acts on, so the tour knows it from then on.
 *
 * - `Start`: a run of the tour, at its first step or at `at`. With `mode: "step"`, the step `at`
 *   alone, as a checklist task's tip.
 * - `Next`, `Prev`: the next or previous step; `Next` completes the tour on the last step.
 * - `End`: ends the run for `reason`.
 * - `Dismiss`: turns the tour down for good.
 * - `CompleteStep`: marks `step` done as a checklist task.
 * - `Fail`: a part of the tour's popup failed, with what it threw. The run ends as `error` and the
 *   tour reports the failure as `part`. `TourPopup` sends it.
 */
export const TourRequest = UiSchema.TaggedEnum({
  Start: {
    tour: TourDefinitionSchema,
    at: Schema.optionalKey(Schema.String),
    mode: Schema.optionalKey(TourRunMode),
  },
  Next: { tour: TourDefinitionSchema },
  Prev: { tour: TourDefinitionSchema },
  End: { tour: TourDefinitionSchema, reason: TourEndReasonSchema },
  Dismiss: { tour: TourDefinitionSchema },
  CompleteStep: { tour: TourDefinitionSchema, step: Schema.String },
  Fail: { tour: TourDefinitionSchema, cause: Schema.Defect() },
});

/** What a reader below a `Tour` asks of it. */
export type TourRequest = typeof TourRequest.Type;

const TourRecords = Schema.Record(Schema.String, TourRecordSchema);

const StorageOperation = Schema.Literals(["read", "write"]);

const TourMessage = UiSchema.TaggedEnum({
  Requested: { request: TourRequest },
  Stamped: { request: TourRequest, now: Schema.Finite },
  ChangedReaders: {},
  Evaluated: { now: Schema.Finite },
  ReadRecords: { records: TourRecords, now: Schema.Finite },
  FailedStorage: { operation: StorageOperation, cause: Schema.Defect(), now: Schema.Finite },
  FailedListening: { cause: Schema.Defect() },
  ResolvedStep: {
    tourId: Schema.String,
    stepId: Schema.String,
    index: Schema.Finite,
    found: Schema.Boolean,
    targetId: Schema.NullOr(Schema.String),
    now: Schema.Finite,
  },
  ReplacedTarget: { step: Schema.String, targetId: Schema.String },
});

type TourMessage = typeof TourMessage.Type;

/**
 * What a `Tour` emits:
 *
 * - `Changed`: the next session, for the consumer's Model.
 * - `Reported`: what happened, React Fuse's `onEvent`.
 * - `Failed`: an error the tour caught instead of throwing, React Fuse's `onError`, with where it
 *   came from and what was thrown.
 */
export const TourEvents = UiSchema.TaggedEnum({
  Changed: { session: TourSession },
  Reported: { event: TourEvent },
  Failed: { source: TourErrorSourceSchema, cause: Schema.Defect() },
});

/** What a `Tour` emits. */
export type TourEvents = typeof TourEvents.Type;

/**
 * The props of a `Tour`: the session from the consumer's Model, and the time to keep between
 * tours that start on their own.
 */
export const TourProps = Schema.Struct({
  session: TourSession,
  autoStartCooldownMs: Schema.optional(Schema.Finite),
});

/** The props of a `Tour`. */
export type TourProps = typeof TourProps.Type;

/**
 * What each reader reports: the tour it names, and for a `TourAutoStart`, its delay before it
 * can start. Other readers report `candidate: false`.
 */
const TourReport = Schema.Struct({
  reader: Schema.String,
  tour: TourDefinitionSchema,
  candidate: Schema.Boolean,
  delayMs: Schema.NullOr(Schema.Finite),
});

type TourReport = typeof TourReport.Type;

/** The report of a reader that names `tour` and starts none on its own. */
export const tourReaderReport = (
  tour: typeof TourDefinitionSchema.Type,
  id: (name: string) => string
): TourReport => ({ reader: id("tour"), tour, candidate: false, delayMs: null });

/** The element a shown step resolved to: its `id`, or `null` for a centered step. */
const TourTarget = Schema.Struct({
  tourId: Schema.String,
  stepId: Schema.String,
  index: Schema.Finite,
  id: Schema.NullOr(Schema.String),
});

const Deadline = Schema.Struct({ delayMs: Schema.Finite, dueAt: Schema.Finite });

const TourModel = Schema.Struct({
  /** The name the tour's tree is marked under, `tour-tree.ts`'s. */
  tree: Schema.String,
  memory: Schema.Boolean,
  known: Schema.Record(Schema.String, TourDefinitionSchema),
  attempted: Schema.Array(Schema.String),
  deadlines: Schema.Record(Schema.String, Deadline),
  wakeAt: Schema.NullOr(Schema.Finite),
  target: Schema.NullOr(TourTarget),
});

type TourModel = typeof TourModel.Type;

/**
 * What a `Tour` shares with its readers: the session, where the shown step points, and the name its
 * readers mark the tour's tree under.
 */
export const TourShared = Schema.Struct({
  session: TourSession,
  target: Schema.NullOr(TourTarget),
  tree: Schema.String,
});

/** The longest delay `setTimeout` keeps, in milliseconds. */
const MAX_TIMER_MS = 2 ** 31 - 1;

export const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

const Stamp = Command.make("FuseTourStamp", { args: { request: TourRequest } }, ({ request }) =>
  Effect.map(Clock.currentTimeMillis, (now) => TourMessage.Stamped({ request, now }))
);

const StampEvaluation = Command.make("FuseTourStampEvaluation", {}, () =>
  Effect.map(Clock.currentTimeMillis, (now) => TourMessage.Evaluated({ now }))
);

// The storage's line reads it, so the read settles the line's held writes even when this tour
// leaves the view first. The line parses the answer as the built-in adapters parse theirs, since a
// consumer's storage may answer with whatever its backend returned, such as `null` for a user with
// no saved tours, and it joins the writes still on the way, so a tour mounted while another's
// writes are on the way reads them. A read that throws or rejects comes back as a value.
const ReadStorage = Command.make("FuseTourReadStorage", { args: { owner: Schema.String } }, ({ owner }) =>
  Effect.gen(function* () {
    const storage = yield* TourStore;
    const read = yield* Effect.promise(() => tourWrites(storage).read(owner));
    const now = yield* Clock.currentTimeMillis;
    return read._tag === "Answered"
      ? TourMessage.ReadRecords({ records: read.records, now })
      : TourMessage.FailedStorage({ operation: "read", cause: read.cause, now });
  })
);

const TourRecordChange = Schema.Struct({ tourId: Schema.String, record: TourRecordSchema });

// A write joins its storage's write line, which outlives this tour, so a run the app ends by leaving
// the tour's page still saves, in transition order.
const QueueWrite = Command.make(
  "FuseTourQueueWrite",
  { args: { owner: Schema.String, records: TourRecords, change: TourRecordChange } },
  (write) =>
    Effect.gen(function* () {
      const storage = yield* TourStore;
      tourWrites(storage).enqueue(write);
      return Component.noop;
    })
);

// What a write on the storage's line threw, while the tour named `owner` writes to it.
const writeFailures = (owner: string) =>
  Subscription.make("FuseTourWriteFailures", [owner], ([name]) =>
    Stream.unwrap(
      Effect.gen(function* () {
        const storage = yield* TourStore;
        return Stream.callback<unknown>((queue) =>
          Effect.acquireRelease(
            Effect.sync(() =>
              tourWrites(storage).onFailure(name, (cause) => {
                Queue.offerUnsafe(queue, cause);
              })
            ),
            (remove) => Effect.sync(remove)
          )
        );
      })
    ).pipe(
      Stream.mapEffect((cause) =>
        Effect.map(Clock.currentTimeMillis, (now) =>
          TourMessage.FailedStorage({ operation: "write", cause, now })
        )
      )
    )
  );

// Another tab's or device's records, for as long as the storage holds. A subscribe that throws is
// reported, and the tour goes on without notifications, as in React Fuse.
type Notification = { readonly records: TourRecords } | { readonly failed: unknown };

const notified = (notification: Notification): Effect.Effect<TourMessage> =>
  "failed" in notification
    ? Effect.succeed(TourMessage.FailedListening({ cause: notification.failed }))
    : Effect.map(Clock.currentTimeMillis, (now) =>
        TourMessage.ReadRecords({ records: parseTourRecords(notification.records), now })
      );

const listening = Subscription.make(
  "FuseTourStorage",
  Stream.unwrap(
    Effect.gen(function* () {
      const storage = yield* TourStore;
      return Stream.callback<Notification>((queue) =>
        Effect.acquireRelease(
          Effect.sync(() => {
            try {
              return storage.subscribe?.((records: TourRecords) => {
                Queue.offerUnsafe(queue, { records });
              });
            } catch (failed) {
              Queue.offerUnsafe(queue, { failed });
              return undefined;
            }
          }),
          (unsubscribe) =>
            Effect.sync(() => {
              try {
                unsubscribe?.();
              } catch {
                // A storage that fails to unsubscribe is being dropped anyway.
              }
            })
        )
      );
    })
  ).pipe(Stream.mapEffect(notified))
);

/** The `id` a step's element takes when it has none, so the popup's `Positioning` can find it. */
export const tourTargetId = (key: string): string => `fuse-tour-target-${key}`;

/** The `id` of the element of the step named `key`, which takes `tourTargetId` when it has none. */
export const identifyTourTarget = (element: Element, key: string): string => {
  if (element.id === "") element.id = tourTargetId(key);
  return element.id;
};

// Waits for the step's element in the tour's own tree, as React Fuse's controller waits, then
// scrolls it into view unless most of it shows already. An element with no `id` takes
// `tourTargetId`, since the kit's `Positioning` anchors to an element by `id` in the popup's tree.
const resolveStep = Effect.fn("FuseTourResolveStep")(function* (
  tree: string,
  tourId: string,
  stepId: string,
  index: number,
  timeoutMs: number,
  center: boolean
) {
  const key = tourStepKey(tourId, stepId);
  const element = center
    ? null
    : yield* Effect.promise((signal) =>
        waitForTourTarget(() => queryTourStepElement(key, tourTree(tree)), {
          timeoutMs,
          signal,
          tree: tourTree(tree),
        })
      );
  const now = yield* Clock.currentTimeMillis;
  const targetId = element === null ? null : identifyTourTarget(element, key);
  if (element !== null) {
    if (!isMostlyInView(element)) {
      element.scrollIntoView({
        block: "center",
        inline: "nearest",
        behavior: matchMedia(REDUCED_MOTION).matches ? "instant" : "smooth",
      });
    }
  }
  return TourMessage.ResolvedStep({
    tourId,
    stepId,
    index,
    found: center || element !== null,
    targetId,
    now,
  });
});

// A timer longer than 2^31 - 1 milliseconds, about 24.8 days, fires at once, so a longer wait
// takes the longest timer and waits again.
const waitUntil = Effect.fn("FuseTourWaitUntil")(function* (at: number) {
  let now = yield* Clock.currentTimeMillis;
  while (now < at) {
    yield* Effect.sleep(Duration.millis(Math.min(at - now, MAX_TIMER_MS)));
    now = yield* Clock.currentTimeMillis;
  }
  return TourMessage.Evaluated({ now });
});

// oxlint-disable-next-line typescript/no-empty-object-type -- `Component.Update`'s own default for a component with no layers and no reads
type None = {};

type TourUpdate = Component.Update<
  TourModel,
  TourMessage,
  TourEvents,
  TourProps,
  None,
  TourMessage,
  None,
  TourReport
>;

/** What one message did: the session and the Model after it, its events and its writes. */
type Outcome = {
  readonly state: TourSessionState;
  readonly model: TourModel;
  readonly events: ReadonlyArray<TourEvents>;
  readonly writes: ReadonlyArray<TourWrite>;
};

const reported = (event: TourEvent) => TourEvents.Reported({ event });

const outcomeOf = ($: TourUpdate, model: TourModel = $.model): Outcome => ({
  state: $.props.session,
  model,
  events: [],
  writes: [],
});

// Applies a transition to an outcome as React Fuse's controller applies one: the announcement, then
// the step it showed, then the ending.
const apply = (outcome: Outcome, transition: TourTransition, announce: TourEvent | null = null): Outcome => {
  const { state, ended, changes } = transition;
  const events = [...outcome.events];
  if (announce !== null) events.push(reported(announce));
  const shown = state.shown;
  if (shown !== null && shown !== outcome.state.shown) {
    events.push(
      reported(TourEvent.Showed({ tourId: shown.tourId, stepId: shown.stepId, index: shown.index }))
    );
  }
  if (ended !== null) events.push(reported(TourEvent.Ended(ended)));
  return {
    ...outcome,
    state,
    events,
    writes: [
      ...outcome.writes,
      ...changes.map((change) => ({ owner: outcome.model.tree, records: state.records, change })),
    ],
  };
};

// Starts `tour` and announces it, or keeps the outcome when the tour is refused or shows no step.
const start = (
  outcome: Outcome,
  tour: typeof TourDefinitionSchema.Type,
  options: TourStartOptions
): Outcome => {
  const started = startTour(outcome.state, tour, options);
  return started._tag === "refused" || started.state.pending === null
    ? outcome
    : apply(
        outcome,
        { state: started.state, ended: null, changes: [] },
        TourEvent.Started({ tourId: tour.id, stepId: started.state.pending.stepId, origin: options.origin })
      );
};

// Stamp readers collected together from one clock reading. Independent sleeps let the first reader
// start a run before its higher-priority neighbor reports the same deadline. Keep elapsed delays
// through a busy session or a storage read, and restart only a pending delay that changes.
const autoStart = (
  before: Outcome,
  collected: ReadonlyArray<TourReport>,
  now: number,
  cooldownMs: number,
  records?: TourRecords
): Outcome => {
  // Storage can answer before the first evaluation. A saved checklist needs its definition
  // to count as completed before any due reader can start it.
  const tours = collected.map((report) => report.tour);
  const registered = knowing(before.model, tours);
  const outcome = apply(
    { ...before, model: registered },
    records === undefined
      ? reconcileTours(before.state, tours, now)
      : receiveTourRecords(before.state, records, Object.values(registered.known), now)
  );
  const { state } = outcome;
  const deadlines: Record<string, typeof Deadline.Type> = {};
  let wakeAt: number | null = null;
  const due: Array<TourReport & { readonly dueAt: number }> = [];
  for (const report of collected) {
    const { reader, candidate, delayMs } = report;
    if (delayMs === null || outcome.model.attempted.includes(reader)) continue;
    const previous = outcome.model.deadlines[reader];
    const elapsed = previous !== undefined && previous.dueAt <= now;
    if (!candidate && !elapsed) continue;
    const deadline =
      elapsed || previous?.delayMs === delayMs ? previous : { delayMs, dueAt: now + Math.max(0, delayMs) };
    deadlines[reader] = deadline;
    if (!candidate) continue;
    const { dueAt } = deadline;
    if (dueAt <= now) due.push({ ...report, dueAt });
    else wakeAt = wakeAt === null ? dueAt : Math.min(wakeAt, dueAt);
  }
  const model = { ...outcome.model, deadlines, wakeAt: null };
  if (tourRunStep(state) !== null || !state.ready) return { ...outcome, model };
  due.sort((a, b) => a.dueAt - b.dueAt);
  const definitions = [...new Map(due.map((report) => [report.tour.id, report.tour])).values()];
  const picked = pickAutoStartTour(state, definitions, now, cooldownMs);
  if (picked !== null) {
    // One attempt per mount: a run that ends without a status, such as `no-targets`, leaves the tour
    // idle, and starting it again would loop for as long as the reader stays mounted.
    const attempted = [
      ...model.attempted,
      ...due.filter((report) => report.tour.id === picked.id).map((report) => report.reader),
    ];
    return start({ ...outcome, model: { ...model, attempted } }, picked, { origin: "auto" });
  }
  for (const definition of definitions) {
    const endsAt = tourCooldownEndsAt(state, definition.id, cooldownMs);
    if (tourAutoStartRefusal(state, definition, now, cooldownMs) === "cooldown" && endsAt !== null) {
      wakeAt = wakeAt === null ? endsAt : Math.min(wakeAt, endsAt);
    }
  }
  return { ...outcome, model: { ...model, wakeAt } };
};

const finish = ($: TourUpdate, outcome: Outcome) => {
  const changed = outcome.state === $.props.session ? [] : [TourEvents.Changed({ session: outcome.state })];
  return $.set(outcome.model)
    .emit(...changed, ...outcome.events)
    .run(...(outcome.model.memory ? [] : outcome.writes.map((write) => QueueWrite.make(write))));
};

const knowing = (model: TourModel, tours: ReadonlyArray<typeof TourDefinitionSchema.Type>): TourModel =>
  tours.every((tour) => model.known[tour.id] === tour)
    ? model
    : { ...model, known: { ...model.known, ...Object.fromEntries(tours.map((tour) => [tour.id, tour])) } };

const requested = (outcome: Outcome, request: TourRequest, now: number): Outcome => {
  const { state } = outcome;
  const { tour } = request;
  switch (request._tag) {
    case "Start": {
      const options: TourStartOptions = { origin: "user", mode: request.mode ?? "sequence" };
      return start(outcome, tour, request.at === undefined ? options : { ...options, at: request.at });
    }
    case "Next":
      return apply(outcome, nextTourStep(state, tour, now));
    case "Prev":
      return apply(outcome, previousTourStep(state, tour));
    case "End":
      return apply(outcome, endTour(state, tour, request.reason, now));
    case "Dismiss":
      return apply(outcome, dismissTour(state, tour, now));
    case "CompleteStep":
      return apply(outcome, completeTourStep(state, tour, request.step, now));
    case "Fail":
      return apply(
        {
          ...outcome,
          events: [...outcome.events, TourEvents.Failed({ source: "part", cause: request.cause })],
        },
        endTour(state, tour, "error", now)
      );
  }
};

const cooldownOf = ($: TourUpdate): number => $.props.autoStartCooldownMs ?? 0;

const endedRun = (before: Outcome, after: Outcome): boolean =>
  tourRunStep(before.state) !== null && tourRunStep(after.state) === null;

/**
 * Fuse's tour session for Effect UI, the headless owner the tour's readers read. `tour.ts`
 * documents it.
 */
export const Tour = Html.component({
  name: "FuseTour",
  props: TourProps,
  model: TourModel,
  message: TourMessage,
  events: TourEvents,
  shares: {
    value: ({ model, props }) => ({ session: props.session, target: model.target, tree: model.tree }),
    schema: TourShared,
    receives: ["Requested", "ReplacedTarget"],
    collects: { schema: TourReport, onChange: () => TourMessage.ChangedReaders() },
  },
  restore: false,
}).make({
  init: ($) => {
    const tree = nextTourTree();
    return $.set({
      tree,
      memory: false,
      known: {},
      attempted: [],
      deadlines: {},
      wakeAt: null,
      target: null,
    }).run(ReadStorage.make({ owner: tree }));
  },
  update: {
    Requested: ($, { request }) => $.set(knowing($.model, [request.tour])).run(Stamp.make({ request })),
    Stamped: ($, { request, now }) => {
      const before = outcomeOf($, knowing($.model, [request.tour]));
      const after = requested(before, request, now);
      return finish($, endedRun(before, after) ? autoStart(after, $.collected, now, cooldownOf($)) : after);
    },
    ChangedReaders: ($) => $.run(StampEvaluation.make()),
    Evaluated: ($, { now }) => {
      // A `TourAutoStart` that leaves the view gives up its attempt, so one drawn again under the same
      // id tries once more, as React Fuse's hook does when it mounts again.
      const drawn = new Set($.collected.map((report) => report.reader));
      const attempted = $.model.attempted.filter((reader) => drawn.has(reader));
      const outcome = outcomeOf($, { ...$.model, attempted });
      return finish($, autoStart(outcome, $.collected, now, cooldownOf($)));
    },
    ReadRecords: ($, { records, now }) => {
      if ($.model.memory) return $.model;
      return finish($, autoStart(outcomeOf($), $.collected, now, cooldownOf($), records));
    },
    FailedStorage: ($, { operation, cause, now }) => {
      // A failed storage's later answers are dropped: the session keeps its records in memory. The
      // storage's line is every Tour's on it: a failed read drops only this Tour's held writes, and
      // a failed write has already stopped the line, which tells every Tour that writes to it.
      if ($.model.memory) return $.model;
      const outcome = outcomeOf($, { ...$.model, memory: true });
      const degraded: Outcome = {
        ...outcome,
        state: failTourStorage(outcome.state),
        events: [
          TourEvents.Failed({ source: "storage", cause }),
          reported(TourEvent.FailedStorage({ operation })),
        ],
      };
      return finish($, autoStart(degraded, $.collected, now, cooldownOf($)));
    },
    FailedListening: ($, { cause }) => $.emit(TourEvents.Failed({ source: "storage", cause })),
    ResolvedStep: ($, { tourId, stepId, index, found, targetId, now }) => {
      const pending = $.props.session.pending;
      const definition = $.model.known[tourId];
      if (
        definition === undefined ||
        pending?.tourId !== tourId ||
        pending.stepId !== stepId ||
        pending.index !== index
      ) {
        return $.model;
      }
      const before = outcomeOf(
        $,
        found ? { ...$.model, target: { tourId, stepId, index, id: targetId } } : $.model
      );
      const after = found
        ? apply(before, showPendingStep(before.state, definition, now))
        : apply(
            before,
            skipPendingStep(before.state, definition, now),
            TourEvent.Skipped({ tourId, stepId })
          );
      return finish($, endedRun(before, after) ? autoStart(after, $.collected, now, cooldownOf($)) : after);
    },
    // An answer for a step the tour has left arrives late and changes nothing.
    ReplacedTarget: ($, { step, targetId }) => {
      const { target } = $.model;
      return target === null || tourStepKey(target.tourId, target.stepId) !== step
        ? $.model
        : $.evolve({ target: { ...target, id: targetId } });
    },
  },
  subscriptions: ({ model, props }) => {
    const pending = props.session.pending;
    const definition = pending === null ? undefined : model.known[pending.tourId];
    return [
      !model.memory && listening,
      !model.memory && writeFailures(model.tree),
      pending !== null &&
        definition !== undefined &&
        Subscription.make(
          "FuseTourResolve",
          [
            model.tree,
            pending.tourId,
            pending.stepId,
            pending.index,
            definition.targetTimeoutMs,
            definition.content[pending.stepId]?.placement === "center",
          ],
          ([tree, tourId, stepId, index, timeoutMs, center]) =>
            Stream.fromEffect(resolveStep(tree, tourId, stepId, index, timeoutMs, center))
        ),
      model.wakeAt !== null &&
        Subscription.make("FuseTourWake", model.wakeAt, (at) => Stream.fromEffect(waitUntil(at))),
    ];
  },
  parts: (p, model) => ({
    session: p.props.session,
    trigger: p.part("button", (b, request: TourRequest) =>
      b
        .attr("type", "button")
        .on("click", TourMessage.Requested({ request }))
        .onMount(MarkTourTree({ tree: model.tree }))
    ),
  }),
});

/**
 * The message a reader below a `Tour` sends it with `$.send(Tour, requestTour(request))`.
 *
 * @param request - What to ask of the tour.
 * @returns The message.
 */
export const requestTour = (request: TourRequest) => TourMessage.Requested({ request });

/**
 * The message the popup sends its `Tour` when the page put another element in the place of the shown
 * step's element.
 *
 * @param step - The step's key, from `tourStepKey`.
 * @param targetId - The `id` of the element there now.
 * @returns The message.
 */
export const replaceTourTarget = (step: string, targetId: string) =>
  TourMessage.ReplacedTarget({ step, targetId });

export { TourReport };
