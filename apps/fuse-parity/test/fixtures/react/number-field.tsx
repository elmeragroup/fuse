import { useState } from "react";
import type { ReactElement } from "react";

import { Form } from "@elmeragroup/fuse/form";
import { NumberField } from "@elmeragroup/fuse/number-field";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import type { NumberFieldFixtureOptions } from "../effect/number-field";
import { renderIn } from "../render-in";

// React Fuse drawing the NumberField of `../effect/number-field.ts`, in the en-US the Effect side
// falls back to, in a form that `submitNumberFieldOracle` submits so a required field validates.

function NumberFieldOracle(options: NumberFieldFixtureOptions): ReactElement {
  const [value, setValue] = useState(options.value ?? Number.NaN);
  return (
    <LocaleProvider locale="en-US">
      <Form aria-label="Order" onSubmit={(event) => event.preventDefault()}>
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
          requiredMessage={options.requiredMessage ?? undefined}
          isRequired={options.required}
          isPending={options.pending}
          isSuccess={options.success}
        />
      </Form>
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

/**
 * Submits the oracle's form, which validates its field, as a consumer's submit does, so a required
 * field left empty shows its message. The Effect side's consumer passes `invalid` instead.
 *
 * @param host - The oracle's container.
 */
export const submitNumberFieldOracle = (host: Element): void => {
  host.querySelector("form")?.requestSubmit();
};
