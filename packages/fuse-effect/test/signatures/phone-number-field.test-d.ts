import type * as Html from "effect/ui/html/Html";

import { PhoneNumberField } from "../../src/phone-number-field";

declare const h: Html.H<"changed">;

const events = {
  Updated: () => "changed" as const,
  UpdatedCountry: () => "changed" as const,
  RequestedOpen: () => undefined,
  RequestedClose: () => undefined,
};

// The consumer owns the number and the popup, and the country when it controls it.
PhoneNumberField(h, {
  props: { value: "", open: false, countryCode: "SE", countries: ["NO", "SE"], outputFormat: "national" },
  onEmit: events,
  label: "Mobile",
  size: "sm",
  input: h.input.attr("placeholder", "412 34 567"),
  endContent: h.button.children("Call"),
});

PhoneNumberField(h, {
  // @ts-expect-error -- the number is the consumer's, so `value` is required.
  props: { open: false },
  onEmit: events,
});

PhoneNumberField(h, {
  // @ts-expect-error -- the formats are React Fuse's.
  props: { value: "", open: false, outputFormat: "pretty" },
  onEmit: events,
});

PhoneNumberField(h, {
  props: { value: "", open: false },
  onEmit: events,
  // @ts-expect-error -- the number input is an `<input>`, as in React Fuse.
  input: h.textarea,
});

PhoneNumberField(h, {
  props: { value: "", open: false },
  onEmit: events,
  // @ts-expect-error -- the field box's sizes are React Fuse's, `sm` and `default`.
  size: "lg",
});
