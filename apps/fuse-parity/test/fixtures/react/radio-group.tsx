import { useState } from "react";
import type { ReactElement } from "react";

import { House, List } from "@elmeragroup/fuse/icons";
import { Radio, RadioGroup, RadioIconButton } from "@elmeragroup/fuse/radio-group";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { RADIO_CONTRACTS, RADIO_VIEWS } from "../effect/radio-group";
import type { RadioGroupFixtureOptions } from "../effect/radio-group";
import { renderIn } from "../render-in";

// React Fuse drawing the radio group of `../effect/radio-group.ts`, with no label, so both sides
// draw the group alone.

function RadioGroupOracle(options: RadioGroupFixtureOptions): ReactElement {
  const [value, setValue] = useState(options.value);
  return (
    <form aria-label="Plan">
      <RadioGroup
        name="choice"
        value={value}
        onChange={setValue}
        isInvalid={options.invalid ? true : undefined}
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
    </form>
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
