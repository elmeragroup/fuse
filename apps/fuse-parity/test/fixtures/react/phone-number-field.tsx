import { useState } from "react";
import type { ReactElement } from "react";

import { PhoneNumberField } from "@elmeragroup/fuse/phone-number-field";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import type { PhoneNumberFieldFixtureOptions } from "../effect/phone-number-field";
import { renderIn } from "../render-in";

// React Fuse drawing the PhoneNumberField of `../effect/phone-number-field.ts`, in the en-US the
// Effect side names.

function PhoneNumberFieldOracle(options: PhoneNumberFieldFixtureOptions): ReactElement {
  const [value, setValue] = useState(options.value);
  return (
    <LocaleProvider locale="en-US">
      <PhoneNumberField
        label="Mobile"
        name="phone"
        value={value}
        onChange={setValue}
        countries={options.countries ?? undefined}
        isDisabled={options.disabled}
        isReadOnly={options.readOnly}
        isInvalid={options.invalid}
        size={options.size}
        description={options.description ?? undefined}
        errorMessage={options.error ?? undefined}
      />
    </LocaleProvider>
  );
}

/**
 * Renders React Fuse's PhoneNumberField, as `mountPhoneNumberField` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderPhoneNumberFieldOracle = (
  options: PhoneNumberFieldFixtureOptions,
  theme: ThemeInput = fkasPrivate
) => renderIn(<PhoneNumberFieldOracle {...options} />, theme);
