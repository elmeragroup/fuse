import * as DateTime from "effect/DateTime";
import type * as Html from "effect/ui/html/Html";
import type { Popover as KitPopover, RangeCalendar as KitRangeCalendar } from "effect/ui/kit";

import { DateRangePicker } from "../../src/date-range-picker";
import type { DateRangePickerParts } from "../../src/date-range-picker";
import type { KitParts, Same } from "./same-signature";

declare const h: Html.H<"picked">;

type Picker = DateRangePickerParts<"picked">;
/** The calendar's parts, which `picker.calendar` gives its view. */
type Calendar = Parameters<Parameters<Picker["calendar"]>[0]>[0];
type KitCalendar = KitParts<typeof KitRangeCalendar>;
type KitPopoverParts = KitParts<typeof KitPopover>;
type Month = Calendar["months"][number];
type KitMonth = KitCalendar["months"][number];

// The kit parts the picker composes keep the kit's signatures: the range calendar's and the
// popover's.
export const dateRangePickerPartsKeepTheKitsSignatures: [
  Same<Calendar, KitCalendar, "root">,
  Same<Calendar, KitCalendar, "previous">,
  Same<Calendar, KitCalendar, "next">,
  Same<Calendar, KitCalendar, "weekday">,
  Same<Calendar, KitCalendar, "anchor">,
  Same<Picker, KitPopoverParts, "portal">,
  Same<Picker, KitPopoverParts, "positioner">,
  Same<Picker, KitPopoverParts, "popup">,
  Same<Month, KitMonth, "heading">,
  Same<Month, KitMonth, "grid">,
  Same<Month, KitMonth, "cell">,
  Same<Month, KitMonth, "day">,
] = [true, true, true, true, true, true, true, true, true, true, true, true];

const day = DateTime.makeUnsafe("2026-10-14T00:00:00Z");

const events = {
  Picked: () => "picked" as const,
  Cleared: () => undefined,
  RequestedOpen: () => undefined,
  RequestedClose: () => undefined,
  RequestedMonth: () => undefined,
};
const view = (picker: Picker) =>
  picker
    .pickerRoot(h.div)
    .children(picker.group(h.div).children(picker.startInput(h.input), picker.endInput(h.input)));

// The picker reads today from the provider when it is left out.
DateRangePicker(h, { props: { value: null, open: false, month: day }, onEmit: events, view });

DateRangePicker(h, {
  props: { value: { start: day, end: day }, open: false, month: day },
  // @ts-expect-error -- every event needs its handler, as a kit component's `onEmit` does.
  onEmit: { Picked: () => "picked" as const },
  view,
});

DateRangePicker(h, {
  props: { value: null, open: false, month: day },
  onEmit: events,
  // @ts-expect-error -- the box's sizes are the field box's, `sm` and `default`.
  size: "lg",
  view,
});
