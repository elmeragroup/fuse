// The Schemas of Fuse's Tour for Effect UI: a session the consumer's Model holds, the tours its
// readers name, and what the tour emits. Each Schema's type is core's own type, as
// `test/signatures/tour.test-d.ts` checks both ways, so core's transitions take and return them
// unchanged.
import * as Schema from "effect/Schema";
import * as UiSchema from "effect/ui/UiSchema";

const TourStatus = Schema.Literals(["completed", "dismissed"]);

export const TourRecordSchema = Schema.Struct({
  status: Schema.optionalKey(TourStatus),
  v: Schema.Finite,
  step: Schema.optionalKey(Schema.String),
  done: Schema.optionalKey(Schema.Array(Schema.String)),
  at: Schema.Finite,
  seen: Schema.optionalKey(Schema.Finite),
});

const TourOrigin = Schema.Literals(["user", "auto"]);

export const TourRunMode = Schema.Literals(["sequence", "step"]);

/** The step on screen, as core's `TourShownStep`. */
export const TourShownStepSchema = Schema.Struct({
  tourId: Schema.String,
  stepId: Schema.String,
  index: Schema.Finite,
  count: Schema.Finite,
  origin: TourOrigin,
  mode: TourRunMode,
});

export const TourPendingStepSchema = Schema.Struct({
  ...TourShownStepSchema.fields,
  direction: Schema.Literals([1, -1]),
});

/**
 * A tour session: which step is on screen, which step is resolving, and every tour's record. The
 * consumer's Model holds one, starts it with `initialTourSession`, passes it to `Tour` as
 * `session` and stores what `Changed` hands back. Its type is core's `TourSessionState`, which
 * `tourStateOf`, `isTourStepDone` and `tourDoneCount` read.
 */
export const TourSession = Schema.Struct({
  ready: Schema.Boolean,
  records: Schema.Record(Schema.String, TourRecordSchema),
  shown: Schema.NullOr(TourShownStepSchema),
  pending: Schema.NullOr(TourPendingStepSchema),
  contentRev: Schema.Finite,
  snoozed: Schema.ReadonlySet(Schema.String),
});

const TourStepPlacement = Schema.Literals(["target", "center"]);

/** A tour's definition, as core's `TourDefinition` that `defineTour` returns. */
export const TourDefinitionSchema = Schema.Struct({
  id: Schema.String,
  version: Schema.Finite,
  steps: Schema.Array(Schema.String),
  // Core's `content` maps each step id to an optional entry, so a value may be `undefined`.
  content: Schema.Record(
    Schema.String,
    Schema.UndefinedOr(
      Schema.Struct({
        title: Schema.String,
        description: Schema.optionalKey(Schema.String),
        placement: Schema.optionalKey(TourStepPlacement),
      })
    )
  ),
  targetTimeoutMs: Schema.Finite,
  priority: Schema.Finite,
});

/** Why a run ended, as core's `TourEndReason`. */
export const TourEndReasonSchema = Schema.Literals([
  "completed",
  "skip-press",
  "close-press",
  "escape-key",
  "outside-press",
  "no-targets",
  "synced",
  "step-done",
  "error",
]);

/**
 * What the tour reports as it runs, React Fuse's `TourEvent`: a run started, a step showed, a step's
 * element never appeared, a run ended with the status the ending wrote or `null`, or a storage call
 * failed. The ending of a run that `Start` began with `mode: "step"` writes none, so its status is
 * `null` even when `Dismiss` or `CompleteStep` ended the run and gave the tour a status.
 */
export const TourEvent = UiSchema.TaggedEnum({
  Started: { tourId: Schema.String, stepId: Schema.String, origin: TourOrigin },
  Showed: { tourId: Schema.String, stepId: Schema.String, index: Schema.Finite },
  Skipped: { tourId: Schema.String, stepId: Schema.String },
  Ended: {
    tourId: Schema.String,
    stepId: Schema.String,
    reason: TourEndReasonSchema,
    status: Schema.NullOr(TourStatus),
  },
  FailedStorage: { operation: Schema.Literals(["read", "write"]) },
});

/** What the tour reports as it runs. */
export type TourEvent = typeof TourEvent.Type;

/** Where an error the tour caught came from, as core's `TourErrorSource`. */
export const TourErrorSourceSchema = Schema.Literals(["storage", "part", "callback", "tour"]);
