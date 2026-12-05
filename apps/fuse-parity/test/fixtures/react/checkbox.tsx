// React Fuse drawing what the Effect UI fixtures in `effect/checkbox.ts` draw, as the oracle for
// behavior, elements and looks.
import { useState } from "react";
import type { ReactElement } from "react";

import { Checkbox, CheckboxGroup } from "@elmeragroup/fuse/checkbox";
import { Field } from "@elmeragroup/fuse/field";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { TOPPINGS, TOPPINGS_VALUE } from "../effect/checkbox";
import type { CheckboxFixtureOptions } from "../effect/checkbox";
import { renderIn } from "../render-in";

function CheckboxOracle(options: CheckboxFixtureOptions): ReactElement {
  const [checked, setChecked] = useState(options.checked);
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
        <Field.Label>Terms</Field.Label>
        {options.invalid ? <Field.Error match>Accept the terms</Field.Error> : null}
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

function CheckboxGroupOracle(): ReactElement {
  const [value, setValue] = useState<string[]>([...TOPPINGS_VALUE]);
  return (
    <form aria-label="Order">
      <CheckboxGroup
        orientation="horizontal"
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
 * @returns The container and `unmount`.
 */
export const renderCheckboxGroupOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(<CheckboxGroupOracle />, theme);
