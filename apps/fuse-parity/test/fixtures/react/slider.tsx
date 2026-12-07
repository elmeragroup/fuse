import { useState } from "react";
import type { ReactElement } from "react";

import { Slider } from "@elmeragroup/fuse/slider";
import type { SliderValue } from "@elmeragroup/fuse/slider";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import type { SliderFixtureOptions } from "../effect/slider";
import { renderIn } from "../render-in";

// React Fuse drawing the Slider of `../effect/slider.ts`, in en-US, the locale the Effect fixture
// resolves without a provider.

/** The fixture's value as React Fuse's shape: a number, or a range of two or more. */
function asValue(value: SliderFixtureOptions["value"]): SliderValue {
  const [first, second, ...rest] = [value].flat();
  if (first === undefined) throw new Error("a slider needs a value");
  if (second === undefined) return first;
  return [first, second, ...rest];
}

function SliderOracle(options: SliderFixtureOptions): ReactElement {
  const [value, setValue] = useState<SliderValue>(asValue(options.value));
  return (
    <div style={{ width: 240, height: options.orientation === "vertical" ? 280 : undefined }}>
      <Slider<SliderValue>
        label={options.label}
        value={value}
        onChange={(next) => setValue(asValue(next))}
        showValue={options.showValue}
        isDisabled={options.disabled}
        isInvalid={options.invalid}
        orientation={options.orientation}
        errorMessage={options.invalid ? "Too high." : undefined}
      />
    </div>
  );
}

/**
 * Renders React Fuse's Slider, as `mountSlider` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderSliderOracle = (options: SliderFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <LocaleProvider locale="en-US">
      <SliderOracle {...options} />
    </LocaleProvider>,
    theme
  );
