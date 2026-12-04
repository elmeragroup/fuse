import type { ReactElement } from "react";

import { Autocomplete } from "@elmeragroup/fuse/autocomplete";
import { AutocompleteField } from "@elmeragroup/fuse/autocomplete-field";
import { Form } from "@elmeragroup/fuse/form";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { AUTOCOMPLETE_FIELD_FRUITS } from "../effect/autocomplete-field";
import type { AutocompleteFieldFixtureOptions } from "../effect/autocomplete-field";
import { renderIn } from "../render-in";

// React Fuse drawing the AutocompleteField of `../effect/autocomplete-field.ts`, in the en-US the
// Effect side falls back to, in a form that `submitAutocompleteFieldOracle` submits so a required
// field validates.

function AutocompleteFieldOracle(options: AutocompleteFieldFixtureOptions): ReactElement {
  return (
    <LocaleProvider locale="en-US">
      <Form aria-label="Order" onSubmit={(event) => event.preventDefault()}>
        <AutocompleteField<readonly string[]>
          label="Fruit"
          name="fruit"
          items={AUTOCOMPLETE_FIELD_FRUITS}
          placeholder="Type a fruit"
          defaultValue={options.value}
          isDisabled={options.disabled}
          isReadOnly={options.readOnly}
          isInvalid={options.invalid}
          isRequired={options.required}
          showTrigger={options.showTrigger}
          showClear={options.showClear}
          status={options.status}
          description={options.description ?? undefined}
          errorMessage={options.error ?? undefined}
          requiredMessage={options.requiredMessage ?? undefined}>
          <Autocomplete.Empty />
          <Autocomplete.List>
            {(fruit: string) => (
              <Autocomplete.Item key={fruit} value={fruit}>
                {fruit}
              </Autocomplete.Item>
            )}
          </Autocomplete.List>
        </AutocompleteField>
      </Form>
    </LocaleProvider>
  );
}

/**
 * Renders React Fuse's AutocompleteField, as `mountAutocompleteField` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderAutocompleteFieldOracle = (
  options: AutocompleteFieldFixtureOptions,
  theme: ThemeInput = fkasPrivate
) => renderIn(<AutocompleteFieldOracle {...options} />, theme);

/**
 * Submits the oracle's form, which validates its field, as a consumer's submit does, so a required
 * field left empty shows its message. The Effect side's consumer passes `invalid` instead.
 *
 * @param host - The oracle's container.
 */
export const submitAutocompleteFieldOracle = (host: Element): void => {
  host.querySelector("form")?.requestSubmit();
};
