// The scatter chart's schemas: the core's props, its model and its messages. `scatter-core.ts` is
// the component, `scatter-draw.ts` and `scatter-track-point.ts` hold the mounts that report into
// these messages, and `scatter-chart.ts` builds the `text` prop from the consumer's data props.
import * as Schema from "effect/Schema";
import * as UiSchema from "effect/ui/UiSchema";

import type { ScatterModel } from "@elmeragroup/fuse-core/components/chart/layout/scatter-model";
import type { ScatterText } from "@elmeragroup/fuse-core/components/chart/scatter-chart-text";

import { own } from "./chart-model";

/** The private attribute that names a Points or Line layer's config key, which the runtime reads. */
export const SCATTER_SERIES_KEY = "data-chart-series-key";

/** The private attribute that holds a reference line's form as JSON, which the runtime places. */
export const SCATTER_REFERENCE = "data-chart-reference";

/** The private attribute that names a grid line's or a tick's value, which the runtime places. */
export const SCATTER_TICK = "data-chart-tick";

/** The private attribute that names a Line's curve, which the runtime draws it with. */
export const SCATTER_CURVE = "data-chart-curve";

/** The private attribute that names a Points layer's nominal dot size in CSS pixels. */
export const SCATTER_DOT = "data-chart-dot";

/** The chart's words, compared by identity: the wrapper returns the same object for the same inputs. */
export const ScatterTextSchema = own<ScatterText>("ScatterText", (left, right) => left === right);

/** A scatter model, compared by identity. */
export const ScatterModelSchema = own<ScatterModel>("ScatterModel", (left, right) => left === right);

/** How a part draws a series, which the legend's swatch and the active dot read. */
export const ScatterMarkSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("points"),
    diameter: Schema.Finite,
    variant: Schema.Literals(["default", "quiet"]),
  }),
  Schema.Struct({
    kind: Schema.Literal("line"),
    variant: Schema.Literals(["default", "dashed", "flowing", "quiet"]),
  }),
]);

/** The mark each drawn series' parts draw, by config key. */
export const ScatterMarks = Schema.Record(Schema.String, ScatterMarkSchema);

/** The mark each drawn series' parts draw, by config key. */
export type ScatterMarks = typeof ScatterMarks.Type;

/** The core's props: the chart's words, its entrance and its name. */
export const ScatterCoreProps = Schema.Struct({
  text: ScatterTextSchema,
  /** Whether the figure asks for an entrance, which `intro: "none"` turns off. */
  intro: Schema.Boolean,
  description: Schema.optional(Schema.String),
  label: Schema.optional(Schema.String),
  labelledBy: Schema.optional(Schema.String),
});

/** The core's props. */
export type ScatterCoreProps = typeof ScatterCoreProps.Type;

/**
 * One option of the surface's listbox. Each keyboard step mounts a new option with a new number, so
 * a screen reader reads the new name, as React Fuse's option handoff does. `entry` marks the option
 * focus enters on, which carries the chart's description.
 */
export const ScatterOption = Schema.Struct({ n: Schema.Finite, entry: Schema.Boolean });

/** One option of the surface's listbox. */
export type ScatterOption = typeof ScatterOption.Type;

/** Who moved the active point. */
export const ScatterSource = Schema.Literals(["pointer", "keyboard"]);

export const ScatterCoreModel = Schema.Struct({
  /** The model the walk's ids belong to, which every step carries into the props' model first. */
  model: ScatterModelSchema,
  /** The active point's id, or null when nothing shows. */
  active: Schema.NullOr(Schema.Finite),
  /** The point the option names, the keyboard's place, or null for an empty model. */
  place: Schema.NullOr(Schema.Finite),
  source: Schema.NullOr(ScatterSource),
  /** The focused series' index in config order, or -1 for every series. */
  focus: Schema.Finite,
  pinned: Schema.Boolean,
  /** The point whose tooltip a dismissal closed, which the pointer leaves closed. */
  dismissed: Schema.NullOr(Schema.Finite),
  /** The surface's options, the last one current, and the count their numbers run on. */
  options: Schema.Array(ScatterOption),
  optionCount: Schema.Finite,
  /** Whether the entrance waits for the chart to come into view, or has started. */
  phase: Schema.Literals(["waiting", "started"]),
  /** Whether the user asked for reduced motion. */
  reduced: Schema.Boolean,
  /** Whether the plot has been measured, which the marks draw in and the loader waits for. */
  measured: Schema.Boolean,
  /** The kind of pointer the reader last used over the plot or its popup, or null before any. */
  input: Schema.NullOr(Schema.String),
  /** The mark each drawn series' parts draw, which the runtime reads off their layers. */
  marks: ScatterMarks,
  /** The live status text and how often it was announced. */
  announcement: Schema.Struct({ text: Schema.String, count: Schema.Finite }),
  /** The table's disclosure and its shown page. */
  table: Schema.Struct({ shown: Schema.Boolean, page: Schema.NullOr(Schema.Finite) }),
  /** The point a closing popup keeps showing while it fades out, in the model it belongs to, and what opened it. */
  tooltip: Schema.Struct({
    held: Schema.NullOr(Schema.Struct({ id: Schema.Finite, model: ScatterModelSchema })),
    openedBy: Schema.NullOr(ScatterSource),
  }),
});

export type ScatterCoreModel = typeof ScatterCoreModel.Type;

export const ScatterCoreMessage = UiSchema.TaggedEnum({
  /** The entrance started. */
  Drew: {},
  /**
   * The chart drew a new model, so the walk carries through it, as React Fuse's Root carries its
   * store in the update's commit. A model the chart left before the message lands still counts.
   */
  Carried: { model: ScatterModelSchema },
  /** The plot was measured, or lost its size. */
  Measured: { measured: Schema.Boolean },
  /** The marks the drawn series' layers ask for changed. */
  ChangedMarks: { marks: ScatterMarks },
  /** A pointer moved over the plot: the point it picked in `model`, or -1 for none, and its type. */
  PointerMoved: { point: Schema.Finite, type: Schema.String, model: ScatterModelSchema },
  /** A mouse left the plot or the popup, or the browser canceled a touch. */
  PointerLeft: {},
  /** A tap or a click on a point in `model`, or on none for -1. */
  Pressed: { point: Schema.Finite, model: ScatterModelSchema },
  /** A keyboard click, which presses the active point or the place's. */
  PressedOption: {},
  PressedKey: { key: Schema.String },
  /** Focus entered the surface from outside, or moved between its options. */
  Focused: { within: Schema.Boolean },
  /** Focus left the surface, during a tap or not. */
  Blurred: { tapped: Schema.Boolean },
  /** A new touch, which ends a dismissal. */
  Touched: { type: Schema.String },
  /** The pointer type over the popup changed. */
  Tracked: { type: Schema.String },
  /** `outside` is a press outside the figure, after which the pointer's return opens the popup again. */
  Dismissed: { outside: Schema.Boolean },
  ChangedMotion: { reduced: Schema.Boolean },
  ToggledTable: {},
  ShowedPage: { key: Schema.Finite, status: Schema.String },
  ClosedTooltip: {},
});

export type ScatterCoreMessage = typeof ScatterCoreMessage.Type;
