import { useState } from "react";
import type { ReactElement } from "react";

import { Form } from "@elmeragroup/fuse/form";
import { TextareaField } from "@elmeragroup/fuse/textarea-field";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import type { TextareaFieldFixtureOptions } from "../effect/textarea-field";
import { renderIn } from "../render-in";

// React Fuse drawing the TextareaField of `../effect/textarea-field.ts`, in the en-US the Effect
// side falls back to, in a form that `submitTextareaFieldOracle` submits so a required field
// validates.

function TextareaFieldOracle(options: TextareaFieldFixtureOptions): ReactElement {
  const [value, setValue] = useState(options.value);
  return (
    <LocaleProvider locale="en-US">
      <Form aria-label="Profile" onSubmit={(event) => event.preventDefault()}>
        <TextareaField
          label="Bio"
          name="bio"
          value={value}
          onChange={setValue}
          isDisabled={options.disabled}
          isInvalid={options.invalid}
          isRequired={options.required}
          size={options.size}
          maxLength={options.maxLength ?? undefined}
          description={options.description ?? undefined}
          errorMessage={options.error ?? undefined}
          requiredMessage={options.requiredMessage ?? undefined}
        />
      </Form>
    </LocaleProvider>
  );
}

/**
 * Renders React Fuse's TextareaField, as `mountTextareaField` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderTextareaFieldOracle = (
  options: TextareaFieldFixtureOptions,
  theme: ThemeInput = fkasPrivate
) => renderIn(<TextareaFieldOracle {...options} />, theme);

/**
 * Submits the oracle's form, which validates its field, as a consumer's submit does, so a required
 * field left empty shows its message. The Effect side's consumer passes `invalid` instead.
 *
 * @param host - The oracle's container.
 */
export const submitTextareaFieldOracle = (host: Element): void => {
  host.querySelector("form")?.requestSubmit();
};
