import type { NavigationMenu as KitNavigationMenu } from "effect/ui/kit";

import type { NavigationMenuParts } from "../../src/navigation-menu";
import type { KitParts, Same } from "./same-signature";

// NavigationMenu keeps the kit's skeleton parts under their names and with their signatures, decorated in
// place, so a consumer composes them as the kit documents. Oracle: the kit's parts.
type Parts = [NavigationMenuParts<"pressed">, KitParts<typeof KitNavigationMenu>];
export const navigationMenuPartsKeepTheKitsSignatures: [
  Same<Parts[0], Parts[1], "portal">,
  Same<Parts[0], Parts[1], "positioner">,
  Same<Parts[0], Parts[1], "popup">,
  Same<Parts[0], Parts[1], "viewport">,
  Same<Parts[0], Parts[1], "arrow">,
] = [true, true, true, true, true];
