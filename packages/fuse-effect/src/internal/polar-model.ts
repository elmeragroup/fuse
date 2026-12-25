// The polar chart's schemas: the core's props, its model, its messages and its events.
// `polar-core.ts` is the component, `polar-draw.ts` and `polar-track-point.ts` hold the mounts that
// report into these messages, and each family's wrapper builds the `polar` prop from the consumer's
// data props.
import * as Schema from "effect/Schema";
import * as UiSchema from "effect/ui/UiSchema";

import type { PolarModel } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";

import { ActiveSource, ChartSelectionChangeReason, ChartXSchema, OptionOrder, own } from "./chart-model";

/** The private attribute that names a series layer's config key, which the polar Root's runtime reads. */
export const POLAR_SERIES_KEY = "data-chart-series-key";

/** The slots a clock Column emphasizes, by its series, and the word their options append. */
export const PolarEmphasis = Schema.Record(
  Schema.String,
  Schema.Struct({ slots: Schema.Array(Schema.Finite), label: Schema.UndefinedOr(Schema.String) })
);

/** The slots a clock Column emphasizes, by its series. */
export type PolarEmphasis = typeof PolarEmphasis.Type;

/** The family's model, compared by identity: each wrapper returns the same model for the same inputs. */
export const PolarSchema = own<PolarModel>("PolarModel", (left, right) => left === right);

/**
 * The core's props. `polar` is the model the family's wrapper built from the consumer's data props.
 * `defaultActive` names the option active before any reader moves: a category, a spoke's name or a
 * clock's instant, which the core reads at mount alone.
 */
export const PolarCoreProps = Schema.Struct({
  polar: PolarSchema,
  selectedKey: Schema.NullOr(Schema.String),
  defaultActive: Schema.NullOr(ChartXSchema),
  /** Whether the figure asks for an entrance, which `intro: "none"` turns off. */
  intro: Schema.Boolean,
  description: Schema.optional(Schema.String),
  label: Schema.optional(Schema.String),
  labelledBy: Schema.optional(Schema.String),
});

/** The core's props. */
export type PolarCoreProps = typeof PolarCoreProps.Type;

/**
 * `RequestedSelectedKey` asks for another selected category or series, or none, with the reason: a
 * legend toggle, a press on the plot, or Enter on the plot. Store it and pass it back as
 * `selectedKey`.
 */
export const PolarEvents = UiSchema.TaggedEnum({
  RequestedSelectedKey: { key: Schema.NullOr(Schema.String), reason: ChartSelectionChangeReason },
});

/** What a polar chart emits. */
export type PolarEvents = typeof PolarEvents.Type;

/**
 * One option of the surface's listbox. Each keyboard step mounts a new option with a new number,
 * so a screen reader reads the new name, as React Fuse's option handoff does. `focus` is the focused
 * series, or null for every series. It is kept by key, so a new config order keeps the series. `entry`
 * marks the option focus enters on, which carries the chart's description.
 */
export const PolarOption = Schema.Struct({
  n: Schema.Finite,
  index: Schema.Finite,
  focus: Schema.NullOr(Schema.String),
  order: OptionOrder,
  entry: Schema.Boolean,
});

/** One option of the surface's listbox. */
export type PolarOption = typeof PolarOption.Type;

export const PolarCoreModel = Schema.Struct({
  /** The active option by index, kept on its index in new data while it exists. */
  active: Schema.NullOr(Schema.Finite),
  /**
   * The nearest or focused series, or null for every series. It is kept by key, so a new config order
   * keeps the series.
   */
  near: Schema.NullOr(Schema.String),
  source: Schema.NullOr(ActiveSource),
  /** The default, read once at mount. */
  defaultActive: Schema.NullOr(ChartXSchema),
  /** Whether the default still applies: no pointer, key or press has moved the active option. */
  defaultPending: Schema.Boolean,
  /** Whether a press or Enter pinned the active option. */
  pinned: Schema.Boolean,
  /** The option Escape dismissed, which the pointer leaves alone until it moves to another. */
  dismissed: Schema.NullOr(Schema.Finite),
  /** The surface's options, the last one current, and the count their numbers run on. */
  options: Schema.Array(PolarOption),
  optionCount: Schema.Finite,
  /** Whether the entrance waits for the chart to come into view, or has started. */
  phase: Schema.Literals(["waiting", "started"]),
  /** Whether the frame's mount has measured the cell, which the option's tab stop waits for. */
  measured: Schema.Boolean,
  /** The pointer's type and speed when it last moved the active option, as React Fuse's store tracks it. */
  pointer: Schema.NullOr(Schema.Struct({ speed: Schema.Finite, type: Schema.String })),
  /** When the last hover step moved the active option, or null before any. */
  hoverAt: Schema.NullOr(Schema.Finite),
  /**
   * How many steps swapped the rolling digits at once: a key step, and a hover step that lands less
   * than 150 ms after the last hover step, so a fast scrub never spins reels through digits that
   * mean nothing. The digits are keyed on it, so such a step draws them fresh.
   */
  snaps: Schema.Finite,
  /** Whether the user asked for reduced motion, which keeps the marks out of the entrance. */
  reduced: Schema.Boolean,
  /** Whether a LegendToggleGroup is drawn, so a press selects in place of pinning. */
  toggles: Schema.Boolean,
  /** The slots each drawn clock Column emphasizes, whose options append the emphasis word. */
  emphasis: PolarEmphasis,
  /** The key a legend entry under the pointer highlights, or null. */
  highlight: Schema.NullOr(Schema.String),
  /** The live status text and how often it was announced. */
  announcement: Schema.Struct({ text: Schema.String, count: Schema.Finite }),
  /** The table's disclosure and its shown page, as the cartesian core keeps them. */
  table: Schema.Struct({ shown: Schema.Boolean, page: Schema.NullOr(Schema.Finite) }),
  /** The tooltip's lifecycle, as the cartesian core keeps it. */
  tooltip: Schema.Struct({
    held: Schema.NullOr(Schema.Struct({ slot: Schema.Finite, near: Schema.NullOr(Schema.Finite) })),
    openedBy: Schema.NullOr(ActiveSource),
    seen: Schema.Boolean,
  }),
});

export type PolarCoreModel = typeof PolarCoreModel.Type;

export const PolarCoreMessage = UiSchema.TaggedEnum({
  /** The entrance started, which writes `data-drawn`. */
  Drew: {},
  /** The frame's mount started and measured the cell, which it does on each mount. */
  Measured: {},
  /** A pointer moved onto an option, or off every option for a null slot. */
  PointerMoved: {
    slot: Schema.NullOr(Schema.Finite),
    near: Schema.NullOr(Schema.Finite),
    speed: Schema.Finite,
    type: Schema.String,
    /** The event's time stamp, which tells a fast scrub from a deliberate hover. */
    at: Schema.Finite,
  },
  /** A mouse left the dial, the browser canceled a touch, or a pointer left the corridor to the popup. */
  PointerLeft: {},
  /** A press on an option: its index, its focused series or -1, and whether a key made it. */
  Pressed: { slot: Schema.Finite, focus: Schema.Finite, reason: Schema.Literals(["plot", "keyboard"]) },
  PressedKey: { key: Schema.String },
  Focused: { within: Schema.Boolean },
  Blurred: { tapped: Schema.Boolean },
  /** `outside` is a press outside the figure, after which the pointer's return opens the popup again. */
  Dismissed: { outside: Schema.Boolean },
  ClearedDismissal: {},
  PressedToggle: { key: Schema.String },
  ChangedMotion: { reduced: Schema.Boolean },
  /** A LegendToggleGroup came into the figure or left it. */
  ChangedToggles: { present: Schema.Boolean },
  /** The clock Columns' emphasized slots changed. */
  ChangedEmphasis: { emphasis: PolarEmphasis },
  Highlighted: { key: Schema.NullOr(Schema.String) },
  ToggledTable: {},
  ShowedPage: { key: Schema.Finite, status: Schema.String },
  ClosedTooltip: {},
  SawSurface: { seen: Schema.Boolean },
  /**
   * The frame drew a new model, which may be empty. The message carries that model, because the
   * core may already have the next one when it reads the message.
   */
  Rederived: { polar: PolarSchema },
});

export type PolarCoreMessage = typeof PolarCoreMessage.Type;
