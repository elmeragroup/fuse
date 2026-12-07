import type { Slider as KitSlider } from "effect/ui/kit";

import type { SliderParts } from "../../src/slider";
import type { KitParts, Same } from "./same-signature";

// Slider keeps every kit part under its name and with its signature, decorated in place, so a
// consumer composes them as the kit documents. Oracle: the kit's parts.
type Parts = [SliderParts, KitParts<typeof KitSlider>];
export const sliderPartsKeepTheKitsSignatures: [
  Same<Parts[0], Parts[1], "root">,
  Same<Parts[0], Parts[1], "value">,
  Same<Parts[0], Parts[1], "control">,
  Same<Parts[0], Parts[1], "track">,
  Same<Parts[0], Parts[1], "indicator">,
  Same<Parts[0], Parts[1], "thumb">,
  Same<Parts[0], Parts[1], "values">,
  Same<Parts[0], Parts[1], "activeThumbIndex">,
] = [true, true, true, true, true, true, true, true];
