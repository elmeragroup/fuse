// The labeled DateRangePicker, drawn as React Fuse's DateRangePickerField draws its own: the box with
// the two inputs, the separator and the trigger at its end, and the range calendar in the popup.
// Parity and looks mount this fixture from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { DateRangePicker } from "@elmeragroup/fuse-effect/date-range-picker";

import { dateRangePickerView } from "../../../../../packages/fuse-effect/test/date-range-picker-view.ts";
import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";
import { calendarDay } from "./calendar";

const DateRangePickerFixtureProps = Schema.Struct({
  label: Schema.String,
  description: Schema.NullOr(Schema.String),
  errorMessage: Schema.NullOr(Schema.String),
  /** The range's ISO days, or `null` for an empty picker. */
  start: Schema.NullOr(Schema.String),
  end: Schema.NullOr(Schema.String),
  size: Schema.Literals(["default", "sm"]),
  invalid: Schema.Boolean,
  disabled: Schema.Boolean,
  readOnly: Schema.Boolean,
  required: Schema.Boolean,
});

/** The date range fixture's props. */
export type DateRangePickerFixtureOptions = typeof DateRangePickerFixtureProps.Type;

/** October 5 to 9, 2026 in an enabled, valid default-size picker labeled "Stay", with a description. */
export const DATE_RANGE_PICKER_DEFAULTS: DateRangePickerFixtureOptions = {
  label: "Stay",
  description: "Nights at the cabin",
  errorMessage: null,
  start: "2026-10-05",
  end: "2026-10-09",
  size: "default",
  invalid: false,
  disabled: false,
  readOnly: false,
  required: false,
};

const Range = Schema.Struct({ start: Schema.DateTimeUtc, end: Schema.DateTimeUtc });

const Message = UiSchema.TaggedEnum({
  Picked: { start: Schema.DateTimeUtc, end: Schema.DateTimeUtc },
  Cleared: {},
  RequestedOpen: {},
  RequestedClose: {},
  RequestedMonth: { month: Schema.DateTimeUtc },
});

const DateRangePickerFixture = Html.component({
  name: "DateRangePickerFixture",
  props: DateRangePickerFixtureProps,
  model: Schema.Struct({ range: Schema.NullOr(Range), month: Schema.DateTimeUtc, open: Schema.Boolean }),
  message: Message,
}).make({
  init: ({ props }) => ({
    range:
      props.start === null || props.end === null
        ? null
        : { start: calendarDay(props.start), end: calendarDay(props.end) },
    month: calendarDay(`${(props.start ?? "2026-10-01").slice(0, 7)}-01`),
    open: false,
  }),
  update: {
    Picked: ($, { start, end }) => $.evolve({ range: { start, end } }),
    Cleared: ($) => $.evolve({ range: null }),
    RequestedOpen: ($) => $.evolve({ open: true }),
    RequestedClose: ($) => $.evolve({ open: false }),
    RequestedMonth: ($, { month }) => $.evolve({ month }),
  },
  view: (h, model) => {
    const p = h.props;
    return DateRangePicker(h, {
      label: p.label,
      description: p.description ?? undefined,
      errorMessage: p.errorMessage ?? undefined,
      invalid: p.invalid,
      size: p.size,
      props: {
        value: model.range,
        open: model.open,
        month: model.month,
        today: calendarDay("2030-06-15"),
        locale: "en-US",
        disabled: p.disabled,
        readOnly: p.readOnly,
        required: p.required,
      },
      onEmit: {
        Picked: ({ start, end }) => Message.Picked({ start, end }),
        Cleared: () => Message.Cleared(),
        RequestedOpen: () => Message.RequestedOpen(),
        RequestedClose: () => Message.RequestedClose(),
        RequestedMonth: ({ month }) => Message.RequestedMonth({ month }),
      },
      view: (parts) => dateRangePickerView(h, parts),
    });
  },
});

/**
 * Mounts a Fuse DateRangePicker.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountDateRangePicker = (options: DateRangePickerFixtureOptions, parent?: Element) =>
  mountEffect(
    (container, key) => BrowserHost.mount(DateRangePickerFixture, options, container, { key }),
    parent
  );
