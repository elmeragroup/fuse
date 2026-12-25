// The cartesian chart's schemas: the core's props, its model, its messages and its events.
// `chart-core.ts` is the component, the `chart-draw-*`, `chart-measure`, `chart-track-*` modules hold the mounts that report into these
// messages, and `chart-derive.ts` builds the `derived` prop from the consumer's data props.
import * as Schema from "effect/Schema";
import * as UiSchema from "effect/ui/UiSchema";

import type { ChartPlot } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { samePlot } from "@elmeragroup/fuse-core/dom/chart/chart-plot-measure";

import type { Derived } from "./chart-derive";
import type { ChartParts } from "./chart-parts";
import { sameParts } from "./chart-parts";

/**
 * Whether a value is an object, which is all an opaque field's guard can tell. `Schema.declare`
 * hands its guard any value.
 *
 * @param u - The value.
 * @returns Whether it is an object.
 */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- `Schema.declare` hands its guard any value, which the guard parses
const isObject = <T extends object>(u: unknown): u is T =>
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- the fields are Fuse's own objects, so the guard can only tell an object
  typeof u === "object" && u !== null;

/**
 * A field of Fuse's own objects, compared by `equal`. The chart's model and props never leave the
 * browser, since the core restores nothing, so the field needs no JSON form.
 *
 * @param expected - The object's name, for a failed parse.
 * @param equal - When two values are the same.
 * @returns The schema.
 */
export const own = <T extends object>(expected: string, equal: (left: T, right: T) => boolean) =>
  Schema.declare(isObject<T>, { expected }).pipe(Schema.overrideToEquivalence(() => equal));

/** The derived chart, compared by identity: `deriveChart` returns the same object for the same inputs. */
export const DerivedSchema = own<Derived>("Derived", (left, right) => left === right);

/** A plot's measurement: its box and its bar spacing, compared as React Fuse's measurement compares them. */
export const PlotSchema = own<ChartPlot>("ChartPlot", (left, right) => samePlot(left, right));

/** The parts snapshot `TrackFigure` reports, compared by value. */
export const PartsSchema = own<ChartParts>("ChartParts", sameParts);

/** A value of a row's x column, as `defaultActiveX` takes it. */
const ChartScalarSchema = Schema.Union([Schema.String, Schema.Finite, Schema.Boolean, Schema.Date]);

/** Why a chart asks for another selected series. */
export const ChartSelectionChangeReason = Schema.Literals(["legend", "plot", "keyboard"]);

/**
 * The core's props. `derived` is the chart the wrapper derived from the consumer's data props.
 * `selectedKey` is the consumer's selected series, which it stores from `RequestedSelectedKey`.
 */
export const ChartCoreProps = Schema.Struct({
  derived: DerivedSchema,
  selectedKey: Schema.NullOr(Schema.String),
  /** Root's `defaultActiveX`, which the core reads at mount alone. */
  defaultActiveX: Schema.NullOr(ChartScalarSchema),
  label: Schema.optional(Schema.String),
  labelledBy: Schema.optional(Schema.String),
});

/** The core's props. */
export type ChartCoreProps = typeof ChartCoreProps.Type;

/** The active point a chart reports: its slot index and the focused or nearest series. */
export const ChartActivePoint = Schema.Struct({ index: Schema.Finite, key: Schema.NullOr(Schema.String) });

/**
 * `RequestedSelectedKey` asks for another selected series, or none, with the reason: a legend toggle,
 * a press on the plot, or Enter on the plot. Store it and pass it back as `selectedKey`.
 * `ChangedActivePoint` reports the active point whenever its slot or series changes.
 */
export const ChartEvents = UiSchema.TaggedEnum({
  RequestedSelectedKey: { key: Schema.NullOr(Schema.String), reason: ChartSelectionChangeReason },
  ChangedActivePoint: { point: Schema.NullOr(ChartActivePoint) },
});

/** What a chart emits. */
export type ChartEvents = typeof ChartEvents.Type;

/** What moved the active slot: a pointer, the keyboard, or Root's `defaultActiveX`. */
export const ActiveSource = Schema.Literals(["pointer", "keyboard", "default"]);

/** How a keyboard option's name orders the slot and the series. */
export const OptionOrder = Schema.Literals(["slot-first", "series-first"]);

/** An x value: a category, a number or an instant, as the model's domain holds it. */
export const ChartXSchema = Schema.Union([Schema.String, Schema.Finite, Schema.Date]);

/**
 * One option of the surface's listbox. Each keyboard step mounts a new option with a new number,
 * so a screen reader reads the new name, as React Fuse's option handoff does. The option keeps its
 * x and its focused series by key, so new data keeps both, as React Fuse's handoff revises them.
 * `entry` marks the option focus enters on, which carries the chart's description.
 */
export const SurfaceOption = Schema.Struct({
  n: Schema.Finite,
  x: ChartXSchema,
  focus: Schema.NullOr(Schema.String),
  order: OptionOrder,
  entry: Schema.Boolean,
});

/** One option of the surface's listbox. */
export type SurfaceOption = typeof SurfaceOption.Type;

export const ChartCoreModel = Schema.Struct({
  /**
   * The active x, or null. It is kept by x, so new data keeps the slot at the same x, as React
   * Fuse's Root carries its active slot over.
   */
  active: Schema.NullOr(ChartXSchema),
  /**
   * The nearest or focused series, or null for every series. It is kept by key, so a new config order
   * keeps the series.
   */
  near: Schema.NullOr(Schema.String),
  source: Schema.NullOr(ActiveSource),
  /**
   * Root's `defaultActiveX` as the chart mounted with it, which each new model resolves while
   * `defaultPending` holds, as React Fuse's Root reads its default once.
   */
  defaultActive: Schema.NullOr(ChartScalarSchema),
  /** Whether `defaultActiveX` still applies: no pointer, key or press has moved the active slot. */
  defaultPending: Schema.Boolean,
  /** The active point `ChangedActivePoint` last reported, or the one the chart mounted with. */
  reported: Schema.NullOr(ChartActivePoint),
  /** Whether a press or Enter pinned the active slot. */
  pinned: Schema.Boolean,
  /** The slot Escape dismissed, which the pointer leaves alone until it moves to another. */
  dismissed: Schema.NullOr(Schema.Finite),
  /** The surface's options, the last one current, and the count their numbers run on. */
  options: Schema.Array(SurfaceOption),
  optionCount: Schema.Finite,
  /** Whether the entrance waits for the plot to come into view, or has started. */
  phase: Schema.Literals(["waiting", "started"]),
  /** Each plot owner's measurement: `ROOT_OWNER` and each Panel's `panelOwner`. */
  plots: Schema.Record(Schema.String, PlotSchema),
  /** The parts snapshot. */
  parts: PartsSchema,
  /**
   * The pointer's type and its speed over its recent moves, in client pixels per millisecond, when
   * it last moved the active slot, as React Fuse's store tracks it. The speed picks the spring a
   * pointer step glides the crosshair on, and the type tells the tooltip a touch.
   */
  pointer: Schema.NullOr(Schema.Struct({ speed: Schema.Finite, type: Schema.String })),
  /** The width each Line strokes its path in, by its owner and series as a JSON pair, as `DrawPlot` read it. */
  strokes: Schema.Record(Schema.String, Schema.Finite),
  /** Whether the user asked for reduced motion, which keeps the marks out of the entrance. */
  reduced: Schema.Boolean,
  /** The series a legend entry under the pointer highlights, by key, or null. */
  highlight: Schema.NullOr(Schema.String),
  /** The live status text and how often it was announced. */
  announcement: Schema.Struct({ text: Schema.String, count: Schema.Finite }),
  /**
   * The table's disclosure and its shown page, by the page's key, which a vanished page clamps to
   * the nearest remaining one. It sits above the empty state, so a chart whose data empties and fills
   * again keeps its table shown or hidden.
   */
  table: Schema.Struct({ shown: Schema.Boolean, page: Schema.NullOr(Schema.Finite) }),
  /**
   * The tooltip's lifecycle: the point a closing popup keeps showing while it fades out, which
   * `ClosedTooltip` drops once the fade ends, what opened the open popup, which keeps a popup a
   * key opened free of the entrance while it stays open, and whether the surface is in view, which
   * a `defaultActiveX` popup waits for.
   */
  tooltip: Schema.Struct({
    held: Schema.NullOr(Schema.Struct({ slot: Schema.Finite, near: Schema.NullOr(Schema.Finite) })),
    openedBy: Schema.NullOr(ActiveSource),
    seen: Schema.Boolean,
  }),
});

export type ChartCoreModel = typeof ChartCoreModel.Type;

export const ChartCoreMessage = UiSchema.TaggedEnum({
  Measured: { owner: Schema.String, plot: PlotSchema },
  MeasuredStroke: { line: Schema.String, width: Schema.Finite },
  ChangedParts: { parts: PartsSchema },
  Revealed: {},
  PointerMoved: {
    slot: Schema.Finite,
    near: Schema.NullOr(Schema.Finite),
    speed: Schema.Finite,
    type: Schema.String,
  },
  PointerLeft: {},
  Pressed: { slot: Schema.Finite, shown: Schema.Boolean },
  PressedKey: { key: Schema.String },
  Focused: { within: Schema.Boolean },
  Blurred: { tapped: Schema.Boolean },
  /** `outside` is a press outside the figure, after which the pointer's return opens the popup again. */
  Dismissed: { outside: Schema.Boolean },
  ClearedDismissal: {},
  PressedToggle: { key: Schema.String },
  ChangedMotion: { reduced: Schema.Boolean },
  Highlighted: { key: Schema.NullOr(Schema.String) },
  ToggledTable: {},
  /** A table page button's press: the page's key and the status that announces it. */
  ShowedPage: { key: Schema.Finite, status: Schema.String },
  /** The closing tooltip's fade ended, so it drops the point it held. */
  ClosedTooltip: {},
  /** The surface came into view or left it, while the tooltip shows a default point. */
  SawSurface: { seen: Schema.Boolean },
  /**
   * The plot drew a new derived chart, whose model or window may drop the active slot or the
   * option's. Each one carries its own chart, so two quick changes each commit their fallback.
   */
  Rederived: { derived: DerivedSchema },
});

export type ChartCoreMessage = typeof ChartCoreMessage.Type;

/** A chart's name: a label, a heading's id, or both. Every chart family names its figure this way. */
export type ChartName =
  | { readonly label: string; readonly labelledBy?: string | undefined }
  | { readonly label?: string | undefined; readonly labelledBy: string };
