import type { Menu as KitMenu } from "effect/ui/kit";

import type { DropdownMenuParts } from "../../src/dropdown-menu";
import type { KitParts, Same } from "./same-signature";

// DropdownMenu keeps the kit's skeleton parts under their names and with their signatures, decorated in
// place, so a consumer composes them as the kit documents. Oracle: the kit's parts.
type Parts = [DropdownMenuParts<"pressed">, KitParts<typeof KitMenu>];
export const dropdownMenuPartsKeepTheKitsSignatures: [
  Same<Parts[0], Parts[1], "backdrop">,
  Same<Parts[0], Parts[1], "positioner">,
  Same<Parts[0], Parts[1], "popup">,
  Same<Parts[0], Parts[1], "checkboxItem">,
  Same<Parts[0], Parts[1], "checkboxItemIndicator">,
  Same<Parts[0], Parts[1], "radioItem">,
  Same<Parts[0], Parts[1], "radioItemIndicator">,
] = [true, true, true, true, true, true, true];
