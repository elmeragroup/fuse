import type * as Html from "effect/ui/html/Html";

import { TextField } from "../../src/text-field";

declare const h: Html.H<"edited">;

// The input's native attributes ride on the consumer's `h.input`, the builder the kit's Input takes.
TextField(h, {
  label: "Email",
  props: { value: "" },
  onUpdate: () => "edited" as const,
  element: h.input.attr("name", "email"),
});
TextField(h, {
  label: "Email",
  props: { value: "" },
  // @ts-expect-error -- the control is an `<input>`.
  element: h.textarea,
});
TextField(h, {
  label: "Email",
  props: { value: "" },
  // @ts-expect-error -- the looks are `card` and `inline`.
  variant: "outline",
});
