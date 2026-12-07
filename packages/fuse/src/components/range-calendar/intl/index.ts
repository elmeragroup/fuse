import { createStringDictionary } from "@elmeragroup/fuse-core/intl/create-string-dictionary";

import { enUS } from "./en-US";
import { fiFI } from "./fi-FI";
import { nbNO } from "./nb-NO";
import { svSE } from "./sv-SE";

/** RangeCalendar's own dictionary, which defines the `rangeCalendar.*` keys. */
export const rangeCalendarStrings = createStringDictionary({ enUS, fiFI, nbNO, svSE });
