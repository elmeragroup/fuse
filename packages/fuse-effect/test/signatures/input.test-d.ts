import type * as Html from "effect/ui/html/Html";
import type { Input as KitInput, InputElement } from "effect/ui/kit";

import { Input } from "../../src/input";
import type { InputFilter } from "../../src/input";
import type { NumericInput } from "../../src/internal/numeric-filter";
import type { Exactly } from "./same-signature";

declare const h: Html.H<"edited">;

// With `filter` left out or `undefined`, Input is the kit Input: it takes the kit's `{ input }`
// helper and returns the kit's builder. With `"numeric"` or `"off"` it returns the filter's owner,
// which keeps the input mounted as the filter turns on and off, and options whose `filter` may be
// left out return either. Oracles: the kit Input's signature and the owner's type.
declare const kitOptions: Parameters<typeof KitInput<"edited">>[1];
declare const kitHelper: Parameters<typeof KitInput<"edited">>[0];
declare const digitsOnly: boolean;
declare const optionalFilter: { readonly filter?: InputFilter | undefined };
const unfiltered = Input(h, kitOptions);
const fromKitHelper = Input(kitHelper, kitOptions);
const explicitlyUnfiltered = Input(h, { ...kitOptions, filter: undefined });
const numeric = Input(h, { ...kitOptions, filter: "numeric" });
const toggled = Input(h, { ...kitOptions, filter: digitsOnly ? "numeric" : "off" });
const either = Input(h, { ...kitOptions, ...optionalFilter });
export const unfilteredIsTheKits: Exactly<typeof unfiltered, ReturnType<typeof KitInput<"edited">>> = true;
export const kitHelperIsTheKits: Exactly<typeof fromKitHelper, ReturnType<typeof KitInput<"edited">>> = true;
export const undefinedIsTheKits: Exactly<
  typeof explicitlyUnfiltered,
  ReturnType<typeof KitInput<"edited">>
> = true;
export const numericIsTheOwner: Exactly<typeof numeric, NumericInput<"edited", never>> = true;
export const toggledIsTheOwner: Exactly<typeof toggled, NumericInput<"edited", never>> = true;
export const eitherIsEither: Exactly<typeof either, InputElement<"edited"> | NumericInput<"edited", never>> =
  true;

// @ts-expect-error -- the filters are `"numeric"` and `"off"`.
Input(h, { ...kitOptions, filter: "decimal" });
// @ts-expect-error -- the filter's owner draws through the whole view helper, not the kit's `{ input }`.
Input(kitHelper, { ...kitOptions, filter: "numeric" });
