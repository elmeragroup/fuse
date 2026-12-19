// The live line chart's schemas: the core's props, its model and its messages. `live-line-core.ts`
// is the component, `live-line-draw.ts` holds the mount that runs the clock and reports into these
// messages, and `live-line-chart.ts` builds the props from the consumer's data props.
import * as Schema from "effect/Schema";
import * as UiSchema from "effect/ui/UiSchema";

import type { ValueFormat } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import type { LiveFeed } from "@elmeragroup/fuse-core/components/chart/layout/live-clock";
import type {
  LiveLineChartTimeFormat,
  LiveText,
} from "@elmeragroup/fuse-core/components/chart/live-line-chart-text";

import { own } from "./chart-model";

/** The private attribute that names a Line's or an Area's curve, which the runtime draws it with. */
export const LIVE_CURVE = "data-chart-curve";

/**
 * The private attribute that names an axis's own format, which the runtime prints with. It holds the
 * format's id; the format itself passes from the view to the runtime under the render's words.
 */
export const LIVE_FORMAT = "data-chart-format";

/** The axes' formats each render's words hold, by id, so the runtime reads the consumer's own objects. */
const timeFormats = new WeakMap<LiveText, Map<string, LiveLineChartTimeFormat>>();
const valueFormats = new WeakMap<LiveText, Map<string, ValueFormat>>();

/** Keeps a format under the words by its id, the first object for an id, and returns the id. */
const keep = <F>(store: WeakMap<LiveText, Map<string, F>>, text: LiveText, format: F): string => {
  const byId = store.get(text) ?? new Map<string, F>();
  store.set(text, byId);
  const id = JSON.stringify(format);
  if (!byId.has(id)) byId.set(id, format);
  return id;
};

/**
 * Keeps a time axis's own format for the runtime.
 *
 * @param text - The render's words.
 * @param format - The axis's format.
 * @returns The id the axis writes in `LIVE_FORMAT`.
 */
export const keepTimeFormat = (text: LiveText, format: LiveLineChartTimeFormat): string =>
  keep(timeFormats, text, format);

/**
 * Keeps a value axis's own format for the runtime.
 *
 * @param text - The render's words.
 * @param format - The axis's format.
 * @returns The id the axis writes in `LIVE_FORMAT`.
 */
export const keepValueFormat = (text: LiveText, format: ValueFormat): string =>
  keep(valueFormats, text, format);

/**
 * A time axis's own format, by the id it wrote under the same words, or undefined for Root's.
 *
 * @param text - The words the view drew the axis with.
 * @param id - The axis's `LIVE_FORMAT`, or null.
 * @returns The format.
 */
export const timeFormatOf = (text: LiveText, id: string | null): LiveLineChartTimeFormat | undefined =>
  id === null ? undefined : timeFormats.get(text)?.get(id);

/**
 * A value axis's own format, by the id it wrote under the same words, or undefined for Root's.
 *
 * @param text - The words the view drew the axis with.
 * @param id - The axis's `LIVE_FORMAT`, or null.
 * @returns The format.
 */
export const valueFormatOf = (text: LiveText, id: string | null): ValueFormat | undefined =>
  id === null ? undefined : valueFormats.get(text)?.get(id);

/** The private attribute that names a hidden sizer, whose widest label the core holds. */
export const LIVE_SIZER = "data-chart-sizer";

/** The private attribute that holds a sizer's scope, its locale and format. */
export const LIVE_SCOPE = "data-chart-scope";

/**
 * The private attribute that marks each sizer label printed from the current feed. The widest label
 * held carries it too when it is one of them.
 */
export const LIVE_NOW = "data-chart-now";

/** The chart's words, compared by identity: the wrapper returns the same object for the same inputs. */
export const LiveTextSchema = own<LiveText>("LiveText", (left, right) => left === right);

/** A feed, compared by identity: the readings, the latest value and the window's length. */
export const LiveFeedSchema = own<LiveFeed>("LiveFeed", (left, right) => left === right);

/** How the clock runs: live, still under reduced motion, or paused. */
export const LiveModeSchema = Schema.Literals(["live", "still", "paused"]);

/** Who made a reading active. */
export const LiveSource = Schema.Literals(["pointer", "keyboard"]);

/** The active reading, by its instant, and what made it active. */
export const LiveActiveSchema = Schema.Struct({ time: Schema.Finite, source: LiveSource });

/** One data rule the readings or the value broke, which the runtime warns once. */
export const LiveIssueRecord = Schema.Struct({
  rule: Schema.String,
  subject: Schema.String,
  message: Schema.String,
});

/** The core's props: the chart's words, the feed, the pause and the chart's name. */
export const LiveCoreProps = Schema.Struct({
  text: LiveTextSchema,
  /** Root's feed, which the clock takes. The plot shows it from the clock's next frame. */
  feed: LiveFeedSchema,
  /** The data rules the readings and the value broke, which the runtime warns once each. */
  issues: Schema.Array(LiveIssueRecord),
  paused: Schema.Boolean,
  description: Schema.optional(Schema.String),
  label: Schema.optional(Schema.String),
  labelledBy: Schema.optional(Schema.String),
});

/** The core's props. */
export type LiveCoreProps = typeof LiveCoreProps.Type;

/**
 * One option of the surface's listbox. Each keyboard step mounts a new option with a new number, so
 * a screen reader reads the new name, as React Fuse's option handoff does. `entry` marks the option
 * focus enters on, which carries the chart's description.
 */
export const LiveOption = Schema.Struct({ n: Schema.Finite, entry: Schema.Boolean });

/** One option of the surface's listbox. */
export type LiveOption = typeof LiveOption.Type;

const SizerFit = Schema.Struct({
  fit: Schema.NullOr(
    Schema.Struct({
      kind: Schema.Literals(["readings", "gap"]),
      range: Schema.Tuple([Schema.Finite, Schema.Finite]),
    })
  ),
  step: Schema.Finite,
  drawing: Schema.optionalKey(
    Schema.Struct({ shown: Schema.Tuple([Schema.Finite, Schema.Finite]), gliding: Schema.Boolean })
  ),
});

export const LiveCoreModel = Schema.Struct({
  /** The feed the plot shows, which the clock took last and a paused clock holds. */
  shown: LiveFeedSchema,
  /** The fit that last changed a value axis's sizing labels. */
  sizerFit: SizerFit,
  /** The active reading, or null. */
  active: Schema.NullOr(LiveActiveSchema),
  /** The surface's options, the last one current, and the count their numbers run on. */
  options: Schema.Array(LiveOption),
  optionCount: Schema.Finite,
  /** Whether the user asked for reduced motion. */
  reduced: Schema.Boolean,
  /** Whether the plot has been measured, which the marks draw in and the loader waits for. */
  measured: Schema.Boolean,
  /** The widest label each hidden sizer has held, by its name, which carries its scope. */
  widest: Schema.Record(Schema.String, Schema.String),
  /** The live status text and how often it was announced. */
  announcement: Schema.Struct({ text: Schema.String, count: Schema.Finite }),
  /** The table's disclosure and its shown page. */
  table: Schema.Struct({ shown: Schema.Boolean, page: Schema.NullOr(Schema.Finite) }),
  /** What opened the tooltip, which a key opens with no entrance, or null while it is closed. */
  openedBy: Schema.NullOr(LiveSource),
});

export type LiveCoreModel = typeof LiveCoreModel.Type;

export const LiveCoreMessage = UiSchema.TaggedEnum({
  /** The clock composed a frame from another feed. */
  ShowedFeed: { feed: LiveFeedSchema },
  SizedAxes: { fit: SizerFit },
  /** Another reading became active, or none. */
  Activated: { active: Schema.NullOr(LiveActiveSchema) },
  /** A key stepped to another reading, which mounts a new option. */
  HandedOff: {},
  /** Focus moved between the surface's options. */
  Focused: {},
  /** Focus left the surface. */
  Blurred: {},
  /** The plot was measured. */
  Measured: {},
  ChangedMotion: { reduced: Schema.Boolean },
  /** A hidden sizer's labels changed the widest label it holds, or the view stopped drawing it. */
  HeldWidest: { sizer: Schema.String, text: Schema.NullOr(Schema.String) },
  ToggledTable: {},
  ShowedPage: { key: Schema.Finite, status: Schema.String },
});

export type LiveCoreMessage = typeof LiveCoreMessage.Type;
