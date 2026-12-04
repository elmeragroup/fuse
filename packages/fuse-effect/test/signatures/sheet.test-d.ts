import type { Drawer as KitDrawer } from "effect/ui/kit";

import type { SheetParts } from "../../src/sheet";
import type { KitParts, Same } from "./same-signature";

// Sheet keeps the kit's skeleton parts under their names and with their signatures, decorated in
// place, so a consumer composes them as the kit documents. Oracle: the kit's parts.
type Parts = [SheetParts<"pressed">, KitParts<typeof KitDrawer>];
export const sheetPartsKeepTheKitsSignatures: [
  Same<Parts[0], Parts[1], "portal">,
  Same<Parts[0], Parts[1], "backdrop">,
  Same<Parts[0], Parts[1], "viewport">,
  Same<Parts[0], Parts[1], "popup">,
  Same<Parts[0], Parts[1], "content">,
] = [true, true, true, true, true];
