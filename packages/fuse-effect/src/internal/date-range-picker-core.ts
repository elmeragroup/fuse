/**
 * The behavior of Fuse's DateRangePicker, built in the kit's style where the kit has no module: two
 * kit `DateField`s for the ends, the kit's `Popover`, Fuse's picker keys, and a session component
 * around the kit's `RangeCalendar` that the view draws inside the popup. The consumer owns the
 * range, the open state and the month; the ends typed while the range is incomplete or invalid
 * stay in this component's model.
 */
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Struct from "effect/Struct";
import type * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import { DateField, Fieldset, Popover, RangeCalendar } from "effect/ui/kit";
import { DateFieldProps, PopoverDismissReason, RangeCalendarProps } from "effect/ui/kit";
import * as Positioning from "effect/ui/kit/Positioning";
import * as Mount from "effect/ui/Mount";
import * as Subscription from "effect/ui/Subscription";
import * as UiSchema from "effect/ui/UiSchema";
import type * as View from "effect/ui/View";

import { isFocusRoot, isHTMLElementNamed } from "@elmeragroup/fuse-core/dom/dom-node";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import { LocaleProvider, SupportedLocaleSchema } from "../locale-provider";
import { outOfRange, todayFrom } from "./calendar-grid";
import { DEFAULT_LOCALE } from "./locale-reader";
import { PickerKeys } from "./picker-keys";

/** A range whose ends may be missing: the ends the picker shows. */
export const RangeEnds = Schema.Struct({
  start: Schema.NullOr(Schema.DateTimeUtc),
  end: Schema.NullOr(Schema.DateTimeUtc),
});

/** A range whose ends may be missing. */
export type RangeEnds = typeof RangeEnds.Type;

/** A whole range, its ends midnight-UTC days. */
export const DayRange = Schema.Struct({ start: Schema.DateTimeUtc, end: Schema.DateTimeUtc });

/** A whole range. */
export type DayRange = typeof DayRange.Type;

/** A check of a midnight-UTC day, such as whether it is unavailable. */
const DayCheck = Schema.declare(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- `Schema.declare` hands its guard any value, which the guard parses
  (input: unknown): input is (date: DateTime.Utc) => boolean => Predicate.isFunction(input),
  { expected: "a function of a day" }
);

/**
 * The core's props: the range calendar's, with the range as the kit's midnight-UTC days, the days
 * neither end may be, the open state, each end's form name, and the popover's placement. `locale`
 * and `today` fall back to the nearest `LocaleProvider`'s.
 */
export const RangeCoreProps = Schema.Struct({
  ...RangeCalendarProps.fields,
  isDateUnavailable: Schema.optional(DayCheck),
  locale: Schema.optional(SupportedLocaleSchema),
  today: Schema.optional(Schema.DateTimeUtc),
  open: Schema.Boolean,
  ...Struct.pick(DateFieldProps.fields, ["form", "required"]),
  startName: Schema.optional(Schema.String),
  endName: Schema.optional(Schema.String),
  ...Positioning.PositionerFields,
});

/** The core's props. */
export type RangeCoreProps = typeof RangeCoreProps.Type;

/**
 * Why the picker asks to open or close: the popover's reasons, `"day-press"` for a range completed
 * in the calendar, and `"keyboard"` for Alt+ArrowDown in the field box.
 */
export const DateRangePickerChangeReason = Schema.Literals([
  ...PopoverDismissReason.literals,
  "day-press",
  "keyboard",
]);

/** Why the picker asks to open or close. */
export type DateRangePickerChangeReason = typeof DateRangePickerChangeReason.Type;

/**
 * What the core emits. `Picked` carries the ends of a typed commit, a range completed in the
 * calendar or a preset once they make a whole, valid range. `Cleared` asks for the consumer's range
 * to be cleared when the ends stop making one.
 */
export const RangeCoreEvents = UiSchema.TaggedEnum({
  Picked: { start: Schema.DateTimeUtc, end: Schema.DateTimeUtc },
  Cleared: {},
  RequestedOpen: { reason: DateRangePickerChangeReason },
  RequestedClose: { reason: DateRangePickerChangeReason },
  RequestedMonth: { month: Schema.DateTimeUtc },
});

/** What the core emits. */
export type RangeCoreEvents = typeof RangeCoreEvents.Type;

/**
 * The ends typed against one value of the range: shown while the consumer's range is still `base`,
 * or `null` after the picker asked for it to be cleared.
 */
const Draft = Schema.Struct({
  ends: RangeEnds,
  base: Schema.NullOr(DayRange),
  /** Whether the draft asked for the range to be cleared, so a `null` range keeps it shown. */
  cleared: Schema.Boolean,
});

type Draft = typeof Draft.Type;

const RangeCoreModel = Schema.Struct({
  draft: Schema.NullOr(Draft),
  /** How many presets have replaced the selection, the calendar session's key. */
  presets: Schema.Finite,
});

const RangeCoreMessage = UiSchema.TaggedEnum({
  CommittedStart: { date: Schema.NullOr(Schema.DateTimeUtc) },
  CommittedEnd: { date: Schema.NullOr(Schema.DateTimeUtc) },
  PickedCalendar: { start: Schema.DateTimeUtc, end: Schema.DateTimeUtc },
  RequestedCalendarMonth: { month: Schema.DateTimeUtc },
  RequestedPopoverOpen: {},
  RequestedPopoverClose: { reason: PopoverDismissReason },
  PressedOpenKey: {},
  PressedPreset: { value: Schema.String },
  ObservedValue: { value: Schema.NullOr(DayRange) },
});

const sameRange = (a: DayRange | null, b: DayRange | null): boolean =>
  a === null || b === null
    ? a === b
    : DateTime.Equivalence(a.start, b.start) && DateTime.Equivalence(a.end, b.end);

/** The consumer's range as midnight-UTC days, or `null`. */
const valueOf = (props: RangeCoreProps): DayRange | null =>
  props.value === null
    ? null
    : { start: DateTime.removeTime(props.value.start), end: DateTime.removeTime(props.value.end) };

/**
 * The draft that still applies to the consumer's range: the one typed against this range, or the
 * one whose clear the consumer took. Once the consumer sets any other range, `ObservedValue` drops
 * the draft from the model, so a later `null` cannot bring it back.
 *
 * @param draft - The model's draft.
 * @param value - The consumer's range.
 * @returns The draft, or `null` once the consumer set another range.
 */
const liveDraft = (draft: Draft | null, value: DayRange | null): Draft | null =>
  draft !== null && (sameRange(draft.base, value) || (draft.cleared && value === null)) ? draft : null;

/** A range as a subscription's key. */
const rangeKey = (range: DayRange | null): string => (range === null ? "" : presetValue(range));

/**
 * The ends the picker shows: the live draft's, else the consumer's range.
 *
 * @param draft - The model's draft.
 * @param props - The core's props.
 * @returns The shown ends.
 */
export const shownEnds = (draft: Draft | null, props: RangeCoreProps): RangeEnds => {
  const value = valueOf(props);
  return liveDraft(draft, value)?.ends ?? value ?? { start: null, end: null };
};

/** Two days written as a preset's radio value, `start..end` in ISO. */
export const presetValue = (range: DayRange): string =>
  `${DateTime.formatIsoDateUtc(range.start)}..${DateTime.formatIsoDateUtc(range.end)}`;

const fromPresetValue = (value: string): DayRange | null => {
  const [start, end] = value.split("..").map((iso) => DateTime.make(`${iso}T00:00:00Z`));
  return start === undefined || end === undefined || start._tag !== "Some" || end._tag !== "Some"
    ? null
    : { start: DateTime.toUtc(start.value), end: DateTime.toUtc(end.value) };
};

type RangeCoreUpdate = Component.Update<
  typeof RangeCoreModel.Type,
  typeof RangeCoreMessage.Type,
  RangeCoreEvents,
  RangeCoreProps
>;

/**
 * Whether two days make a range the picker emits: in order, each within the bounds and available.
 * The picker's messages word the same checks.
 *
 * @param range - The days.
 * @param min - The earliest valid day, or `null`.
 * @param max - The latest valid day, or `null`.
 * @param isDateUnavailable - The days neither end may be.
 * @returns Whether the range is valid.
 */
export const validRange = (
  range: DayRange,
  min: DateTime.Utc | null,
  max: DateTime.Utc | null,
  isDateUnavailable: ((date: DateTime.Utc) => boolean) | undefined
): boolean =>
  !DateTime.isLessThan(range.end, range.start) &&
  [range.start, range.end].every((end) => !outOfRange(end, min, max) && isDateUnavailable?.(end) !== true);

/** The ends as a range the picker emits, or `null` while they make none. */
const pickedRange = (props: RangeCoreProps, ends: RangeEnds): DayRange | null => {
  if (ends.start === null || ends.end === null) return null;
  const range = { start: ends.start, end: ends.end };
  const min = props.min === undefined ? null : DateTime.removeTime(props.min);
  const max = props.max === undefined ? null : DateTime.removeTime(props.max);
  return validRange(range, min, max, props.isDateUnavailable) ? range : null;
};

/**
 * What ends report to the consumer: `Picked` for a whole, valid range, `Cleared` while the consumer
 * holds a range they no longer make, and nothing otherwise. The same decision keeps a draft across
 * the consumer's `null`, so a draft whose `Picked` the consumer refused is gone once it clears.
 *
 * @param props - The core's props.
 * @param ends - The ends.
 * @param base - The consumer's range the ends were typed against.
 * @returns The event, or `null`.
 */
const reported = (props: RangeCoreProps, ends: RangeEnds, base: DayRange | null): RangeCoreEvents | null => {
  const range = pickedRange(props, ends);
  if (range !== null) return RangeCoreEvents.Picked(range);
  return base === null ? null : RangeCoreEvents.Cleared();
};

/**
 * Commits the ends a typed end leaves: reports them, and keeps them as the draft until the consumer
 * sets another range. A draft that asked for the range to be cleared stays shown over the `null`.
 */
const commit = ($: RangeCoreUpdate, ends: RangeEnds) => {
  const base = valueOf($.props);
  const event = reported($.props, ends, base);
  const step = $.evolve({ draft: { ends, base, cleared: event?._tag === "Cleared" } });
  return showing($, event === null ? step : step.emit(event), ends.start);
};

/**
 * Asks for the calendar to show `day` when its shown months do not hold it, as the kit's DatePicker
 * asks after a typed date, so the popup opens on the range's start.
 */
const showing = <S extends { emit: (event: RangeCoreEvents) => S }>(
  $: RangeCoreUpdate,
  step: S,
  day: DateTime.Utc | null
): S => {
  if (day === null) return step;
  const first = DateTime.startOf($.props.month, "month");
  const end = DateTime.add(first, { months: $.props.months ?? 1 });
  const shown = !DateTime.isLessThan(day, first) && DateTime.isLessThan(day, end);
  return shown ? step : step.emit(RangeCoreEvents.RequestedMonth({ month: DateTime.startOf(day, "month") }));
};

/** Whether the picker is disabled: by its own prop, or by a disabled fieldset around it. */
const disabledBy = (props: RangeCoreProps, fieldset: { readonly disabled: boolean } | undefined): boolean =>
  props.disabled === true || fieldset?.disabled === true;

const ValidityArgs = Schema.Struct({
  /** The input's custom validity, `""` while valid. */
  message: Schema.String,
  /** The id of the control that takes focus in this input's place, or `""` for the input itself. */
  focusTo: Schema.String,
});

/**
 * Sets an input's custom validity to its message, `""` while valid, so the form around the picker
 * refuses to submit ends that make no valid range, as React Fuse's native validation does. The kit's
 * hidden inputs carry the ends' values, and the browser's checks would pass them. With `focusTo`,
 * the input stands in for that control: a focus the form's validation gives it moves on to the
 * control, as React Fuse's hidden end input moves it to the end's first segment.
 */
const TrackValidity = Mount.makeStream(
  "Fuse.DateRangePicker.Validity",
  { args: ValidityArgs },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (input: unknown, args, changes) => {
    if (!isHTMLElementNamed(input, "input")) return Stream.empty;
    let focusTo = args.focusTo;
    const apply = (next: typeof ValidityArgs.Type) =>
      Effect.sync(() => {
        focusTo = next.focusTo;
        input.setCustomValidity(next.message);
      });
    const forward = Stream.callback<never>(() =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const controller = new AbortController();
          input.addEventListener(
            "focus",
            () => {
              const root = input.getRootNode();
              if (focusTo !== "" && isFocusRoot(root)) root.getElementById(focusTo)?.focus();
            },
            { signal: controller.signal }
          );
          return controller;
        }),
        (controller) => Effect.sync(() => controller.abort())
      )
    );
    const follow = Stream.concat(Stream.make(args), changes).pipe(
      Stream.tap(apply),
      Stream.ensuring(Effect.sync(() => input.setCustomValidity(""))),
      Stream.drain
    );
    return Stream.merge(follow, forward);
  }
);

/** What the nearest `LocaleProvider` shares. */
type ProviderValue = Component.Shared.Value<typeof LocaleProvider>;

/** What a `Fieldset` around the picker shares. */
type FieldsetValue = Component.Shared.Value<typeof Fieldset>;

/** What the core shares with its calendar session: the kit calendar's props. */
const SharedCalendar = RangeCalendarProps;

/**
 * The calendar's props: the consumer's range, month and bounds, the locale and today with the
 * provider's in their place, and the picker's disabled and read-only state.
 */
const calendarProps = (
  props: RangeCoreProps,
  reads: { readonly fieldset: FieldsetValue | undefined; readonly provider: ProviderValue | undefined }
): RangeCalendarProps => ({
  value: props.value,
  month: props.month,
  months: props.months,
  today: todayOf(props, reads.provider),
  min: props.min,
  max: props.max,
  firstDayOfWeek: props.firstDayOfWeek,
  locale: props.locale ?? reads.provider?.locale ?? DEFAULT_LOCALE,
  disabled: disabledBy(props, reads.fieldset),
  readOnly: props.readOnly,
});

/** Today: the `today` prop, else the provider's, else the clock's, as a midnight-UTC day. */
const todayOf = (props: RangeCoreProps, provider: ProviderValue | undefined): DateTime.Utc =>
  DateTime.removeTime(props.today ?? todayFrom({ timeZone: provider?.timeZone, today: provider?.today }));

/** The core of Fuse's DateRangePicker, as a headless component. */
const DateRangePickerCore = Html.component({
  name: "FuseDateRangePicker",
  props: RangeCoreProps,
  model: RangeCoreModel,
  message: RangeCoreMessage,
  events: RangeCoreEvents,
  // The calendar, the presets and the open guard follow a disabled fieldset around the picker, as
  // the kit's Field does; the browser alone would leave the days and the popup enabled. The locale
  // and today come from the nearest provider here, so a `locale` or `today` prop that comes or goes
  // keeps this component, and the typed ends with it.
  reads: {
    fieldset: { owner: Fieldset, optional: true },
    provider: { owner: LocaleProvider, optional: true },
  },
  // The calendar session in the popup reads its props here and reports its range and month.
  shares: {
    value: ({ props, reads }) => calendarProps(props, reads),
    schema: SharedCalendar,
    receives: ["PickedCalendar", "RequestedCalendarMonth"],
  },
  restore: false,
}).make({
  init: () => ({ draft: null, presets: 0 }),
  update: {
    CommittedStart: ($, { date }) => commit($, { ...shownEnds($.model.draft, $.props), start: date }),
    CommittedEnd: ($, { date }) => commit($, { ...shownEnds($.model.draft, $.props), end: date }),
    PickedCalendar: ($, { start, end }) => {
      const event = reported($.props, { start, end }, valueOf($.props));
      const step = $.evolve({ draft: null });
      return (event === null ? step : step.emit(event)).emit(
        RangeCoreEvents.RequestedClose({ reason: "day-press" })
      );
    },
    RequestedCalendarMonth: ($, { month }) => $.emit(RangeCoreEvents.RequestedMonth({ month })),
    RequestedPopoverOpen: ($) =>
      disabledBy($.props, $.reads.fieldset)
        ? $.model
        : $.emit(RangeCoreEvents.RequestedOpen({ reason: "trigger-press" })),
    // The calendar may have paged away from the range, so the close asks for its start's month,
    // and the popup opens on it again, as the DatePicker's does.
    RequestedPopoverClose: ($, { reason }) =>
      showing($, $.emit(RangeCoreEvents.RequestedClose({ reason })), shownEnds($.model.draft, $.props).start),
    PressedOpenKey: ($) => $.emit(RangeCoreEvents.RequestedOpen({ reason: "keyboard" })),
    // The picker gives a preset whose range it would refuse no value, so this one is valid. A new
    // preset revision keys a new calendar session, which drops a first day pressed before it.
    PressedPreset: ($, { value }) => {
      const range = fromPresetValue(value);
      if (range === null) return $.model;
      const event = reported($.props, range, valueOf($.props));
      const step = $.evolve({ draft: null, presets: (presets) => presets + 1 });
      return showing($, event === null ? step : step.emit(event), range.start);
    },
    // The consumer set a range the draft was not typed against and did not clear: the draft is
    // spent, also for a `null` the consumer sets later.
    ObservedValue: ($, { value }) =>
      $.model.draft === null || liveDraft($.model.draft, value) !== null
        ? $.model
        : $.evolve({ draft: null }),
  },
  subscriptions: ({ props, model }) => {
    const value = valueOf(props);
    // Restarts with each range the consumer sets while a draft is held, and reports it.
    return model.draft === null
      ? []
      : [
          Subscription.make("value", [rangeKey(value)], () =>
            Stream.make(RangeCoreMessage.ObservedValue({ value }))
          ),
        ];
  },
  parts: (p, model) => {
    const { props } = p;
    const provider = p.reads.provider;
    const locale = props.locale ?? provider?.locale ?? DEFAULT_LOCALE;
    const today = todayOf(props, provider);
    const ends = shownEnds(model.draft, props);
    const disabled = disabledBy(props, p.reads.fieldset);
    const popupId = p.id("popup");
    const readOnly = props.readOnly === true;
    const validity = p.part((b, message: string, focusTo: string) =>
      b.onMount(TrackValidity({ message, focusTo }))
    );
    const fieldProps = (end: "start" | "end") => ({
      value: ends[end],
      locale,
      name: end === "start" ? props.startName : props.endName,
      form: props.form,
      disabled,
      readOnly: props.readOnly,
      required: props.required,
    });
    return p.child(DateField, {
      key: "start",
      props: fieldProps("start"),
      onEmit: { Committed: ({ date }) => RangeCoreMessage.CommittedStart({ date }) },
      parts: (start) =>
        p.child(DateField, {
          key: "end",
          props: fieldProps("end"),
          onEmit: { Committed: ({ date }) => RangeCoreMessage.CommittedEnd({ date }) },
          parts: (end) =>
            p.child(Popover, {
              props: {
                open: props.open,
                id: popupId,
                side: props.side,
                align: props.align,
                sideOffset: props.sideOffset,
                alignOffset: props.alignOffset,
                collisionAvoidance: props.collisionAvoidance,
                collisionBoundary: props.collisionBoundary,
                collisionPadding: props.collisionPadding,
                sticky: props.sticky,
                positionMethod: props.positionMethod,
                disableAnchorTracking: props.disableAnchorTracking,
                anchor: props.anchor,
                topLayer: props.topLayer,
              },
              onEmit: {
                RequestedOpen: () => RangeCoreMessage.RequestedPopoverOpen(),
                RequestedClose: ({ reason }) => RangeCoreMessage.RequestedPopoverClose({ reason }),
                Settled: () => undefined,
              },
              parts: (popover) =>
                p.child(PickerKeys, {
                  props: { open: props.open, disabled, readOnly },
                  onEmit: {
                    RequestedOpen: () => RangeCoreMessage.PressedOpenKey(),
                    PressedPreset: ({ value }) => RangeCoreMessage.PressedPreset({ value }),
                  },
                  parts: (keys) => ({
                    ...popover,
                    keys,
                    startField: start,
                    endField: end,
                    validity,
                    ends,
                    open: props.open,
                    popupId,
                    // The popup's content stays through its exit, and a quick reopen would keep it,
                    // so closing changes the key too.
                    session: `${props.open ? "open" : "closed"}:${String(model.presets)}`,
                    locale,
                    today,
                  }),
                }),
            }),
        }),
    });
  },
});

const SessionMessage = UiSchema.TaggedEnum({
  Picked: { start: Schema.DateTimeUtc, end: Schema.DateTimeUtc },
  RequestedMonth: { month: Schema.DateTimeUtc },
});

/**
 * The picker's calendar for one session: the kit's RangeCalendar with the props the core shares, its
 * range and month reported to the core. The view draws it inside the popup, which leaves the page
 * while closed, keyed by the core's preset revision. So each popup opens on a new calendar, and a
 * preset starts one, which drops a first day pressed before, as React Fuse's popup starts each
 * calendar over. The kit's RangeCalendar holds that day in its own model and drops it only on its
 * day's Escape. The inputs, the trigger and the popup belong to the core, outside this component,
 * so a new session leaves them in place.
 */
const RangeCalendarSession = Html.component({
  name: "FuseDateRangePickerCalendar",
  model: Schema.Struct({}),
  message: SessionMessage,
  reads: { picker: { owner: DateRangePickerCore } },
  restore: false,
}).make({
  init: () => ({}),
  update: {
    Picked: ($, { start, end }) =>
      $.send(DateRangePickerCore, RangeCoreMessage.PickedCalendar({ start, end })),
    RequestedMonth: ($, { month }) =>
      $.send(DateRangePickerCore, RangeCoreMessage.RequestedCalendarMonth({ month })),
  },
  parts: (p) =>
    p.child(RangeCalendar, {
      props: p.reads.picker,
      onEmit: {
        Picked: ({ start, end }) => SessionMessage.Picked({ start, end }),
        RequestedMonth: ({ month }) => SessionMessage.RequestedMonth({ month }),
      },
      parts: (calendar) => calendar,
    }),
});

/**
 * What drawing the calendar session requires: the core above it, which the core's view provides.
 * The core shares under its own name and its popover's dialog's. Named by those names, so the
 * module's declarations name none of the kit's private modules; `dateRangePickerCore` stops
 * compiling if they differ from the core's own.
 */
export type DateRangePickerCalendarOwner =
  | Component.Shared<"FuseDateRangePicker">
  | Component.Shared<"Dialog">;

/**
 * The core's parts: the popover's, the picker keys, both ends' date fields, the shown ends, the
 * open state and the calendar session's key. Named from the kit's public types, so the module's
 * declarations name none of the kit's private modules.
 */
export type RangeCoreParts = Component.Headless.Parts<typeof Popover> & {
  readonly keys: Component.Headless.Parts<typeof PickerKeys>;
  readonly startField: Component.Headless.Parts<typeof DateField>;
  readonly endField: Component.Headless.Parts<typeof DateField>;
  /**
   * An input with its message as its custom validity, `""` while valid. With `focusTo`, the id of
   * a control, a focus the input takes moves on to that control.
   */
  readonly validity: <B extends View.PartTarget<"input">>(
    element: B,
    message: string,
    focusTo: string
  ) => ReturnType<B["attr"]>;
  readonly ends: RangeEnds;
  readonly open: boolean;
  /** The popup's `id`, which the field box names in `data-dialog-trigger`. */
  readonly popupId: string;
  /** The calendar session's key, which closing the popup and a preset change. */
  readonly session: string;
  /** The locale: the `locale` prop, else the nearest provider's, else `en-US`. */
  readonly locale: SupportedLocale;
  /** Today: the `today` prop, else the nearest provider's, else the clock's. */
  readonly today: DateTime.Utc;
};

/** The kit RangeCalendar's parts, which the calendar session gives its view. */
export type RangeCalendarSessionParts = Component.Headless.Parts<typeof RangeCalendar>;

/**
 * Draws the picker's calendar session inside the core's view.
 *
 * @template Msg - The message the picker's view sends.
 * @template RV - What the view requires.
 * @param h - The consumer's view helper.
 * @param options - The session's key and the view of the kit calendar's parts.
 * @returns The session, which requires the core above it.
 */
export const rangeCalendarSession = <Msg, RV>(
  h: Html.H<Msg>,
  options: {
    readonly key: string;
    readonly view: (parts: RangeCalendarSessionParts) => View.Content<NoInfer<Msg>, RV>;
  }
): View.Content<Msg, RV | DateRangePickerCalendarOwner> => RangeCalendarSession(h, options);

/**
 * Draws the core: the consumer's `view` over its parts.
 *
 * @template Msg - The message the picker's view sends.
 * @template RV - What the view requires.
 * @param h - The consumer's view helper.
 * @param options - The key, the props, the event handler and the view.
 * @returns The core's content.
 */
export const dateRangePickerCore = <Msg, RV>(
  h: Html.H<Msg>,
  options: {
    readonly key: string | undefined;
    readonly props: RangeCoreProps;
    readonly onEmit: (event: RangeCoreEvents) => Msg | undefined;
    readonly view: (parts: RangeCoreParts) => View.Content<NoInfer<Msg>, RV | DateRangePickerCalendarOwner>;
  }
): View.Content<Msg, Exclude<RV, DateRangePickerCalendarOwner>> => DateRangePickerCore(h, options);
