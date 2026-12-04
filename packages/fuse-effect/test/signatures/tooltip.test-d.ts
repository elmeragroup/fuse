import type { Tooltip as KitTooltip } from "effect/ui/kit";

import type { TooltipParts } from "../../src/tooltip";
import type { KitParts, Same } from "./same-signature";

// Tooltip keeps the kit's skeleton parts under their names and with their signatures, decorated in
// place, so a consumer composes them as the kit documents. Oracle: the kit's parts.
type Parts = [TooltipParts<"pressed">, KitParts<typeof KitTooltip>];
export const tooltipPartsKeepTheKitsSignatures: [
  Same<Parts[0], Parts[1], "positioner">,
  Same<Parts[0], Parts[1], "popup">,
  Same<Parts[0], Parts[1], "arrow">,
] = [true, true, true];
