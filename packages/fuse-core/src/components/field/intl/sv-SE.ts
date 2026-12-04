import type { Variables } from "@internationalized/string";

import { countOf } from "../../../intl/count-of";

/** Default localized copy for the `field.*` rows; see `en-US.ts` for the variables. */
export const svSE = {
  valueMissing: "Fyll i det här fältet.",
  valueMissingCheckbox: "Markera den här rutan för att fortsätta.",
  valueMissingSwitch: "Slå på den här för att fortsätta.",
  valueMissingChoice: "Välj ett alternativ.",
  valueMissingFile: "Välj en fil.",
  typeMismatchEmail: "Ange en e-postadress.",
  typeMismatchUrl: "Ange en webbadress.",
  patternMismatch: "Använd formatet som krävs.",
  patternMismatchHint: (vars: Variables) => `Använd formatet som krävs: ${String(vars?.hint)}`,
  tooShort: (vars: Variables) =>
    `Använd minst ${countOf("sv-SE", Number(vars?.minLength), { one: "tecken", other: "tecken" })}.`,
  tooLong: (vars: Variables) =>
    `Använd högst ${countOf("sv-SE", Number(vars?.maxLength), { one: "tecken", other: "tecken" })}.`,
  rangeUnderflow: "Värdet är för lågt.",
  rangeOverflow: "Värdet är för högt.",
  rangeOutside: "Ange ett värde inom det tillåtna intervallet.",
  badInputNumber: "Ange ett tal.",
  invalid: "Ange ett giltigt värde.",
};
