import { createStringDictionary } from "@elmeragroup/fuse-core/intl/create-string-dictionary";

import { enUS } from "./en-US";
import { fiFI } from "./fi-FI";
import { nbNO } from "./nb-NO";
import { svSE } from "./sv-SE";

/** Slider's own dictionary, which defines the `slider.*` keys. */
export const sliderStrings = createStringDictionary({ enUS, fiFI, nbNO, svSE });
