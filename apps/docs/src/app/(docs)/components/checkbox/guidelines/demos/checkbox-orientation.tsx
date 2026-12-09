"use client";

import type { ReactElement } from "react";

import { Checkbox, CheckboxGroup, CheckboxItem, CheckboxItemGroup } from "@elmeragroup/fuse/checkbox";
import { Field } from "@elmeragroup/fuse/field";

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

export function CheckboxOrientation() {
  return (
    <div className="max-w-xl grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <ToppingsGroup orientation="horizontal" />
        </div>
        <figcaption className="text-sm">Horizontal group</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <AddOnsGroup orientation="horizontal" />
        </div>
        <figcaption className="text-sm">Horizontal item group</figcaption>
      </figure>
    </div>
  );
}
