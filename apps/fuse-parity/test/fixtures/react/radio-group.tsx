import { useState } from "react";
import type { ReactElement } from "react";

import { Form } from "@elmeragroup/fuse/form";
import { House, List } from "@elmeragroup/fuse/icons";
import { Radio, RadioGroup, RadioIconButton } from "@elmeragroup/fuse/radio-group";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { RADIO_CONTRACTS, RADIO_VIEWS } from "../effect/radio-group";
import type { RadioGroupFixtureOptions } from "../effect/radio-group";
import { renderIn } from "../render-in";

// React Fuse drawing the radio group of `../effect/radio-group.ts`, in a form that
// `submitRadioGroupOracle` submits so a required group validates.

function RadioGroupOracle(options: RadioGroupFixtureOptions): ReactElement {
  const [value, setValue] = useState(options.value);
  return (
    <Form aria-label="Plan" onSubmit={(event) => event.preventDefault()}>
      <RadioGroup
        name="choice"
        value={value}
        onChange={setValue}
        isInvalid={options.invalid ? true : undefined}
        isRequired={options.required}
        isPending={options.pending}
        label={options.label ?? undefined}
        description={options.description ?? undefined}
        errorMessage={options.errorMessage ?? undefined}
        requiredMessage={options.requiredMessage ?? undefined}
        orientation={options.orientation}>
        {options.kind === "rows"
          ? RADIO_CONTRACTS.map(({ value: option, label }, index) => (
              <Radio key={option} value={option} isDisabled={index === 1 && options.secondDisabled}>
                {label}
              </Radio>
            ))
          : RADIO_VIEWS.map(({ value: option, label }, index) => (
              <RadioIconButton
                key={option}
                value={option}
                aria-label={label}
                isDisabled={index === 1 && options.secondDisabled}>
                {option === "list" ? <List /> : <House />}
              </RadioIconButton>
            ))}
      </RadioGroup>
    </Form>
  );
}

/**
 * Renders React Fuse's RadioGroup, as `mountRadioGroup` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderRadioGroupOracle = (options: RadioGroupFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<RadioGroupOracle {...options} />, theme);

/**
 * Submits the oracle's form, which validates its group, as a consumer's submit does, so a required
 * group left empty shows its message. The Effect side's consumer passes `invalid` instead.
 *
 * @param host - The oracle's container.
 */
export const submitRadioGroupOracle = (host: Element): void => {
  host.querySelector("form")?.requestSubmit();
};
