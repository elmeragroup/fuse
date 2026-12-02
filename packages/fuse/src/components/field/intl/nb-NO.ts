import type { Variables } from "@internationalized/string";

import { countOf } from "../../../intl/count-of";

/** Default localized copy for the `field.*` rows; see `en-US.ts` for the variables. */
export const nbNO = {
  valueMissing: "Fyll ut dette feltet.",
  valueMissingCheckbox: "Kryss av i denne boksen for å fortsette.",
  valueMissingSwitch: "Slå på denne for å fortsette.",
  valueMissingChoice: "Velg et alternativ.",
  valueMissingFile: "Velg en fil.",
  typeMismatchEmail: "Skriv inn en e-postadresse.",
  typeMismatchUrl: "Skriv inn en nettadresse.",
  patternMismatch: "Bruk formatet som kreves.",
  patternMismatchHint: (vars: Variables) => `Bruk formatet som kreves: ${String(vars?.hint)}`,
  tooShort: (vars: Variables) =>
    `Bruk minst ${countOf("nb-NO", Number(vars?.minLength), { one: "tegn", other: "tegn" })}.`,
  tooLong: (vars: Variables) =>
    `Bruk høyst ${countOf("nb-NO", Number(vars?.maxLength), { one: "tegn", other: "tegn" })}.`,
  rangeUnderflow: "Verdien er for lav.",
  rangeOverflow: "Verdien er for høy.",
  rangeOutside: "Skriv inn en verdi innenfor det tillatte området.",
  badInputNumber: "Skriv inn et tall.",
  invalid: "Angi en gyldig verdi.",
};
