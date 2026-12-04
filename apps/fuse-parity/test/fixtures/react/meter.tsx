import { Meter } from "@elmeragroup/fuse/meter";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import type { MeterFixtureOptions } from "../effect/meter";
import { renderIn } from "../render-in";

// React Fuse drawing the meter of `../effect/meter.ts`.

/**
 * Renders React Fuse's Meter, as `mountMeter` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderMeterOracle = (options: MeterFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <LocaleProvider locale="en-US">
      <Meter
        label="Storage"
        value={options.value}
        maxValue={options.max}
        mode={options.mode}
        valueLabel={options.valueLabel ?? undefined}
      />
    </LocaleProvider>,
    theme
  );
