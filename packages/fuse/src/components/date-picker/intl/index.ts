import { createStringDictionary } from "@elmeragroup/fuse-core/intl/create-string-dictionary";

import { enUS } from "./en-US";
import { fiFI } from "./fi-FI";
import { nbNO } from "./nb-NO";
import { svSE } from "./sv-SE";

/** The date pickers' own dictionary: the trigger's name, the preset group's name and the range copy. */
export const datePickerStrings = createStringDictionary({ enUS, fiFI, nbNO, svSE });
