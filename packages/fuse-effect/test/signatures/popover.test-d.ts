import type { Popover as KitPopover } from "effect/ui/kit";

import type { PopoverParts } from "../../src/popover";
import type { KitParts, Same } from "./same-signature";

// Popover keeps the kit's skeleton parts under their names and with their signatures, decorated in
// place, so a consumer composes them as the kit documents. Oracle: the kit's parts.
type Parts = [PopoverParts<"pressed">, KitParts<typeof KitPopover>];
export const popoverPartsKeepTheKitsSignatures: [
  Same<Parts[0], Parts[1], "portal">,
  Same<Parts[0], Parts[1], "positioner">,
  Same<Parts[0], Parts[1], "popup">,
  Same<Parts[0], Parts[1], "arrow">,
] = [true, true, true, true];
