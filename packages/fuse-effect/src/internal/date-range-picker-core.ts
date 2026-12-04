/**
 * The behavior of Fuse's DateRangePicker, built in the kit's style where the kit has no module: two
 * kit `DateField`s for the ends, the kit's `RangeCalendar` in the kit's `Popover`, and Fuse's
 * picker keys. The consumer owns the range, the open state and the month; the ends typed while
 * the range is incomplete or invalid stay in this component's model.
 */
import * as DateTime from "effect/DateTime";
import * as Schema from "effect/Schema";
import * as Struct from "effect/Struct";
import type * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import { DateField, Fieldset, Popover, RangeCalendar } from "effect/ui/kit";
import { DateFieldProps, PopoverDismissReason, RangeCalendarProps } from "effect/ui/kit";
import * as Positioning from "effect/ui/kit/Positioning";
import * as UiSchema from "effect/ui/UiSchema";
import type * as View from "effect/ui/View";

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

/**
 * The core's props: the range calendar's, with the range as the kit's midnight-UTC days, the open
 * state, each end's form name, and the popover's placement.
 */
export const RangeCoreProps = Schema.Struct({
  ...RangeCalendarProps.fields,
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
 * What the core emits. `Changed` carries the ends after a typed commit, a range completed in the
 * calendar, or a preset; the picker decides whether they make a whole, valid range.
 */
export const RangeCoreEvents = UiSchema.TaggedEnum({
  Changed: { start: Schema.NullOr(Schema.DateTimeUtc), end: Schema.NullOr(Schema.DateTimeUtc) },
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

const RangeCoreModel = Schema.Struct({ draft: Schema.NullOr(Draft) });

const RangeCoreMessage = UiSchema.TaggedEnum({
  CommittedStart: { date: Schema.NullOr(Schema.DateTimeUtc) },
  CommittedEnd: { date: Schema.NullOr(Schema.DateTimeUtc) },
  PickedCalendar: { start: Schema.DateTimeUtc, end: Schema.DateTimeUtc },
  RequestedCalendarMonth: { month: Schema.DateTimeUtc },
  RequestedPopoverOpen: {},
  RequestedPopoverClose: { reason: PopoverDismissReason },
  PressedOpenKey: {},
  PressedPreset: { value: Schema.String },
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
 * one whose clear the consumer took.
 *
 * @param draft - The model's draft.
 * @param value - The consumer's range.
 * @returns The draft, or `null` once the consumer set another range.
 */
const liveDraft = (draft: Draft | null, value: DayRange | null): Draft | null =>
  draft !== null && (sameRange(draft.base, value) || (draft.cleared && value === null)) ? draft : null;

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
 * Commits the ends a typed end leaves: emits `Changed`, and keeps them as the draft until the
 * consumer sets another range. While the consumer holds a whole range, the draft is kept for the
 * `null` it may set when the ends are not a whole, valid range.
 */
const commit = ($: RangeCoreUpdate, ends: RangeEnds) => {
  const value = valueOf($.props);
  const draft: Draft = { ends, base: value, cleared: value !== null };
  return showing($, $.evolve({ draft }).emit(RangeCoreEvents.Changed(ends)), ends.start);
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

/** The core of Fuse's DateRangePicker, as a headless component. */
const DateRangePickerCore = Html.component({
  name: "FuseDateRangePicker",
  props: RangeCoreProps,
  model: RangeCoreModel,
  message: RangeCoreMessage,
  events: RangeCoreEvents,
  // The calendar, the presets and the open guard follow a disabled fieldset around the picker, as
  // the kit's Field does; the browser alone would leave the days and the popup enabled.
  reads: { fieldset: { owner: Fieldset, optional: true } },
  restore: false,
}).make({
  init: () => ({ draft: null }),
  update: {
    CommittedStart: ($, { date }) => commit($, { ...shownEnds($.model.draft, $.props), start: date }),
    CommittedEnd: ($, { date }) => commit($, { ...shownEnds($.model.draft, $.props), end: date }),
    PickedCalendar: ($, { start, end }) =>
      $.evolve({ draft: null })
        .emit(RangeCoreEvents.Changed({ start, end }))
        .emit(RangeCoreEvents.RequestedClose({ reason: "day-press" })),
    RequestedCalendarMonth: ($, { month }) => $.emit(RangeCoreEvents.RequestedMonth({ month })),
    RequestedPopoverOpen: ($) =>
      disabledBy($.props, $.reads.fieldset)
        ? $.model
        : $.emit(RangeCoreEvents.RequestedOpen({ reason: "trigger-press" })),
    RequestedPopoverClose: ($, { reason }) => $.emit(RangeCoreEvents.RequestedClose({ reason })),
    PressedOpenKey: ($) => $.emit(RangeCoreEvents.RequestedOpen({ reason: "keyboard" })),
    PressedPreset: ($, { value }) => {
      const range = fromPresetValue(value);
      return range === null
        ? $.model
        : showing($, $.evolve({ draft: null }).emit(RangeCoreEvents.Changed(range)), range.start);
    },
  },
  parts: (p, model) => {
    const { props } = p;
    const ends = shownEnds(model.draft, props);
    const disabled = disabledBy(props, p.reads.fieldset);
    const popupId = p.id("popup");
    const readOnly = props.readOnly === true;
    const fieldProps = (end: "start" | "end") => ({
      value: ends[end],
      locale: props.locale,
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
            p.child(RangeCalendar, {
              props: {
                value: props.value,
                month: props.month,
                months: props.months,
                today: props.today,
                min: props.min,
                max: props.max,
                firstDayOfWeek: props.firstDayOfWeek,
                locale: props.locale,
                disabled,
                readOnly: props.readOnly,
              },
              onEmit: {
                Picked: ({ start: from, end: to }) =>
                  RangeCoreMessage.PickedCalendar({ start: from, end: to }),
                RequestedMonth: ({ month }) => RangeCoreMessage.RequestedCalendarMonth({ month }),
              },
              parts: (calendar) =>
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
                        ...calendar,
                        ...popover,
                        keys,
                        startField: start,
                        endField: end,
                        ends,
                        open: props.open,
                        popupId,
                      }),
                    }),
                }),
            }),
        }),
    });
  },
});

/**
 * The core's parts: the range calendar's and the popover's, the picker keys, both ends' date
 * fields, the shown ends and the open state. Named from the kit's public types, so the module's
 * declarations name none of the kit's private modules.
 */
export type RangeCoreParts = Component.Headless.Parts<typeof RangeCalendar> &
  Component.Headless.Parts<typeof Popover> & {
    readonly keys: Component.Headless.Parts<typeof PickerKeys>;
    readonly startField: Component.Headless.Parts<typeof DateField>;
    readonly endField: Component.Headless.Parts<typeof DateField>;
    readonly ends: RangeEnds;
    readonly open: boolean;
    /** The popup's `id`, which the field box names in `data-dialog-trigger`. */
    readonly popupId: string;
  };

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
    readonly view: (parts: RangeCoreParts) => View.Content<NoInfer<Msg>, RV>;
  }
): View.Content<Msg, RV> => DateRangePickerCore(h, options);
