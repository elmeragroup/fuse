import type { ReactElement } from "react";

import { Field } from "@elmeragroup/fuse/field";
import { Input } from "@elmeragroup/fuse/input";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import type { FieldSetFixtureOptions } from "../effect/field-set";
import { renderIn } from "../render-in";

// React Fuse drawing the FieldSet of `../effect/field-set.ts`.

function FieldSetOracle({ disabled, width }: FieldSetFixtureOptions): ReactElement {
  return (
    <Field.Set disabled={disabled}>
      <Field.Legend>Billing</Field.Legend>
      <Field.Description>Where invoices go.</Field.Description>
      <Field.Group style={{ width }}>
        <Field.Root orientation="responsive">
          <Field.Label>Company</Field.Label>
          <Input />
        </Field.Root>
        <Field.Root>
          <Field.Legend variant="label">Tax</Field.Legend>
          <Field.Label>Tax ID</Field.Label>
          <Input />
        </Field.Root>
      </Field.Group>
    </Field.Set>
  );
}

/**
 * Renders React Fuse's Field.Set, as `mountFieldSet` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderFieldSetOracle = (options: FieldSetFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<FieldSetOracle {...options} />, theme);
