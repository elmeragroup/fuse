import { useState } from "react";
import type { ReactElement } from "react";

import { Form } from "@elmeragroup/fuse/form";
import { TextField } from "@elmeragroup/fuse/text-field";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import type { TextFieldFrameFixtureOptions } from "../effect/text-field";
import { renderIn } from "../render-in";

// React Fuse drawing the TextField of `../effect/text-field.ts`, in the en-US the Effect side falls
// back to, in a form that `submitTextFieldOracle` submits so a required field validates.

function TextFieldOracle(options: TextFieldFrameFixtureOptions): ReactElement {
  const [value, setValue] = useState(options.value);
  return (
    <LocaleProvider locale="en-US">
      <Form aria-label="Signup" onSubmit={(event) => event.preventDefault()}>
        <TextField
          label="Email"
          name="email"
          value={value}
          onChange={setValue}
          isDisabled={options.disabled}
          isReadOnly={options.readOnly}
          isInvalid={options.invalid}
          isRequired={options.required}
          size={options.size}
          variant={options.variant ?? undefined}
          icon={options.icon ? <span aria-hidden="true">@</span> : undefined}
          hidden={options.hidden}
          description={options.description ?? undefined}
          errorMessage={options.error ?? undefined}
          requiredMessage={options.requiredMessage ?? undefined}
          isPending={options.pending}
          isSuccess={options.success}
        />
      </Form>
    </LocaleProvider>
  );
}

/**
 * Renders React Fuse's TextField, as `mountTextFieldFrame` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderTextFieldFrameOracle = (
  options: TextFieldFrameFixtureOptions,
  theme: ThemeInput = fkasPrivate
) => renderIn(<TextFieldOracle {...options} />, theme);

/**
 * Submits the oracle's form, which validates its field, as a consumer's submit does, so a required
 * field left empty shows its message. The Effect side's consumer passes `invalid` instead.
 *
 * @param host - The oracle's container.
 */
export const submitTextFieldOracle = (host: Element): void => {
  host.querySelector("form")?.requestSubmit();
};
