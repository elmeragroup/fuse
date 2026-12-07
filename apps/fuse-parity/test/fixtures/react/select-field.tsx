import type { ReactElement } from "react";

import { Form } from "@elmeragroup/fuse/form";
import { Select } from "@elmeragroup/fuse/select";
import { SelectField } from "@elmeragroup/fuse/select-field";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { SELECT_FIELD_PLANS } from "../effect/select-field";
import type { SelectFieldFixtureOptions } from "../effect/select-field";
import { renderIn } from "../render-in";

// React Fuse drawing the SelectField of `../effect/select-field.ts`, in the en-US the Effect side
// falls back to, in a form that `submitSelectFieldOracle` submits so a required field validates.

function SelectFieldOracle(options: SelectFieldFixtureOptions): ReactElement {
  return (
    <LocaleProvider locale="en-US">
      <Form aria-label="Order" onSubmit={(event) => event.preventDefault()}>
        <SelectField<string>
          label="Plan"
          name="plan"
          items={Object.fromEntries(SELECT_FIELD_PLANS.map(({ value, label }) => [value, label]))}
          placeholder="Choose a plan"
          defaultValue={options.value}
          isDisabled={options.disabled}
          isReadOnly={options.readOnly}
          isInvalid={options.invalid}
          isRequired={options.required}
          size={options.size}
          description={options.description ?? undefined}
          errorMessage={options.error ?? undefined}
          requiredMessage={options.requiredMessage ?? undefined}>
          {SELECT_FIELD_PLANS.map(({ value, label }) => (
            <Select.Item key={value} value={value}>
              {label}
            </Select.Item>
          ))}
        </SelectField>
      </Form>
    </LocaleProvider>
  );
}

/**
 * Renders React Fuse's SelectField, as `mountSelectField` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderSelectFieldOracle = (
  options: SelectFieldFixtureOptions,
  theme: ThemeInput = fkasPrivate
) => renderIn(<SelectFieldOracle {...options} />, theme);

/**
 * Submits the oracle's form, which validates its field, as a consumer's submit does, so a required
 * field left empty shows its message. The Effect side's consumer passes `invalid` instead.
 *
 * @param host - The oracle's container.
 */
export const submitSelectFieldOracle = (host: Element): void => {
  host.querySelector("form")?.requestSubmit();
};
