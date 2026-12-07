"use client";

import type { ReactElement } from "react";

import { Checkbox, CheckboxGroup, CheckboxItem, CheckboxItemGroup } from "@elmeragroup/fuse/checkbox";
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

const TOPPINGS = [
  { value: "pepperoni", label: "Pepperoni" },
  { value: "mushroom", label: "Mushroom" },
  { value: "olive", label: "Olive" },
] as const;

type ToppingsProps = {
  orientation?: "horizontal" | "vertical";
};

/** A labeled group of three checkboxes. */
function ToppingsGroup({ orientation }: ToppingsProps): ReactElement {
  return (
    <CheckboxGroup label="Toppings" defaultValue={["mushroom"]} orientation={orientation}>
      {TOPPINGS.map((topping) => (
        <Field.Item key={topping.value} className="flex">
          <Field.Label>
            <Checkbox value={topping.value} />
            {topping.label}
          </Field.Label>
        </Field.Item>
      ))}
    </CheckboxGroup>
  );
}

/** A group with a parent checkbox that checks or clears every option. */
function ToppingsParent(): ReactElement {
  return (
    <CheckboxGroup
      label="Toppings"
      allValues={TOPPINGS.map((topping) => topping.value)}
      defaultValue={["pepperoni", "mushroom"]}>
      <Field.Item className="flex">
        <Field.Label>
          <Checkbox parent />
          All toppings
        </Field.Label>
      </Field.Item>
      {TOPPINGS.map((topping) => (
        <Field.Item key={topping.value} className="flex pl-6">
          <Field.Label>
            <Checkbox value={topping.value} />
            {topping.label}
          </Field.Label>
        </Field.Item>
      ))}
    </CheckboxGroup>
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

export function CheckboxChooseALayout() {
  return (
    <div className="max-w-xl sm:grid-cols-2 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <SingleCheckbox label="Accept terms" />
        </div>
        <figcaption className="text-sm">Single</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <ToppingsGroup />
        </div>
        <figcaption className="text-sm">Group</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <ToppingsParent />
        </div>
        <figcaption className="text-sm">Parent checkbox</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <AddOnsGroup withPrice />
        </div>
        <figcaption className="text-sm">Item group</figcaption>
      </figure>
    </div>
  );
}
