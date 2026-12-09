"use client";

import type { ReactElement } from "react";

import { Checkbox } from "@elmeragroup/fuse/checkbox";
import { Field } from "@elmeragroup/fuse/field";

import { DoDontCard, DoDontGrid } from "../../../../../../components/do-dont-card";

type SingleProps = {
  label: string;
  defaultChecked?: boolean;
  indeterminate?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  /** An error message; the field turns invalid and shows it under the box. */
  error?: string;
};

/** One checkbox with its label beside it. */
function SingleCheckbox({ label, error, ...checkbox }: SingleProps): ReactElement {
  return (
    <Field.Root orientation="horizontal" invalid={error !== undefined}>
      <Checkbox {...checkbox} />
      <Field.Label>{label}</Field.Label>
      {error === undefined ? null : <Field.Error>{error}</Field.Error>}
    </Field.Root>
  );
}

export function CheckboxWriteTheLabel() {
  return (
    <DoDontGrid>
      <DoDontCard tone="do">
        <SingleCheckbox label="Email me receipts" />
      </DoDontCard>
      <DoDontCard tone="dont">
        <SingleCheckbox label="Don’t email me receipts" />
      </DoDontCard>
    </DoDontGrid>
  );
}
