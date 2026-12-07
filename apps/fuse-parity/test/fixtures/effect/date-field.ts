// The labeled DateField and DatePicker, drawn as React Fuse's DateField and DatePickerField draw
// theirs: the box with the input, and for the picker the trigger at the box's end and the calendar
// in the popup. Parity and looks mount these fixtures from here.
import * as DateTime from "effect/DateTime";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { DateField } from "@elmeragroup/fuse-effect/date-field";
import { DatePicker } from "@elmeragroup/fuse-effect/date-picker";

import { datePickerView } from "../../../../../packages/fuse-effect/test/date-picker-view.ts";
import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";
import { calendarDay } from "./calendar";

const DateFieldFixtureProps = Schema.Struct({
  label: Schema.String,
  description: Schema.NullOr(Schema.String),
  errorMessage: Schema.NullOr(Schema.String),
  /** The value's ISO day, or `null` for an empty field. */
  value: Schema.NullOr(Schema.String),
  min: Schema.NullOr(Schema.String),
  max: Schema.NullOr(Schema.String),
  unavailable: Schema.Array(Schema.String),
  size: Schema.Literals(["default", "sm"]),
  invalid: Schema.Boolean,
  disabled: Schema.Boolean,
  readOnly: Schema.Boolean,
  required: Schema.Boolean,
});

/** The date fixtures' props. */
export type DateFieldFixtureOptions = typeof DateFieldFixtureProps.Type;

/**
 * October 14, 2021 in an enabled, valid default-size field labeled "Moving date", with a
 * description, no bounds and no unavailable day.
 */
export const DATE_FIELD_DEFAULTS: DateFieldFixtureOptions = {
  label: "Moving date",
  description: "The day the boxes arrive.",
  errorMessage: null,
  value: "2021-10-14",
  min: null,
  max: null,
  unavailable: [],
  size: "default",
  invalid: false,
  disabled: false,
  readOnly: false,
  required: false,
};

const Message = UiSchema.TaggedEnum({
  Picked: { date: Schema.NullOr(Schema.DateTimeUtc) },
  RequestedOpen: {},
  RequestedClose: {},
  RequestedMonth: { month: Schema.DateTimeUtc },
});

const Model = Schema.Struct({
  date: Schema.NullOr(Schema.DateTimeUtc),
  month: Schema.DateTimeUtc,
  open: Schema.Boolean,
});

const init = ({ props }: { readonly props: DateFieldFixtureOptions }) => ({
  date: props.value === null ? null : calendarDay(props.value),
  month: calendarDay(`${(props.value ?? "2021-10-01").slice(0, 7)}-01`),
  open: false,
});

/** The frame's options, as the React fixture passes them. */
const frameOptions = (p: DateFieldFixtureOptions) => ({
  label: p.label,
  description: p.description ?? undefined,
  errorMessage: p.errorMessage ?? undefined,
  invalid: p.invalid,
  size: p.size,
  min: p.min === null ? undefined : calendarDay(p.min),
  max: p.max === null ? undefined : calendarDay(p.max),
  isDateUnavailable: (date: DateTime.Utc) => p.unavailable.includes(DateTime.formatIsoDateUtc(date)),
});

const DateFieldFixture = Html.component({
  name: "DateFieldFixture",
  props: DateFieldFixtureProps,
  model: Model,
  message: Message,
}).make({
  init,
  update: {
    Picked: ($, { date }) => $.evolve({ date }),
    RequestedOpen: ($) => $.model,
    RequestedClose: ($) => $.model,
    RequestedMonth: ($) => $.model,
  },
  view: (h, model) => {
    const p = h.props;
    return DateField(h, {
      ...frameOptions(p),
      props: {
        value: model.date,
        locale: "en-US",
        disabled: p.disabled,
        readOnly: p.readOnly,
        required: p.required,
      },
      onEmit: { Committed: ({ date }) => Message.Picked({ date }) },
      view: (field) => field.box(h.div).children(field.input(h.input)),
    });
  },
});

const DatePickerFixture = Html.component({
  name: "DatePickerFixture",
  props: DateFieldFixtureProps,
  model: Model,
  message: Message,
}).make({
  init,
  update: {
    Picked: ($, { date }) => $.evolve({ date }),
    RequestedOpen: ($) => $.evolve({ open: true }),
    RequestedClose: ($) => $.evolve({ open: false }),
    RequestedMonth: ($, { month }) => $.evolve({ month }),
  },
  view: (h, model) => {
    const p = h.props;
    const { min, max, ...frame } = frameOptions(p);
    return DatePicker(h, {
      ...frame,
      props: {
        value: model.date,
        open: model.open,
        month: model.month,
        min,
        max,
        today: calendarDay("2030-06-15"),
        locale: "en-US",
        disabled: p.disabled,
        readOnly: p.readOnly,
        required: p.required,
      },
      onEmit: {
        Picked: ({ date }) => Message.Picked({ date }),
        RequestedOpen: () => Message.RequestedOpen(),
        RequestedClose: () => Message.RequestedClose(),
        RequestedMonth: ({ month }) => Message.RequestedMonth({ month }),
      },
      view: (parts) => datePickerView(h, parts),
    });
  },
});

/**
 * Mounts a Fuse DateField.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountDateField = (options: DateFieldFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(DateFieldFixture, options, container, { key }), parent);

/**
 * Mounts a Fuse DatePicker.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountDatePicker = (options: DateFieldFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(DatePickerFixture, options, container, { key }), parent);
