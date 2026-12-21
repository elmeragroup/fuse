// React Fuse drawing what the Effect UI fixtures in `effect/checkbox.ts` draw, as the oracle for
// behavior, elements and looks.
import { useState } from "react";
import type { ReactElement } from "react";

import { Checkbox, CheckboxGroup } from "@elmeragroup/fuse/checkbox";
import { Field } from "@elmeragroup/fuse/field";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { CHECKBOX_GROUP_DEFAULTS, TOPPINGS, TOPPINGS_VALUE } from "../effect/checkbox";
import type { CheckboxFixtureOptions, CheckboxGroupFixtureOptions } from "../effect/checkbox";
import { renderIn } from "../render-in";

function CheckboxOracle(options: CheckboxFixtureOptions): ReactElement {
  const [checked, setChecked] = useState(options.checked);
  const error = options.invalid ? <Field.Error match>Accept the terms</Field.Error> : null;
  return (
    <form aria-label="Consents">
      <Field.Root orientation="horizontal" invalid={options.invalid ? true : undefined}>
        <Checkbox
          name="terms"
          checked={checked}
          indeterminate={options.indeterminate}
          disabled={options.disabled}
          onCheckedChange={setChecked}
        />
        {options.description === null ? (
          <>
            <Field.Label>{options.label}</Field.Label>
            {error}
          </>
        ) : (
          <Field.Content>
            <Field.Label>{options.label}</Field.Label>
            <Field.Description>{options.description}</Field.Description>
            {error}
          </Field.Content>
        )}
      </Field.Root>
    </form>
  );
}

/**
 * Renders React Fuse's Checkbox in a Field, as `mountCheckbox` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderCheckboxOracle = (options: CheckboxFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<CheckboxOracle {...options} />, theme);

function CheckboxGroupOracle({ framed, invalid }: CheckboxGroupFixtureOptions): ReactElement {
  const [value, setValue] = useState<string[]>([...TOPPINGS_VALUE]);
  return (
    <form aria-label="Order">
      <CheckboxGroup
        orientation="horizontal"
        label={framed ? "Toppings" : undefined}
        description={framed ? "Choose extras." : undefined}
        errorMessage={framed ? "Pick a topping." : undefined}
        isInvalid={invalid}
        name="toppings"
        value={value}
        onChange={setValue}
        allValues={TOPPINGS.map((topping) => topping.value)}>
        <Checkbox parent aria-label="All toppings" />
        {TOPPINGS.map((topping) => (
          <Checkbox
            key={topping.value}
            value={topping.value}
            aria-label={topping.name}
            disabled={topping.value === "olive"}
          />
        ))}
      </CheckboxGroup>
    </form>
  );
}

/**
 * Renders React Fuse's CheckboxGroup of toppings, as `mountCheckboxGroup` draws the adapter's.
 *
 * @param theme - The scope's theme.
 * @param options - The Effect fixture's props, a group without its frame when left out.
 * @returns The container and `unmount`.
 */
export const renderCheckboxGroupOracle = (
  theme: ThemeInput = fkasPrivate,
  options: CheckboxGroupFixtureOptions = CHECKBOX_GROUP_DEFAULTS
) => renderIn(<CheckboxGroupOracle {...options} />, theme);
