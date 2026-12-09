import type * as Html from "effect/ui/html/Html";
import { Input as KitInput } from "effect/ui/kit";
import type { InputProps } from "effect/ui/kit";

import { Textarea } from "../../src/textarea";
import type { TextareaOptions, TextareaProps } from "../../src/textarea";
import type { Exactly } from "./same-signature";

declare const h: Html.H<"edited">;

// The kit has no Textarea, so Textarea takes the kit Input's options for a `<textarea>`, and adds
// Fuse's `size` and the `key` of the component it returns. Oracle: the kit Input's own option and
// prop types.
type KitInputOptions = Parameters<typeof KitInput<"edited">>[1];

export const sameOptionNames: Exactly<
  Exclude<keyof TextareaOptions<"edited", never>, "size" | "key">,
  keyof KitInputOptions
> = true;
export const sameProps: Exactly<TextareaProps, InputProps> = true;
export const sameUpdate: Exactly<TextareaOptions<"edited", never>["onUpdate"], KitInputOptions["onUpdate"]> =
  true;

KitInput(h, { props: { value: "" }, onUpdate: () => "edited" as const });
Textarea(h, { props: { value: "" }, onUpdate: () => "edited" as const });

// @ts-expect-error -- the element is the consumer's `<textarea>`, not an `<input>`.
Textarea(h, { element: h.input, props: { value: "" } });
