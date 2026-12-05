import type { Autocomplete as KitAutocomplete } from "effect/ui/kit";

import type { AutocompleteParts } from "../../src/autocomplete";
import type { KitParts, Same } from "./same-signature";

// Autocomplete keeps every kit part under its name and with its signature, decorated in place, so
// a consumer composes them as the kit documents. Oracle: the kit's parts.
type Parts = [AutocompleteParts<"pressed">, KitParts<typeof KitAutocomplete>];
export const autocompletePartsKeepTheKitsSignatures: [
  Same<Parts[0], Parts[1], "inputGroup">,
  Same<Parts[0], Parts[1], "input">,
  Same<Parts[0], Parts[1], "trigger">,
  Same<Parts[0], Parts[1], "icon">,
  Same<Parts[0], Parts[1], "clear">,
  Same<Parts[0], Parts[1], "backdrop">,
  Same<Parts[0], Parts[1], "positioner">,
  Same<Parts[0], Parts[1], "popup">,
  Same<Parts[0], Parts[1], "list">,
  Same<Parts[0], Parts[1], "item">,
  Same<Parts[0], Parts[1], "group">,
  Same<Parts[0], Parts[1], "groupLabel">,
  Same<Parts[0], Parts[1], "separator">,
  Same<Parts[0], Parts[1], "empty">,
  Same<Parts[0], Parts[1], "status">,
] = [true, true, true, true, true, true, true, true, true, true, true, true, true, true, true];
