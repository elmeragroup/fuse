import type * as Html from "effect/ui/html/Html";

import { TextareaField } from "../../src/textarea-field";

declare const h: Html.H<"edited">;

// The textarea's native attributes and classes ride on the consumer's `h.textarea`.
TextareaField(h, {
  label: "Bio",
  props: { value: "" },
  onUpdate: () => "edited" as const,
  element: h.textarea.attr("rows", "4"),
});
TextareaField(h, {
  label: "Bio",
  props: { value: "" },
  // @ts-expect-error -- the control is a `<textarea>`.
  element: h.input,
});
TextareaField(h, {
  label: "Bio",
  props: { value: "" },
  // @ts-expect-error -- React Fuse's TextareaField has no pending or success mark.
  pending: true,
});
