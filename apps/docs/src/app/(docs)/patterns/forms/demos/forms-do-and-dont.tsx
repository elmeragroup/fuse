"use client";

import { Button } from "@elmeragroup/fuse/button";
import { TextField } from "@elmeragroup/fuse/text-field";

import { DoDontCard, DoDontGrid } from "../../../../../components/do-dont-card";

export function FormsDoAndDont() {
  return (
    <DoDontGrid>
      <DoDontCard tone="do" caption="Put the error under its control and say what to do.">
        <TextField
          label="Meter point ID"
          isInvalid
          errorMessage="Enter all 18 digits of the meter point ID."
          className="w-full"
        />
      </DoDontCard>
      <DoDontCard tone="dont" caption="Rely on a red border or a message far from the field.">
        <div className="flex w-full flex-col gap-1.5">
          <span className="text-xs text-error">Invalid input</span>
          <TextField label="Meter point ID" isInvalid className="w-full" />
        </div>
      </DoDontCard>
      <DoDontCard tone="do" caption="Keep submit enabled.">
        <Button>Confirm move</Button>
      </DoDontCard>
      <DoDontCard tone="dont" caption="Disable submit until the form is valid.">
        <Button disabled>Confirm move</Button>
      </DoDontCard>
      <DoDontCard tone="do" caption="Keep the label above the control.">
        <TextField label="Email" defaultValue="kari@example.no" className="w-full" />
      </DoDontCard>
      <DoDontCard tone="dont" caption="Use a placeholder as the label.">
        <TextField aria-label="Email" placeholder="Email" className="w-full" />
      </DoDontCard>
    </DoDontGrid>
  );
}
