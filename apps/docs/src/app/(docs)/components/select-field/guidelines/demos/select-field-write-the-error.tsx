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

export function SelectFieldWriteTheError() {
  return (
    <div className="max-w-xl sm:grid-cols-2 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <PlanField placeholder="Choose a plan" isInvalid errorMessage="Choose a plan to continue." />
        </div>
        <figcaption className="text-sm">Do</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <PlanField placeholder="Choose a plan" isInvalid errorMessage="Invalid value." />
        </div>
        <figcaption className="text-sm">Don&apos;t</figcaption>
      </figure>
    </div>
  );
}
