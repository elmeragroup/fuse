import { useState } from "react";
import type { ReactElement } from "react";

import { Button } from "@elmeragroup/fuse/button";
import { Field } from "@elmeragroup/fuse/field";
import { Form } from "@elmeragroup/fuse/form";
import { Input } from "@elmeragroup/fuse/input";
import { Switch } from "@elmeragroup/fuse/switch";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import type { SwitchFixtureOptions, TextFieldFixtureOptions } from "../effect/form-controls";
import { renderIn } from "../render-in";

// React Fuse drawing the Switch and the text field of `../effect/form-controls.ts`.

function SwitchOracle(options: SwitchFixtureOptions): ReactElement {
  const [checked, setChecked] = useState(options.checked);
  const error = options.invalid ? <Field.Error match>{`${options.label} is required`}</Field.Error> : null;
  return (
    <form aria-label="Settings">
      <Field.Root
        orientation="horizontal"
        invalid={options.invalid ? true : undefined}
        disabled={options.fieldDisabled ? true : undefined}>
        <Switch
          name={options.name}
          size={options.size}
          required={options.required}
          disabled={options.disabled}
          checked={checked}
          onCheckedChange={setChecked}
          className={options.rootClass?.value}
        />
        {options.description === null ? (
          <>
            <Field.Label>{options.label}</Field.Label>
            {error}
          </>
        ) : (
          <Field.Content>
            <Field.Label>{options.label}</Field.Label>
            <Field.Description>{options.description}</Field.Description>
            {error}
          </Field.Content>
        )}
      </Field.Root>
    </form>
  );
}

/**
 * Renders React Fuse's Switch in a Field, as `mountSwitch` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderSwitchOracle = (options: SwitchFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<SwitchOracle {...options} />, theme);

function TextFieldOracle({ invalid }: TextFieldFixtureOptions): ReactElement {
  return (
    <Form aria-label="Signup">
      <Field.Root invalid={invalid ? true : undefined}>
        <Field.Label>Email</Field.Label>
        <Input name="email" />
        <Field.Description>For receipts.</Field.Description>
        {invalid ? <Field.Error match>Enter an email address.</Field.Error> : null}
      </Field.Root>
      <Button type="submit" variant="outline" size="sm">
        Sign up
      </Button>
    </Form>
  );
}

/**
 * Renders React Fuse's Form, Field, Input and Button, as `mountTextField` draws Fuse's for Effect UI.
 *
 * @param options - The Effect UI fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderTextFieldOracle = (options: TextFieldFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<TextFieldOracle {...options} />, theme);
