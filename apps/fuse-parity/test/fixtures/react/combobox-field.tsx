import type { ReactElement } from "react";

import { Combobox } from "@elmeragroup/fuse/combobox";
import { ComboboxField } from "@elmeragroup/fuse/combobox-field";
import { Form } from "@elmeragroup/fuse/form";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { COMBOBOX_FIELD_FRUITS } from "../effect/combobox-field";
import type { ComboboxFieldFixtureOptions } from "../effect/combobox-field";
import { renderIn } from "../render-in";

// React Fuse drawing the ComboboxField of `../effect/combobox-field.ts`, in the en-US the Effect
// side falls back to, in a form that `submitComboboxFieldOracle` submits so a required field
// validates.

type Fruit = (typeof COMBOBOX_FIELD_FRUITS)[number];

function ComboboxFieldOracle(options: ComboboxFieldFixtureOptions): ReactElement {
  return (
    <LocaleProvider locale="en-US">
      <Form aria-label="Order" onSubmit={(event) => event.preventDefault()}>
        <ComboboxField<readonly Fruit[]>
          label="Fruit"
          name="fruit"
          items={COMBOBOX_FIELD_FRUITS}
          placeholder="Choose a fruit"
          defaultValue={COMBOBOX_FIELD_FRUITS.find((fruit) => fruit.value === options.value) ?? null}
          isDisabled={options.disabled}
          isReadOnly={options.readOnly}
          isInvalid={options.invalid}
          isRequired={options.required}
          showClear={options.showClear}
          description={options.description ?? undefined}
          errorMessage={options.error ?? undefined}
          requiredMessage={options.requiredMessage ?? undefined}>
          <Combobox.Empty />
          <Combobox.List>
            {(fruit: Fruit) => (
              <Combobox.Item key={fruit.value} value={fruit}>
                {fruit.label}
              </Combobox.Item>
            )}
          </Combobox.List>
        </ComboboxField>
      </Form>
    </LocaleProvider>
  );
}

/**
 * Renders React Fuse's ComboboxField, as `mountComboboxField` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderComboboxFieldOracle = (
  options: ComboboxFieldFixtureOptions,
  theme: ThemeInput = fkasPrivate
) => renderIn(<ComboboxFieldOracle {...options} />, theme);

/**
 * Submits the oracle's form, which validates its field, as a consumer's submit does, so a required
 * field left empty shows its message. The Effect side's consumer passes `invalid` instead.
 *
 * @param host - The oracle's container.
 */
export const submitComboboxFieldOracle = (host: Element): void => {
  host.querySelector("form")?.requestSubmit();
};
