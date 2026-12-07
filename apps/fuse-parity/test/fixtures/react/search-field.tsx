import { useState } from "react";
import type { ReactElement } from "react";

import { Form } from "@elmeragroup/fuse/form";
import { SearchField } from "@elmeragroup/fuse/search-field";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import type { SearchFieldFixtureOptions } from "../effect/search-field";
import { renderIn } from "../render-in";

// React Fuse drawing the SearchField of `../effect/search-field.ts`, in the en-US the Effect side
// falls back to, in a form that `submitSearchFieldOracle` submits so a required field validates.

function SearchFieldOracle(options: SearchFieldFixtureOptions): ReactElement {
  const [value, setValue] = useState(options.value);
  return (
    <LocaleProvider locale="en-US">
      <Form aria-label="Meters" onSubmit={(event) => event.preventDefault()}>
        <SearchField
          label="Meter search"
          name="q"
          value={value}
          onChange={setValue}
          size={options.size}
          isDisabled={options.disabled}
          isReadOnly={options.readOnly}
          isInvalid={options.invalid}
          isRequired={options.required}
          description={options.description ?? undefined}
          errorMessage={options.error ?? undefined}
          requiredMessage={options.requiredMessage ?? undefined}
        />
      </Form>
    </LocaleProvider>
  );
}

/**
 * Renders React Fuse's SearchField, as `mountSearchField` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderSearchFieldOracle = (
  options: SearchFieldFixtureOptions,
  theme: ThemeInput = fkasPrivate
) => renderIn(<SearchFieldOracle {...options} />, theme);

/**
 * Submits the oracle's form, which validates its field, as a consumer's submit does, so a required
 * field left empty shows its message. The Effect side's consumer passes `invalid` instead.
 *
 * @param host - The oracle's container.
 */
export const submitSearchFieldOracle = (host: Element): void => {
  host.querySelector("form")?.requestSubmit();
};
