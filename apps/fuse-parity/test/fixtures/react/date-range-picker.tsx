import type { ReactElement } from "react";

import { DateRangePickerField } from "@elmeragroup/fuse/date-range-picker";
import "@elmeragroup/fuse/temporal-polyfill";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import type { DateRangePickerFixtureOptions } from "../effect/date-range-picker";
import { renderIn } from "../render-in";

// React Fuse drawing the labeled date range picker of `../effect/date-range-picker.ts`, in en-US.

function DateRangePickerOracle(options: DateRangePickerFixtureOptions): ReactElement {
  const value =
    options.start === null || options.end === null
      ? null
      : { start: Temporal.PlainDate.from(options.start), end: Temporal.PlainDate.from(options.end) };
  return (
    <LocaleProvider locale="en-US">
      <DateRangePickerField
        label={options.label}
        description={options.description ?? undefined}
        errorMessage={options.errorMessage ?? undefined}
        value={value}
        size={options.size}
        isInvalid={options.invalid}
        isDisabled={options.disabled}
        isReadOnly={options.readOnly}
        isRequired={options.required}
      />
    </LocaleProvider>
  );
}

/**
 * Renders React Fuse's DateRangePickerField, as `mountDateRangePicker` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderDateRangePickerOracle = (
  options: DateRangePickerFixtureOptions,
  theme: ThemeInput = fkasPrivate
) => renderIn(<DateRangePickerOracle {...options} />, theme);
