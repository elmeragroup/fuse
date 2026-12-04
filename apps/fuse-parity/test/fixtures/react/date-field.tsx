import type { ReactElement } from "react";

import { DateField } from "@elmeragroup/fuse/date-field";
import { DatePickerField } from "@elmeragroup/fuse/date-picker";
import "@elmeragroup/fuse/temporal-polyfill";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import type { DateFieldFixtureOptions } from "../effect/date-field";
import { renderIn } from "../render-in";

// React Fuse drawing the labeled date field and date picker of `../effect/date-field.ts`, in en-US.

const plainDay = (iso: string | null) => (iso === null ? undefined : Temporal.PlainDate.from(iso));

function DateFieldOracle(options: DateFieldFixtureOptions): ReactElement {
  const value = plainDay(options.value) ?? null;
  return (
    <LocaleProvider locale="en-US">
      <DateField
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

function DatePickerOracle(options: DateFieldFixtureOptions): ReactElement {
  const unavailable = new Set(options.unavailable);
  return (
    <LocaleProvider locale="en-US">
      <DatePickerField
        label={options.label}
        description={options.description ?? undefined}
        errorMessage={options.errorMessage ?? undefined}
        value={plainDay(options.value) ?? null}
        minValue={plainDay(options.min)}
        maxValue={plainDay(options.max)}
        isDateUnavailable={(date) => unavailable.has(date.toString())}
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
 * Renders React Fuse's DateField, as `mountDateField` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderDateFieldOracle = (options: DateFieldFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<DateFieldOracle {...options} />, theme);

/**
 * Renders React Fuse's DatePickerField, as `mountDatePicker` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderDatePickerOracle = (options: DateFieldFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<DatePickerOracle {...options} />, theme);
