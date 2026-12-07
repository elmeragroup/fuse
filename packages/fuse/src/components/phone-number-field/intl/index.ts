import { createStringDictionary } from "@elmeragroup/fuse-core/intl/create-string-dictionary";

import { enUS } from "./en-US";
import { fiFI } from "./fi-FI";
import { nbNO } from "./nb-NO";
import { svSE } from "./sv-SE";

/** PhoneNumberField's own dictionary. It defines the `phoneNumberField.*` keys. */
export const phoneNumberFieldStrings = createStringDictionary({ enUS, fiFI, nbNO, svSE });
