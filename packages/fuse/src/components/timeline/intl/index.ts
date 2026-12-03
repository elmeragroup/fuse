import { createStringDictionary } from "@elmeragroup/fuse-core/intl/create-string-dictionary";

import { enUS } from "./en-US";
import { fiFI } from "./fi-FI";
import { nbNO } from "./nb-NO";
import { svSE } from "./sv-SE";

/** Timeline's own dictionary, the hidden status text of `complete`, `upcoming` and `error`. */
export const timelineStrings = createStringDictionary({ enUS, fiFI, nbNO, svSE });
