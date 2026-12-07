import type { DensityRoleModule } from "../density-role";

/** The density roles of PhoneNumberField's parts. */
export const density: DensityRoleModule = {
  order: 450,
  parts: {
    // The country trigger's height and inset are fixed (`min-h-[max(1.5rem,24px)] px-1`), like
    // Combobox's trigger.
    "phone-number-field-country-trigger": "fixed",
  },
};
