import type * as Html from "effect/ui/html/Html";

import { AutocompleteField } from "../../src/autocomplete-field";

declare const h: Html.H<"pressed">;

const events = {
  RequestedOpen: () => "pressed" as const,
  RequestedClose: () => "pressed" as const,
  Updated: () => "pressed" as const,
  Highlighted: () => undefined,
  Settled: () => undefined,
};
const cities = [{ value: "Oslo", label: "Oslo" }] as const;

// The field takes the Autocomplete's props, the labeled frame's options, the field box's buttons
// and a status, as React Fuse's AutocompleteField does.
AutocompleteField(h, {
  props: { open: false, value: "", items: cities, name: "city", required: true, readOnly: true },
  onEmit: events,
  label: "City",
  status: "1 city",
  showTrigger: true,
  showClear: true,
  size: "sm",
  input: h.input.attr("placeholder", "Type a city"),
  view: (autocomplete) => h.div.children(autocomplete.itemRow({ element: h.div, value: "Oslo" })),
});
AutocompleteField(h, {
  // @ts-expect-error -- the field always draws its popup, so `inline` is not a prop.
  props: { open: false, value: "", items: cities, inline: true },
  onEmit: events,
});
AutocompleteField(h, {
  props: { open: false, value: "", items: cities },
  onEmit: events,
  // @ts-expect-error -- the input is an `<input>`.
  input: h.button,
});
AutocompleteField(h, {
  props: { open: false, value: "", items: cities },
  // @ts-expect-error -- the field sends `Updated`, so its handler is required.
  onEmit: {
    RequestedOpen: events.RequestedOpen,
    RequestedClose: events.RequestedClose,
    Settled: events.Settled,
  },
});
