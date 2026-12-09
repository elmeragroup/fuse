"use client";

import type { ReactElement } from "react";

import { Field } from "@elmeragroup/fuse/field";
import { Switch } from "@elmeragroup/fuse/switch";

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

export function SwitchStates() {
  return (
    <div className="max-w-xl sm:grid-cols-3 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <LabeledSwitch label="Notifications" />
        </div>
        <figcaption className="text-sm">Off</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <LabeledSwitch label="Notifications" defaultChecked />
        </div>
        <figcaption className="text-sm">On</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <LabeledSwitch label="Notifications" disabled />
        </div>
        <figcaption className="text-sm">Disabled</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <LabeledSwitch label="Notifications" defaultChecked readOnly />
        </div>
        <figcaption className="text-sm">Read-only</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <LabeledSwitch label="Accept the terms" error="Turn this on to continue." />
        </div>
        <figcaption className="text-sm">Invalid</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <LabeledSwitch label="Notifications" />
        </div>
        <figcaption className="text-sm">Focused</figcaption>
      </figure>
    </div>
  );
}
