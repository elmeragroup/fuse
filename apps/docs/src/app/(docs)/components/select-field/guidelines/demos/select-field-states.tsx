"use client";

import type { ReactElement } from "react";

import { Select } from "@elmeragroup/fuse/select";
import type { SelectFieldProps } from "@elmeragroup/fuse/select-field";
import { SelectField } from "@elmeragroup/fuse/select-field";

const plans = { basic: "Basic", plus: "Plus", pro: "Pro" } as const;

type Plan = keyof typeof plans;

/** The props an example turns on; the label, the items and the options stay the same. */
type PlanFieldProps = Pick<
  SelectFieldProps<Plan>,
  | "defaultValue"
  | "description"
  | "errorMessage"
  | "isDisabled"
  | "isInvalid"
  | "isReadOnly"
  | "placeholder"
  | "size"
>;

/** The plan field every Select Field example stages. */
function PlanField(props: PlanFieldProps): ReactElement {
  return (
    <div className="max-w-xs w-full">
      <SelectField label="Plan" items={plans} {...props}>
        <Select.Item value="basic">Basic</Select.Item>
        <Select.Item value="plus">Plus</Select.Item>
        <Select.Item value="pro">Pro</Select.Item>
      </SelectField>
    </div>
  );
}

export function SelectFieldStates() {
  return (
    <div className="max-w-xl sm:grid-cols-3 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <PlanField placeholder="Choose a plan" />
        </div>
        <figcaption className="text-sm">Placeholder</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <PlanField defaultValue="plus" />
        </div>
        <figcaption className="text-sm">Open</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <PlanField placeholder="Choose a plan" isInvalid errorMessage="Choose a plan to continue." />
        </div>
        <figcaption className="text-sm">Invalid</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <PlanField defaultValue="plus" isDisabled />
        </div>
        <figcaption className="text-sm">Disabled</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <PlanField defaultValue="plus" isReadOnly />
        </div>
        <figcaption className="text-sm">Read-only</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <PlanField defaultValue="plus" />
        </div>
        <figcaption className="text-sm">Focused</figcaption>
      </figure>
    </div>
  );
}
