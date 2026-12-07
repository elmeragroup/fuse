import * as DateTime from "effect/DateTime";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { TimeOfDay } from "effect/ui/kit";
import * as UiSchema from "effect/ui/UiSchema";
import { page, userEvent } from "vitest/browser";

import { DateRangePicker } from "../src/date-range-picker";
import { FieldSet } from "../src/field";
import { LocaleProvider, SupportedLocaleSchema } from "../src/locale-provider";
import { dateRangePickerView } from "./date-range-picker-view";
import { mountEffect } from "./mount";

// The DateRangePicker suites' fixture. Today is June 15, 2030, outside every month a case shows,
// as in Fuse's Calendar suite.

const FixtureProps = Schema.Struct({
  start: Schema.NullOr(Schema.String),
  end: Schema.NullOr(Schema.String),
  min: Schema.NullOr(Schema.String),
  label: Schema.NullOr(Schema.String),
  months: Schema.Finite,
  required: Schema.Boolean,
  readOnly: Schema.Boolean,
  setDisabled: Schema.Boolean,
  invalid: Schema.Boolean,
  errorMessage: Schema.NullOr(Schema.String),
  presets: Schema.Boolean,
  withTime: Schema.Boolean,
  saveButton: Schema.Boolean,
  requiredMessage: Schema.NullOr(Schema.String),
  width: Schema.NullOr(Schema.Finite),
  disableOnPick: Schema.Boolean,
  requiredLink: Schema.Boolean,
  minOnF2: Schema.NullOr(Schema.String),
  largeText: Schema.Boolean,
  /** Whether the consumer logs a `Picked` and keeps the range it holds. */
  declinePick: Schema.Boolean,
  /** Whether the picker sits after the form and names it by `form`. */
  externalForm: Schema.Boolean,
  /** Whether the first `RequestedMonth` disables the picker and closes it. */
  fenceOnMonth: Schema.Boolean,
  /** Whether each named time is required and starts empty, with `withTime`. */
  timeRequired: Schema.Boolean,
  /** Whether each time names no form of its own, so it takes the picker's, with `withTime`. */
  inheritTimeForm: Schema.Boolean,
  /** Whether "This week" lists its end before its start, with `presets`. */
  reversedPreset: Schema.Boolean,
  /** The locale of a `LocaleProvider` around the form, or none. */
  provider: Schema.NullOr(SupportedLocaleSchema),
});

export type FixtureOptions = typeof FixtureProps.Type;

const DEFAULTS: FixtureOptions = {
  start: "2026-10-05",
  end: "2026-10-09",
  min: null,
  label: "Stay",
  months: 1,
  required: false,
  readOnly: false,
  setDisabled: false,
  invalid: false,
  errorMessage: null,
  presets: false,
  withTime: false,
  saveButton: false,
  requiredMessage: null,
  width: null,
  disableOnPick: false,
  requiredLink: false,
  minOnF2: null,
  largeText: false,
  declinePick: false,
  externalForm: false,
  fenceOnMonth: false,
  timeRequired: false,
  inheritTimeForm: false,
  reversedPreset: false,
  provider: null,
};

const Message = UiSchema.TaggedEnum({
  Picked: { start: Schema.DateTimeUtc, end: Schema.DateTimeUtc },
  Cleared: {},
  RequestedOpen: { reason: Schema.String },
  RequestedClose: { reason: Schema.String },
  RequestedMonth: { month: Schema.DateTimeUtc },
  CommittedTime: { time: Schema.NullOr(TimeOfDay) },
  Submitted: { fields: Schema.String },
  PressedKey: { key: Schema.String },
});

export const day = (iso: string): DateTime.Utc => DateTime.makeUnsafe(`${iso}T00:00:00Z`);
const iso = (date: DateTime.Utc) => DateTime.formatIsoDateUtc(date);

const PRESETS = [
  ["This week", "2026-10-05", "2026-10-11"],
  ["Autumn break", "2026-10-19", "2026-10-23"],
] as const;

/** The booking form's id, which the picker names with `externalForm`. */
const BOOKING_FORM = "booking";

/** The range F8 sets, as a consumer's own update would. */
const SET_RANGE = { start: day("2026-10-26"), end: day("2026-10-30") };

/**
 * A Fuse DateRangePicker in a form, its range, month and open state in the model, and its events
 * printed. Keys stand in for a consumer's own updates, without moving focus: F2 sets `minOnF2`,
 * F4 clears the range, F6 enables a picker a `Picked` or a month disabled, F7 sets the range the
 * props started with, F8 sets the range to October 26–30, and F9 passes `locale` where the
 * provider's default stood.
 */
const Fixture = Html.component({
  name: "DateRangePickerFixture",
  props: FixtureProps,
  model: Schema.Struct({
    range: Schema.NullOr(Schema.Struct({ start: Schema.DateTimeUtc, end: Schema.DateTimeUtc })),
    month: Schema.DateTimeUtc,
    open: Schema.Boolean,
    /** Whether a `Picked` disabled the fieldset, with `disableOnPick`. */
    fenced: Schema.Boolean,
    /** The bound F2 set, with `minOnF2`. */
    lateMin: Schema.NullOr(Schema.String),
    /** Whether F9 passed `locale`. */
    localeSet: Schema.Boolean,
    events: Schema.Array(Schema.String),
  }),
  message: Message,
}).make({
  init: ({ props }) => ({
    range:
      props.start === null || props.end === null ? null : { start: day(props.start), end: day(props.end) },
    month: day(`${(props.start ?? "2026-10-01").slice(0, 7)}-01`),
    open: false,
    fenced: false,
    lateMin: null,
    localeSet: false,
    events: [],
  }),
  update: {
    Picked: ($, { start, end }) =>
      $.evolve({
        range: $.props.declinePick ? $.model.range : { start, end },
        fenced: $.model.fenced || $.props.disableOnPick,
        events: (events) => [...events, `picked ${iso(start)}..${iso(end)}`],
      }),
    Cleared: ($) => $.evolve({ range: null, events: (events) => [...events, "cleared"] }),
    RequestedOpen: ($, { reason }) =>
      $.evolve({ open: true, events: (events) => [...events, `open ${reason}`] }),
    RequestedClose: ($, { reason }) =>
      $.evolve({ open: false, events: (events) => [...events, `close ${reason}`] }),
    RequestedMonth: ($, { month }) =>
      $.props.fenceOnMonth && !$.model.fenced
        ? $.evolve({ month, fenced: true, open: false })
        : $.evolve({ month }),
    CommittedTime: ($, { time }) => $.evolve({ events: (events) => [...events, `time ${time ?? "null"}`] }),
    Submitted: ($, { fields }) => $.evolve({ events: (events) => [...events, `submit ${fields}`] }),
    PressedKey: ($, { key }) => {
      switch (key) {
        case "F2":
          return $.evolve({ lateMin: $.props.minOnF2 });
        case "F4":
          return $.evolve({ range: null });
        case "F6":
          return $.evolve({ fenced: false });
        case "F7":
          return $.evolve({
            range:
              $.props.start === null || $.props.end === null
                ? null
                : { start: day($.props.start), end: day($.props.end) },
          });
        case "F8":
          return $.evolve({ range: SET_RANGE });
        case "F9":
          return $.evolve({ localeSet: true });
        default:
          return $.model;
      }
    },
  },
  view: (h, model) => {
    const p = h.props;
    const form = p.externalForm ? BOOKING_FORM : undefined;
    const time = (value: string, name: string) =>
      p.withTime
        ? {
            props: {
              value: p.timeRequired ? null : TimeOfDay.make(value),
              name,
              form: p.inheritTimeForm ? undefined : form,
              required: p.timeRequired,
            },
            onEmit: {
              Committed: ({ time: next }: { readonly time: TimeOfDay | null }) =>
                Message.CommittedTime({ time: next }),
            },
          }
        : undefined;
    const picker = DateRangePicker(h, {
      label: p.label ?? undefined,
      description: "Nights at the cabin",
      errorMessage: p.errorMessage ?? undefined,
      requiredMessage: p.requiredLink
        ? ["Pick your nights. ", h.a.attr("href", "#nights").children("Read more")]
        : (p.requiredMessage ?? undefined),
      invalid: p.invalid,
      props: {
        value: model.range,
        open: model.open,
        month: model.month,
        months: p.months,
        today: day("2030-06-15"),
        locale: model.localeSet ? "en-US" : undefined,
        min: (model.lateMin ?? p.min) === null ? undefined : day(model.lateMin ?? p.min ?? ""),
        startName: "from",
        endName: "to",
        form,
        required: p.required,
        readOnly: p.readOnly,
      },
      startTime: time("14:00", "checkIn"),
      endTime: time("11:00", "checkOut"),
      onEmit: {
        Picked: ({ start, end }) => Message.Picked({ start, end }),
        Cleared: () => Message.Cleared(),
        RequestedOpen: ({ reason }) => Message.RequestedOpen({ reason }),
        RequestedClose: ({ reason }) => Message.RequestedClose({ reason }),
        RequestedMonth: ({ month }) => Message.RequestedMonth({ month }),
      },
      view: (parts) =>
        dateRangePickerView(
          h,
          parts,
          p.presets
            ? parts.presets(h.div).children(
                ...PRESETS.map(([text, start, end]) => {
                  const reversed = p.reversedPreset && text === "This week";
                  const range = { start: day(reversed ? end : start), end: day(reversed ? start : end) };
                  return parts
                    .preset({ element: h.label, range })
                    .key(text)
                    .children(parts.presetInput({ element: h.input, range }), text);
                })
              )
            : null
        ),
    });
    const fieldSet = FieldSet(h, {
      props: { disabled: p.setDisabled || model.fenced ? true : undefined },
      view: (set) =>
        set
          .root(h.fieldset)
          .children(
            set.legend(h.div).children("Plans"),
            p.width === null
              ? picker
              : h.div
                  .attr("style", `width: ${String(p.width)}px${p.largeText ? "; --control-text: 32px" : ""}`)
                  .children(picker)
          ),
    });
    const body = h.form
      .attrs({ "aria-label": "Booking", id: BOOKING_FORM })
      .on("keydown", ({ key }) =>
        ["F2", "F4", "F6", "F7", "F8", "F9"].includes(key) ? Message.PressedKey({ key }) : undefined
      )
      .on(
        "submit",
        ({ fields }) =>
          p.saveButton ? Message.Submitted({ fields: new URLSearchParams(fields).toString() }) : undefined,
        { preventDefault: true }
      )
      .children(
        p.externalForm ? null : fieldSet,
        h.button.attr("type", "button").children("After"),
        // A submit button lets Enter in the form submit it, which a preset's Enter must not.
        p.saveButton ? h.button.attr("type", "submit").children("Save") : null,
        h.output.attr("aria-label", "Events").children(model.events.join(","))
      );
    const content = p.externalForm ? h.div.children(body, fieldSet) : body;
    return p.provider === null
      ? content
      : LocaleProvider(h, { props: { locale: p.provider }, view: () => content });
  },
});

export const mount = (options: Partial<FixtureOptions> = {}) =>
  mountEffect((container, key) =>
    BrowserHost.mount(Fixture, { ...DEFAULTS, ...options }, container, { key })
  );

export const startInput = (label = "Stay") =>
  page.getByRole("textbox", { name: `Start Date, ${label}`, exact: true });
export const endInput = (label = "Stay") =>
  page.getByRole("textbox", { name: `End Date, ${label}`, exact: true });
export const group = () => page.getByRole("group", { name: "Stay", exact: true });
export const trigger = () => page.getByRole("button", { name: "Calendar Stay" });
export const dialog = () => page.getByRole("dialog", { name: "Calendar Stay" });
export const events = () => page.getByRole("status", { name: "Events" });
export const after = () => page.getByRole("button", { name: "After" });
export const dayButton = (name: string) => page.getByRole("button", { name, exact: true });
export const presetGroup = () => page.getByRole("radiogroup", { name: "Date presets" });
export const REVERSED = "Start date must be before end date.";

/** The booking form. */
export const form = (): HTMLFormElement => {
  const element = page.getByRole("form", { name: "Booking" }).element();
  if (!(element instanceof HTMLFormElement)) throw new Error("Expected the booking form");
  return element;
};

/** What the booking form would submit now, as a query string. */
export const formFields = (): string =>
  new URLSearchParams(
    // The form holds no file input, so each value is text.
    [...new FormData(form())].map(([name, value]) => [name, Schema.decodeUnknownSync(Schema.String)(value)])
  ).toString();

/** Types `text` into an input in place of its text, and commits it by leaving for After. */
export const typeInto = async (input: ReturnType<typeof startInput>, text: string) => {
  await userEvent.fill(input, text);
  await userEvent.click(after());
};
