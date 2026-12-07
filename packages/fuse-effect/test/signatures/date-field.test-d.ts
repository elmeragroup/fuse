import * as DateTime from "effect/DateTime";
import type * as Html from "effect/ui/html/Html";
import { DateField as KitDateField, DatePicker as KitDatePicker } from "effect/ui/kit";

import { DateField } from "../../src/date-field";
import type { DateFieldParts } from "../../src/date-field";
import { DatePicker } from "../../src/date-picker";
import type { DatePickerParts } from "../../src/date-picker";
import type { KitParts, Same } from "./same-signature";

declare const h: Html.H<"picked">;

type KitField = KitParts<typeof KitDateField>;
type Field = DateFieldParts<"picked">;
type KitPicker = KitParts<typeof KitDatePicker>;
type Picker = DatePickerParts<"picked">;
type Month = Picker["months"][number];
type KitMonth = KitPicker["months"][number];

// The parts Fuse draws keep the kit's signatures.
export const dateFieldPartsKeepTheKitsSignatures: [
  Same<Field, KitField, "input">,
  Same<Field, KitField, "pattern">,
  Same<Field, KitField, "value">,
] = [true, true, true];

export const datePickerPartsKeepTheKitsSignatures: [
  Same<Picker, KitPicker, "input">,
  Same<Picker, KitPicker, "trigger">,
  Same<Picker, KitPicker, "positioner">,
  Same<Picker, KitPicker, "popup">,
  Same<Picker, KitPicker, "root">,
  Same<Picker, KitPicker, "previous">,
  Same<Picker, KitPicker, "next">,
  Same<Picker, KitPicker, "weekday">,
  Same<Picker, KitPicker, "open">,
  Same<Month, KitMonth, "heading">,
  Same<Month, KitMonth, "grid">,
  Same<Month, KitMonth, "cell">,
  Same<Month, KitMonth, "day">,
] = [true, true, true, true, true, true, true, true, true, true, true, true, true];

const day = DateTime.makeUnsafe("2026-10-14T00:00:00Z");

// A view the kit accepts compiles against the wrapper too.
const fieldView = (field: Field | KitField) => field.input(h.input).attr("placeholder", field.pattern);
KitDateField(h, { props: { value: day }, onEmit: { Committed: () => "picked" as const }, view: fieldView });
DateField(h, { props: { value: day }, onEmit: { Committed: () => "picked" as const }, view: fieldView });

DateField(h, {
  // @ts-expect-error -- React Fuse's provider takes Fuse's supported locales.
  props: { value: null, locale: "de-DE" },
  onEmit: { Committed: () => "picked" as const },
  view: fieldView,
});

const pickerEvents = {
  Picked: () => "picked" as const,
  RequestedOpen: () => undefined,
  RequestedClose: () => undefined,
  RequestedMonth: () => undefined,
};
const pickerView = (picker: Picker | KitPicker) =>
  h.div.children(
    picker.input(h.input),
    picker.trigger(h.button),
    picker.positioner(h.div).children(picker.popup(h.div).children(picker.root(h.div)))
  );
KitDatePicker(h, {
  props: { value: day, open: false, month: day, today: day },
  onEmit: pickerEvents,
  view: pickerView,
});
// Fuse's picker reads today from the provider when it is left out.
DatePicker(h, { props: { value: day, open: false, month: day }, onEmit: pickerEvents, view: pickerView });

DatePicker(h, {
  props: { value: day, open: false, month: day },
  onEmit: pickerEvents,
  // @ts-expect-error -- the box's sizes are the field box's, `sm` and `default`.
  size: "lg",
  view: pickerView,
});
