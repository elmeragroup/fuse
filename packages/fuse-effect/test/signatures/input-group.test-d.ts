import type * as Html from "effect/ui/html/Html";
import type { Input as KitInput } from "effect/ui/kit";

import { InputGroup } from "../../src/input-group";
import type { Exactly } from "./same-signature";

declare const h: Html.H<"edited">;

// The kit has no InputGroup. Its control is the kit's Input, so `InputGroup.Input` keeps the kit
// Input's signature. Oracle: the kit Input's own type.
export const inputKeepsTheKitsSignature: Exactly<
  Parameters<typeof InputGroup.Input<"edited">>,
  Parameters<typeof KitInput<"edited">>
> = true;
export const inputReturnsTheKitsResult: Exactly<
  ReturnType<typeof InputGroup.Input<"edited">>,
  ReturnType<typeof KitInput<"edited">>
> = true;

// The parts take the tags React Fuse draws them with.
InputGroup.Root(h.div, { size: "sm" }).children(
  InputGroup.Addon(h.div, { align: "inline-end" }).children(
    InputGroup.Text(h.span).children("kr"),
    InputGroup.Button(h, { size: "icon-sm", element: h.button.attr("aria-label", "Copy") })
  ),
  InputGroup.Input(h, { props: { value: "" }, onUpdate: () => "edited" as const })
);
// @ts-expect-error -- an addon is a `<div>`, as in React Fuse.
InputGroup.Addon(h.span);
// @ts-expect-error -- the addon sizes are the compact ones, not Button's `lg`.
InputGroup.Button(h, { size: "lg" });
// @ts-expect-error -- the control is an `<input>`.
InputGroup.Control(h.div);
// @ts-expect-error -- the field box's sizes are React Fuse's, `sm` and `default`.
InputGroup.Root(h.div, { size: "lg" });
