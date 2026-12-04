import type * as Html from "effect/ui/html/Html";
import type { Input as KitInput } from "effect/ui/kit";

import { SearchField } from "../../src/search-field";
import type { SearchFieldOptions } from "../../src/search-field";
import type { Exactly } from "./same-signature";

declare const h: Html.H<"edited">;

// The kit has no SearchField. It is built as the kit's Input: the same `element` and `onUpdate`.
// Oracle: the kit Input's own option types.
type KitInputOptions = Parameters<typeof KitInput<"edited">>[1];

export const sameUpdate: Exactly<
  SearchFieldOptions<"edited", never>["onUpdate"],
  KitInputOptions["onUpdate"]
> = true;
export const sameElement: Exactly<
  SearchFieldOptions<"edited", never>["element"],
  KitInputOptions["element"]
> = true;

SearchField(h, {
  props: { value: "", readOnly: true },
  element: h.input.attr("name", "q"),
  onUpdate: () => "edited" as const,
  onSubmit: () => "edited" as const,
  onClear: () => "edited" as const,
  label: "Search",
  size: "sm",
});
// @ts-expect-error -- the value is a string, as the kit Input's.
SearchField(h, { props: { value: null } });
// @ts-expect-error -- the element is the consumer's `<input>`.
SearchField(h, { props: { value: "" }, element: h.textarea });
