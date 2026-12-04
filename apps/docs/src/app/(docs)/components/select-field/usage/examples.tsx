"use client";

import type { ReactElement } from "react";

import { Select } from "@elmeragroup/fuse/select";
import { SelectField } from "@elmeragroup/fuse/select-field";
import type { SelectFieldProps } from "@elmeragroup/fuse/select-field";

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
export function PlanField(props: PlanFieldProps): ReactElement {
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
