import { createStringDictionary } from "@elmeragroup/fuse-core/intl/create-string-dictionary";

import { enUS } from "./en-US";
import { fiFI } from "./fi-FI";
import { nbNO } from "./nb-NO";
import { svSE } from "./sv-SE";

/** Fixture dictionary for the locale-matrix helper. It is not a public component dictionary. */
export const fixtureDictionary = createStringDictionary({ enUS, fiFI, nbNO, svSE });
