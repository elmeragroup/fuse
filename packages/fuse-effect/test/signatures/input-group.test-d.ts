import type * as Html from "effect/ui/html/Html";
import type { Input as KitInput, InputElement } from "effect/ui/kit";

import type { InputFilter } from "../../src/input";
import { InputGroup } from "../../src/input-group";
import type { InputGroupInputOptions } from "../../src/input-group";
import type { NumericInput } from "../../src/internal/numeric-filter";
import type { Exactly } from "./same-signature";

declare const h: Html.H<"edited">;

// The kit has no InputGroup. Its control is the kit's Input, so an unfiltered `InputGroup.Input`
// takes the kit Input's options and returns its result. Oracle: the kit Input's own type.
type KitInputOptions = Parameters<typeof KitInput<"edited">>[1];
export const inputKeepsTheKitsOptions: Exactly<
  Omit<InputGroupInputOptions<"edited", never>, "filter">,
  KitInputOptions
> = true;
declare const kitOptions: KitInputOptions;
const unfiltered = InputGroup.Input(h, kitOptions);
export const inputReturnsTheKitsResult: Exactly<
  typeof unfiltered,
  ReturnType<typeof KitInput<"edited">>
> = true;

// With `filter` left out or `undefined` it also takes the kit's `{ input }` helper. With `"numeric"`
// or `"off"` it returns the filter's owner, which keeps the input mounted as the filter turns on and
// off, and options whose `filter` may be left out return either. Oracles: the kit Input's signature
// and the owner's type.
declare const kitHelper: Parameters<typeof KitInput<"edited">>[0];
declare const digitsOnly: boolean;
declare const optionalFilter: { readonly filter?: InputFilter | undefined };
const fromKitHelper = InputGroup.Input(kitHelper, kitOptions);
const explicitlyUnfiltered = InputGroup.Input(h, { ...kitOptions, filter: undefined });
const toggled = InputGroup.Input(h, { ...kitOptions, filter: digitsOnly ? "numeric" : "off" });
const either = InputGroup.Input(h, { ...kitOptions, ...optionalFilter });
export const kitHelperIsTheKits: Exactly<typeof fromKitHelper, ReturnType<typeof KitInput<"edited">>> = true;
export const undefinedIsTheKits: Exactly<
  typeof explicitlyUnfiltered,
  ReturnType<typeof KitInput<"edited">>
> = true;
export const toggledIsTheOwner: Exactly<typeof toggled, NumericInput<"edited", never>> = true;
export const eitherIsEither: Exactly<typeof either, InputElement<"edited"> | NumericInput<"edited", never>> =
  true;

// The parts take the tags React Fuse draws them with.
InputGroup.Root(h, {
  size: "sm",
  children: [
    InputGroup.Addon(h.div, { align: "inline-end" }).children(
      InputGroup.Text(h.span).children("kr"),
      InputGroup.Button(h, { size: "icon-sm", element: h.button.attr("aria-label", "Copy") })
    ),
    InputGroup.Input(h, { props: { value: "" }, onUpdate: () => "edited" as const }),
  ],
});
// @ts-expect-error -- an addon is a `<div>`, as in React Fuse.
InputGroup.Addon(h.span);
// @ts-expect-error -- the addon sizes are the compact ones, not Button's `lg`.
InputGroup.Button(h, { size: "lg" });
// @ts-expect-error -- the control is an `<input>`.
InputGroup.Control(h.div);
// @ts-expect-error -- the field box's sizes are React Fuse's, `sm` and `default`.
InputGroup.Root(h, { size: "lg" });
// @ts-expect-error -- the field box is a `<div>`, as in React Fuse.
InputGroup.Root(h, { element: h.span });
