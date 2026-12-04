import { createStringDictionary } from "@elmeragroup/fuse-core/intl/create-string-dictionary";

import { enUS } from "./en-US";
import { fiFI } from "./fi-FI";
import { nbNO } from "./nb-NO";
import { svSE } from "./sv-SE";

/** DataTable's own dictionary, with the `dataTable.*` keys. */
export const dataTableStrings = createStringDictionary({ enUS, fiFI, nbNO, svSE });
