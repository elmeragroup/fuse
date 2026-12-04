import { useState } from "react";
import type { ReactElement } from "react";

import { NumberField } from "@elmeragroup/fuse/number-field";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import type { NumberFieldFixtureOptions } from "../effect/number-field";
import { renderIn } from "../render-in";

// React Fuse drawing the NumberField of `../effect/number-field.ts`, in the en-US the Effect side
// falls back to.

function NumberFieldOracle(options: NumberFieldFixtureOptions): ReactElement {
  const [value, setValue] = useState(options.value ?? Number.NaN);
  return (
    <LocaleProvider locale="en-US">
      <NumberField
        label="Quantity"
        value={value}
        onChange={setValue}
        minValue={options.min ?? undefined}
        maxValue={options.max ?? undefined}
        isDisabled={options.disabled}
        isReadOnly={options.readOnly}
        isInvalid={options.invalid}
        size={options.size}
        denomination={options.denomination ?? undefined}
        description={options.description ?? undefined}
        errorMessage={options.error ?? undefined}
      />
    </LocaleProvider>
  );
}

/**
 * Renders React Fuse's NumberField, as `mountNumberField` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderNumberFieldOracle = (
  options: NumberFieldFixtureOptions,
  theme: ThemeInput = fkasPrivate
) => renderIn(<NumberFieldOracle {...options} />, theme);
