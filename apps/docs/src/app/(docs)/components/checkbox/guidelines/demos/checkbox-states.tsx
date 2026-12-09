"use client";

import type { ReactElement } from "react";

import { Checkbox, CheckboxItem, CheckboxItemGroup } from "@elmeragroup/fuse/checkbox";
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

type AddOnsProps = {
  orientation?: "horizontal" | "vertical";
  /** Show the price detail at the end of the first row. */
  withPrice?: boolean;
  /** Disable the first row. */
  disableFirst?: boolean;
};

/** Rows with a title and a description, joined into one card. */
function AddOnsGroup({ orientation, withPrice = false, disableFirst = false }: AddOnsProps): ReactElement {
  return (
    <div className="w-full">
      <CheckboxItemGroup label="Add-ons" defaultValue={["price-alert"]} orientation={orientation}>
        <CheckboxItem value="price-alert" isDisabled={disableFirst}>
          <CheckboxItem.Content>
            <CheckboxItem.Title>Price alert</CheckboxItem.Title>
            <CheckboxItem.Description>A text message when the spot price peaks.</CheckboxItem.Description>
          </CheckboxItem.Content>
          {withPrice ? <CheckboxItem.Actions>19 kr/month</CheckboxItem.Actions> : null}
        </CheckboxItem>
        <CheckboxItem value="ev-charging">
          <CheckboxItem.Content>
            <CheckboxItem.Title>Electric car charging</CheckboxItem.Title>
            <CheckboxItem.Description>A night rate for your home charger.</CheckboxItem.Description>
          </CheckboxItem.Content>
        </CheckboxItem>
      </CheckboxItemGroup>
    </div>
  );
}

export function CheckboxStates() {
  return (
    <div className="max-w-xl sm:grid-cols-3 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <SingleCheckbox label="Accept terms" />
        </div>
        <figcaption className="text-sm">Unchecked</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <SingleCheckbox label="Email me receipts" defaultChecked />
        </div>
        <figcaption className="text-sm">Checked</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <SingleCheckbox label="All notifications" indeterminate />
        </div>
        <figcaption className="text-sm">Indeterminate</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <SingleCheckbox label="Paper invoices" disabled />
        </div>
        <figcaption className="text-sm">Disabled</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <SingleCheckbox label="Electronic invoices" defaultChecked readOnly />
        </div>
        <figcaption className="text-sm">Read-only</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <SingleCheckbox label="Accept terms" error="Accept the terms to continue." />
        </div>
        <figcaption className="text-sm">Invalid</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <SingleCheckbox label="Accept terms" />
        </div>
        <figcaption className="text-sm">Focused</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <AddOnsGroup disableFirst />
        </div>
        <figcaption className="text-sm">Disabled row</figcaption>
      </figure>
    </div>
  );
}
