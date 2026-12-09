"use client";

import type { ReactElement } from "react";

import { Field } from "@elmeragroup/fuse/field";
import { Switch } from "@elmeragroup/fuse/switch";

import { DoDontCard, DoDontGrid } from "../../../../../../components/do-dont-card";

type LabeledSwitchProps = {
  /** The setting's name, which Field renders above the switch. */
  label: string;
  size?: "default" | "sm";
  defaultChecked?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  /** An error message; the field turns invalid and shows it under the switch. */
  error?: string;
};

/** A switch named by its Field label. */
function LabeledSwitch({ label, error, ...props }: LabeledSwitchProps): ReactElement {
  return (
    <Field.Root invalid={error !== undefined}>
      <Field.Label>{label}</Field.Label>
      <Switch {...props} />
      {error === undefined ? null : <Field.Error>{error}</Field.Error>}
    </Field.Root>
  );
}

export function SwitchWriteTheLabel() {
  return (
    <DoDontGrid>
      <DoDontCard tone="do">
        <LabeledSwitch label="Notifications" defaultChecked />
      </DoDontCard>
      <DoDontCard tone="dont">
        <LabeledSwitch label="Turn on notifications" defaultChecked />
      </DoDontCard>
    </DoDontGrid>
  );
}
