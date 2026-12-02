import type { Variables } from "@internationalized/string";

import { countOf } from "../../../intl/count-of";

/** Default localized copy for the `field.*` rows; see `en-US.ts` for the variables. */
export const fiFI = {
  valueMissing: "Täytä tämä kenttä.",
  valueMissingCheckbox: "Valitse tämä ruutu jatkaaksesi.",
  valueMissingSwitch: "Ota tämä käyttöön jatkaaksesi.",
  valueMissingChoice: "Valitse vaihtoehto.",
  valueMissingFile: "Valitse tiedosto.",
  typeMismatchEmail: "Anna sähköpostiosoite.",
  typeMismatchUrl: "Anna verkko-osoite.",
  patternMismatch: "Käytä pyydettyä muotoa.",
  patternMismatchHint: (vars: Variables) => `Käytä pyydettyä muotoa: ${String(vars?.hint)}`,
  tooShort: (vars: Variables) =>
    `Tekstissä on oltava vähintään ${countOf("fi-FI", Number(vars?.minLength), { one: "merkki", other: "merkkiä" })}.`,
  tooLong: (vars: Variables) =>
    `Tekstissä saa olla enintään ${countOf("fi-FI", Number(vars?.maxLength), { one: "merkki", other: "merkkiä" })}.`,
  rangeUnderflow: "Arvo on liian pieni.",
  rangeOverflow: "Arvo on liian suuri.",
  rangeOutside: "Anna arvo sallitulta väliltä.",
  badInputNumber: "Anna luku.",
  invalid: "Anna kelvollinen arvo.",
};
