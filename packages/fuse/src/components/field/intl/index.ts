import { createStringDictionary } from "../../../intl/create-string-dictionary";
import { enUS } from "./en-US";
import { fiFI } from "./fi-FI";
import { nbNO } from "./nb-NO";
import { svSE } from "./sv-SE";

/** Field's own dictionary: the `field.*` constraint messages a bare `Field.Error` shows. */
export const fieldStrings = createStringDictionary({ enUS, fiFI, nbNO, svSE });
