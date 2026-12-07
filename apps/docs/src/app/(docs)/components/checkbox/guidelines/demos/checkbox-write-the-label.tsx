"use client";

import type { ReactElement } from "react";

import { Checkbox } from "@elmeragroup/fuse/checkbox";
import { Field } from "@elmeragroup/fuse/field";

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
    <div className="max-w-xl sm:grid-cols-2 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <SingleCheckbox label="Email me receipts" />
        </div>
        <figcaption className="text-sm">Do</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <SingleCheckbox label="Don’t email me receipts" />
        </div>
        <figcaption className="text-sm">Don&apos;t</figcaption>
      </figure>
    </div>
  );
}
