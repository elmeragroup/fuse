import { createStringDictionary } from "@elmeragroup/fuse-core/intl/create-string-dictionary";

import { enUS } from "./en-US";
import { fiFI } from "./fi-FI";
import { nbNO } from "./nb-NO";
import { svSE } from "./sv-SE";

/** Combobox's own dictionary, with the `combobox.*` keys. */
export const comboboxStrings = createStringDictionary({ enUS, fiFI, nbNO, svSE });
